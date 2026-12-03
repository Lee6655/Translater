import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { EngineError, countMismatchError } from '../extension/src/core/engine.js';
import { createVideoSubtitlesSession, videoSubtitleFacts } from '../extension/src/core/video-subtitles-session.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';
import { isAllowed, LATER_CAPABILITIES } from '../extension/src/core/paywall.js';
import { PAUSED_NOTICE } from '../extension/src/core/pause.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const KEY = 'sk-0123456789abcdef0123456789abcdef';
const WATCH = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

function fakeEngine(translate = (text) => `译:${text}`) {
  const requests = [];
  const engine = {
    async translate(texts, targetLanguage) {
      requests.push({ texts, targetLanguage });
      return texts.map((text) => translate(text, targetLanguage));
    },
  };
  return { engine, requests };
}

function deferredEngine() {
  const requests = [];
  const pending = [];
  const engine = {
    translate(texts, targetLanguage) {
      requests.push({ texts, targetLanguage });
      return new Promise((resolve, reject) => {
        pending.push({ resolve, reject });
      });
    },
  };
  return { engine, requests, pending };
}

function session(overrides = {}) {
  const { engine, requests } = overrides.engine
    ? { engine: overrides.engine, requests: overrides.requests ?? [] }
    : fakeEngine(overrides.translate);
  const settings = {
    ...DEFAULT_SETTINGS,
    apiKey: KEY,
    ...overrides.settings,
  };
  const created = createVideoSubtitlesSession({
    engine,
    pageUrl: overrides.pageUrl ?? WATCH,
    settings,
    liveOrPremiere: overrides.liveOrPremiere ?? false,
    allowed: overrides.allowed,
  });
  return { ...created, engine, requests, settings };
}

test('观看页打开后只把当前字幕句交给引擎，译文用网页翻译的目标语言，原文不改写', async () => {
  const { press, caption, requests, settings } = session();
  await caption('  Hello.  ');
  const view = await press();
  assert.deepEqual(view, {
    showSwitch: true,
    on: true,
    notice: null,
    translation: '译:Hello.',
  });
  assert.deepEqual(requests, [{ texts: ['Hello.'], targetLanguage: settings.webTargetLanguage }]);
});

test('等待这一句时不交出「正在翻译」', async () => {
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  const requests = [];
  const { press, caption, snapshot } = session({
    engine: {
      translate(texts, targetLanguage) {
        requests.push({ texts, targetLanguage });
        return pending.then(() => ['你好']);
      },
    },
    requests,
  });
  await caption('Hello.');
  const opening = press();
  const waiting = snapshot();
  assert.equal(waiting.translation, null);
  assert.equal(waiting.notice, null);
  assert.equal(waiting.on, true);
  assert.equal(JSON.stringify(waiting).includes('正在翻译'), false);
  release();
  assert.equal((await opening).translation, '你好');
  assert.equal(requests.length, 1);
});

test('含换行的一句整句发送，不按句号切开，也不因超过约 2000 字而拒绝', async () => {
  const { press, caption, requests } = session();
  const long = `Hello. World.\n${'字'.repeat(2001)}`;
  await caption(`  ${long}  `);
  const view = await press();
  assert.equal(view.translation, `译:${long}`);
  assert.deepEqual(requests[0].texts, [long]);
  assert.equal(requests.length, 1);
});

test('去掉空白后过短、纯空白、纯数字：不发送，不算失败', async () => {
  const { press, caption, requests, snapshot } = session();
  await press();
  for (const text of ['a', '  a  ', '', '   ', '12', '  １２  ']) {
    const view = await caption(text);
    assert.equal(view.on, true, JSON.stringify(text));
    assert.equal(view.notice, null, JSON.stringify(text));
    assert.equal(view.translation, null, JSON.stringify(text));
  }
  assert.equal(requests.length, 0);
  for (const text of ['12:30', '3.14', '2024-01-01', '..']) {
    const view = await caption(text);
    assert.equal(view.translation, `译:${text}`, text);
  }
  assert.equal(requests.length, 4);
  assert.equal(snapshot().notice, null);
});

test('[Music] 和中英夹杂整句发送，不在本地猜语言后丢掉', async () => {
  const { press, caption, requests } = session();
  await caption('[Music]');
  await press();
  const view = await caption('Hello 你好.');
  assert.deepEqual(requests.map((request) => request.texts[0]), ['[Music]', 'Hello 你好.']);
  assert.equal(view.translation, '译:Hello 你好.');
});

test('打开时还没有字幕：不请求、不算失败；字幕出现后再译；一直没有则不请求', async () => {
  const waiting = session();
  const opened = await waiting.press();
  assert.deepEqual(opened, { showSwitch: true, on: true, notice: null, translation: null });
  assert.equal(waiting.requests.length, 0);
  const arrived = await waiting.caption('Hello.');
  assert.equal(arrived.translation, '译:Hello.');
  assert.deepEqual(waiting.requests[0].texts, ['Hello.']);

  const silent = session();
  await silent.press();
  assert.equal(silent.requests.length, 0);
  assert.equal(silent.snapshot().notice, null);
  assert.equal(silent.snapshot().on, true);
});

test('非观看页、没有视频标识、youtu.be 还没变成观看页：没有开关，不请求', async () => {
  const pages = [
    'https://www.youtube.com/shorts/abc',
    'https://www.youtube.com/embed/abc',
    'https://m.youtube.com/watch?v=abc',
    'https://music.youtube.com/watch?v=abc',
    'https://example.com/watch?v=abc',
    'https://www.youtube.com/watch',
    'https://www.youtube.com/watch?v=',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://youtube.com/watch?list=PL',
  ];
  for (const pageUrl of pages) {
    const { press, caption, requests, snapshot } = session({ pageUrl });
    await caption('Hello.');
    const view = await press();
    assert.equal(view.showSwitch, false, pageUrl);
    assert.equal(view.on, false, pageUrl);
    assert.equal(view.translation, null, pageUrl);
    assert.equal(view.notice, null, pageUrl);
    assert.equal(requests.length, 0, pageUrl);
    assert.equal(snapshot().showSwitch, false, pageUrl);
  }
});

test('www 与不带 www 的观看页都能打开并翻译当前句', async () => {
  for (const pageUrl of [
    'https://youtube.com/watch?v=abc',
    'https://www.youtube.com/watch?v=abc&t=12s&list=PLxxxx',
  ]) {
    const { press, caption, requests } = session({ pageUrl });
    await caption('Hello.');
    const view = await press();
    assert.equal(view.showSwitch, true, pageUrl);
    assert.equal(view.translation, '译:Hello.', pageUrl);
    assert.equal(requests.length, 1, pageUrl);
  }
});

test('正在直播或首播时点开关不打开、不请求，并提示这一期不做', async () => {
  const { press, caption, requests } = session({ liveOrPremiere: true });
  await caption('Hello.');
  const view = await press();
  assert.equal(view.showSwitch, true);
  assert.equal(view.on, false);
  assert.equal(view.translation, null);
  assert.equal(view.notice, '这支正在直播或首播，这一期不做视频字幕。');
  assert.equal(requests.length, 0);
  assert.equal(view.notice.includes(KEY), false);
});

test('页面后来才告知正在直播，点开关仍不打开、不请求', async () => {
  const { press, caption, setLiveOrPremiere, requests } = session();
  await caption('Hello.');
  setLiveOrPremiere(true);
  const view = await press();
  assert.equal(view.on, false);
  assert.equal(view.notice, '这支正在直播或首播，这一期不做视频字幕。');
  assert.equal(requests.length, 0);
});

test('付费壁未放行时不请求，并提示暂未开放', async () => {
  const { press, caption, requests } = session({ allowed: () => false });
  await caption('Hello.');
  const view = await press();
  assert.equal(view.showSwitch, true);
  assert.equal(view.on, false);
  assert.equal(view.translation, null);
  assert.equal(view.notice, '视频字幕暂未开放。');
  assert.equal(requests.length, 0);
  assert.equal(view.notice.includes(KEY), false);
});

test('付费壁放行视频字幕，以后名单不再列出它', () => {
  assert.equal(isAllowed('video-subtitles'), true);
  assert.equal(isAllowed('web-translation'), true);
  assert.equal(isAllowed('input-translation'), true);
  assert.equal(isAllowed('selection-translation'), true);
  assert.equal(
    LATER_CAPABILITIES.some((item) => item.id === 'video-subtitles' || item.label === '视频字幕'),
    false,
  );
  assert.deepEqual(
    LATER_CAPABILITIES.map((item) => item.id),
    ['pdf', 'ebook', 'comics', 'images', 'hover', 'multi-device-sync'],
  );
  for (const item of LATER_CAPABILITIES) {
    assert.deepEqual(Object.keys(item).sort(), ['id', 'label']);
  }
});

test('新会话默认关着，不向引擎要译文', () => {
  const { snapshot, requests } = session();
  assert.deepEqual(snapshot(), { showSwitch: true, on: false, notice: null, translation: null });
  assert.equal(requests.length, 0);
});

test('地址变成观看页才出现开关，离开观看页后关掉且不再请求', async () => {
  const { navigate, press, caption, requests, snapshot } = session({ pageUrl: 'https://www.youtube.com/' });
  await caption('Hello.');
  assert.equal((await press()).showSwitch, false);
  assert.equal(requests.length, 0);

  navigate('https://www.youtube.com/watch?v=abc');
  await caption('Hello.');
  const opened = await press();
  assert.equal(opened.showSwitch, true);
  assert.equal(opened.on, true);
  assert.equal(opened.translation, '译:Hello.');

  navigate('https://www.youtube.com/shorts/abc');
  assert.equal(snapshot().showSwitch, false);
  assert.equal(snapshot().on, false);
  assert.equal(snapshot().translation, null);
  const sent = requests.length;
  await caption('Nope.');
  await press();
  assert.equal(requests.length, sent);

  navigate('https://www.youtube.com/watch?v=abc');
  assert.equal(snapshot().on, false);
  assert.equal(requests.length, sent);
});

test('同一句只请求一次，拖回去显示记住的译文', async () => {
  const { press, caption, requests } = session();
  await caption('Hello.');
  await press();
  await caption('Hello.');
  await caption('Next line.');
  const back = await caption('Hello.');
  assert.equal(back.translation, '译:Hello.');
  assert.equal(back.on, true);
  assert.deepEqual(requests.map((request) => request.texts[0]), ['Hello.', 'Next line.']);
});

test('目标语言、根地址或模型名不同，同一句会再请求', async () => {
  const { press, caption, requests, settings } = session();
  await caption('Hello.');
  await press();
  settings.model = 'other-model';
  await caption('Next line.');
  await caption('Hello.');
  settings.baseUrl = 'https://api.example.com/v1';
  await caption('Next line.');
  settings.webTargetLanguage = 'ja';
  const again = await caption('Hello.');
  assert.equal(again.translation, '译:Hello.');
  assert.equal(requests.length, 5);
  assert.equal(requests.at(-1).targetLanguage, 'ja');
});

test('服务商原样返回时下方不叠译文，再遇到不再请求', async () => {
  const { press, caption, requests } = session({ translate: (text) => text });
  await caption('Hello.');
  const first = await press();
  assert.equal(first.translation, null);
  assert.equal(first.notice, null);
  assert.equal(first.on, true);
  await caption('Next line.');
  const back = await caption('Hello.');
  assert.equal(back.translation, null);
  assert.equal(requests.length, 2);
});

test('关掉只收起译文；晚到的成功记下来，再打开同一句不再请求', async () => {
  const { engine, requests, pending } = deferredEngine();
  const { press, caption, snapshot } = session({ engine, requests });
  await caption('Hello.');
  const opening = press();
  assert.equal(pending.length, 1);
  const closed = await press();
  assert.equal(closed.on, false);
  assert.equal(closed.translation, null);
  pending[0].resolve(['你好']);
  await opening;
  assert.equal(snapshot().on, false);
  assert.equal(snapshot().translation, null);
  const reopened = await press();
  assert.equal(reopened.on, true);
  assert.equal(reopened.translation, '你好');
  assert.equal(requests.length, 1);
  assert.equal(reopened.notice?.includes(KEY) ?? false, false);
});

test('关掉时这一句还没回来，再打开不另发，就等那次结果', async () => {
  const { engine, requests, pending } = deferredEngine();
  const { press, caption, snapshot } = session({ engine, requests });
  await caption('Hello.');
  const opening = press();
  await press();
  const waiting = press();
  assert.equal(snapshot().translation, null);
  assert.equal(requests.length, 1);
  pending[0].resolve(['你好']);
  assert.equal((await waiting).translation, '你好');
  await opening;
  assert.equal(requests.length, 1);
});

test('暂停这个网站就关掉并收起译文；取消暂停不自动打开，记忆还在', async () => {
  const { engine, requests, pending } = deferredEngine();
  const pausedHosts = [];
  const { press, caption, applySettings, snapshot, settings } = session({
    engine,
    requests,
    settings: { pausedHosts },
  });
  await caption('Hello.');
  const opening = press();
  assert.equal(pending.length, 1);
  settings.pausedHosts = ['www.youtube.com'];
  const paused = applySettings();
  assert.equal(paused.on, false);
  assert.equal(paused.translation, null);
  assert.equal(paused.notice, PAUSED_NOTICE);
  assert.equal(paused.notice.includes(KEY), false);
  await caption('Another line.');
  assert.equal(requests.length, 1);
  pending[0].resolve(['你好']);
  await opening;
  assert.equal(snapshot().translation, null);
  assert.equal(snapshot().on, false);

  settings.pausedHosts = [];
  const resumed = applySettings();
  assert.equal(resumed.on, false);
  assert.equal(resumed.notice, null);
  assert.equal(requests.length, 1);
  await caption('Hello.');
  const again = await press();
  assert.equal(again.translation, '你好');
  assert.equal(requests.length, 1);
});

test('当前句失败时字幕里不写错误，新句子不再自动请求，再点一次从当前句继续', async () => {
  const requests = [];
  const engine = {
    async translate(texts, targetLanguage) {
      requests.push({ texts, targetLanguage });
      if (texts[0] === 'Next.') throw new EngineError('network', '连不上服务商，请检查网络和根地址。');
      return texts.map((text) => `译:${text}`);
    },
  };
  const { press, caption, snapshot } = session({ engine, requests });
  await caption('Hello.');
  await press();
  const failed = await caption('Next.');
  assert.equal(failed.on, false);
  assert.equal(failed.translation, null);
  assert.equal(failed.notice, '连不上服务商，请检查网络和根地址。');
  assert.equal(failed.notice.includes(KEY), false);
  await caption('Later.');
  assert.equal(requests.length, 2);
  assert.equal(snapshot().notice, failed.notice);

  await caption('Hello.');
  const continued = await press();
  assert.equal(continued.on, true);
  assert.equal(continued.notice, null);
  assert.equal(continued.translation, '译:Hello.');
  assert.equal(requests.length, 2);
});

test('已经离开画面的那一句失败不停、不显示、不记住', async () => {
  const { engine, requests, pending } = deferredEngine();
  const { press, caption, snapshot } = session({ engine, requests });
  await caption('Hello.');
  const first = press();
  const moved = caption('Next.');
  pending[0].reject(new EngineError('network', '连不上服务商，请检查网络和根地址。'));
  await first;
  assert.equal(snapshot().on, true);
  assert.equal(snapshot().notice, null);
  pending[1].resolve(['下一句']);
  assert.equal((await moved).translation, '下一句');
  const again = caption('Hello.');
  assert.deepEqual(requests.map((request) => request.texts[0]), ['Hello.', 'Next.', 'Hello.']);
  pending[2].resolve(['你好']);
  assert.equal((await again).translation, '你好');
  assert.equal(snapshot().notice, null);
});

test('失败原因留到再点开、暂停、换视频或离开', async () => {
  const failing = {
    async translate() {
      throw new EngineError('rate-limited', '请求太频繁，服务商暂时限流，请稍后再试。');
    },
  };
  const { press, caption, applySettings, navigate, leave, settings } = session({ engine: failing, requests: [] });
  await caption('Hello.');
  const failed = await press();
  assert.match(failed.notice, /频繁/);
  settings.pausedHosts = ['www.youtube.com'];
  assert.equal(applySettings().notice, PAUSED_NOTICE);
  settings.pausedHosts = [];
  applySettings();

  const again = session({ engine: failing, requests: [] });
  await again.caption('Hello.');
  await again.press();
  again.navigate('https://www.youtube.com/watch?v=other');
  assert.equal(again.snapshot().notice, null);
  assert.equal(again.snapshot().on, false);

  const left = session({ engine: failing, requests: [] });
  await left.caption('Hello.');
  await left.press();
  assert.equal(left.leave().notice, null);
  assert.equal(left.snapshot().on, false);
});

test('还没填写密钥时一点就提示，不请求，也不等字幕', async () => {
  const { press, requests } = session({ settings: { apiKey: `  ${KEY}  `, hasKey: false } });
  const view = await press();
  assert.equal(view.on, false);
  assert.equal(view.translation, null);
  assert.equal(view.notice, '还没有填写密钥，请先在设置里填写密钥。');
  assert.equal(requests.length, 0);
  assert.equal(view.notice.includes(KEY), false);
});

// 刷新后的页面已是新内容脚本，正在跑的旧后台不认识设置事实这条消息，交回 undefined。
test('后台没交回设置事实时一点就提示后台没有回应，不说没填密钥，不请求', async () => {
  const { press, caption, requests } = session({ settings: { hasKey: null } });
  await caption('Hello.');
  const view = await press();
  assert.equal(view.on, false);
  assert.equal(view.translation, null);
  assert.equal(view.notice, '扩展后台没有回应，请在扩展管理页重新加载扩展并刷新本页后再试。');
  assert.equal(requests.length, 0);
});

test('密钥要等第一次送出字幕句才知道无效', async () => {
  const requests = [];
  const { press, caption } = session({
    engine: {
      async translate(texts, targetLanguage) {
        requests.push({ texts, targetLanguage });
        throw new EngineError('invalid-key', '密钥无效，请检查后重新填写。');
      },
    },
    requests,
  });
  const waiting = await press();
  assert.equal(waiting.on, true);
  assert.equal(waiting.notice, null);
  assert.equal(requests.length, 0);
  const failed = await caption('Hello.');
  assert.equal(failed.on, false);
  assert.equal(failed.translation, null);
  assert.equal(failed.notice, '密钥无效，请检查后重新填写。');
  assert.equal(requests.length, 1);
  assert.equal(failed.notice.includes(KEY), false);
});

test('频率限制、超时、断网、条数对不上用引擎里已有的那一句', async () => {
  const cases = [
    ['请求太频繁，服务商暂时限流，请稍后再试。', () => { throw new EngineError('rate-limited', '请求太频繁，服务商暂时限流，请稍后再试。'); }],
    ['服务商太久没有回复，请求已超时，请稍后再试。', () => { throw new EngineError('timeout', '服务商太久没有回复，请求已超时，请稍后再试。'); }],
    ['连不上服务商，请检查网络和根地址。', () => { throw new EngineError('network', '连不上服务商，请检查网络和根地址。'); }],
    [countMismatchError().message, () => ['多出来的一条', '又一条']],
  ];
  for (const [message, respond] of cases) {
    const requests = [];
    const { press, caption } = session({
      engine: {
        async translate(texts, targetLanguage) {
          requests.push({ texts, targetLanguage });
          const result = respond();
          if (result instanceof Promise) return result;
          return result;
        },
      },
      requests,
    });
    await caption('Hello.');
    const view = await press();
    assert.equal(view.notice, message);
    assert.equal(view.translation, null);
    assert.equal(view.on, false);
    assert.equal(requests.length, 1);
    await caption('Later.');
    assert.equal(requests.length, 1);
  }
});

test('引擎以外的异常不被吞掉', async () => {
  const { press, caption } = session({
    engine: {
      async translate() {
        throw new Error('boom');
      },
    },
  });
  await caption('Hello.');
  await assert.rejects(press(), /boom/);
});

test('换视频、刷新或离开会关掉并清空记忆，晚到的结果不进新的一支', async () => {
  const { engine, requests, pending } = deferredEngine();
  const page = 'https://www.youtube.com/watch?v=aaa';
  const { press, caption, navigate, leave, snapshot } = session({ engine, requests, pageUrl: page });
  await caption('Hello.');
  const first = press();
  navigate('https://www.youtube.com/watch?v=bbb');
  assert.equal(snapshot().on, false);
  assert.equal(snapshot().translation, null);
  pending[0].resolve(['你好']);
  await first;
  await caption('Hello.');
  const opened = press();
  assert.equal(requests.length, 2);
  pending[1].resolve(['新的你好']);
  assert.equal((await opened).translation, '新的你好');

  const stayed = session({ pageUrl: page });
  await stayed.caption('Hello.');
  await stayed.press();
  stayed.navigate(`${page}&t=12s`);
  stayed.navigate(`${page}&t=12s&list=PLxxxx`);
  assert.equal(stayed.snapshot().on, true);
  await stayed.caption('Next.');
  await stayed.caption('Hello.');
  assert.equal(stayed.requests.length, 2);

  const gone = session({ pageUrl: page });
  await gone.caption('Hello.');
  await gone.press();
  gone.leave();
  await gone.caption('Hello.');
  await gone.press();
  assert.equal(gone.requests.length, 2);
  assert.equal(gone.snapshot().translation, '译:Hello.');
});

test('句子换了之后，旧请求的成功记在旧句下，不贴到新的一句上', async () => {
  const { engine, requests, pending } = deferredEngine();
  const { press, caption, snapshot } = session({ engine, requests });
  await caption('Hello.');
  const first = press();
  const moved = caption('Next.');
  pending[0].resolve(['你好']);
  await first;
  assert.equal(snapshot().translation, null);
  pending[1].resolve(['下一句']);
  assert.equal((await moved).translation, '下一句');
  const back = await caption('Hello.');
  assert.equal(back.translation, '你好');
  assert.equal(requests.length, 2);
});

test('主视频字幕消失时收起译文但保持开着，字幕回来后继续译', async () => {
  const { press, caption, requests, snapshot } = session();
  await caption('Hello.');
  await press();
  const hidden = await caption(null);
  assert.equal(hidden.on, true);
  assert.equal(hidden.translation, null);
  assert.equal(hidden.notice, null);
  assert.equal(requests.length, 1);
  const next = await caption('Next line.');
  assert.equal(next.on, true);
  assert.equal(next.translation, '译:Next line.');
  assert.equal(requests.length, 2);
  assert.equal(snapshot().on, true);
});

test('改设置后，当前这句的译文留到这句消失，新句子才用新的', async () => {
  const { press, caption, requests, settings } = session();
  await caption('Hello.');
  const shown = await press();
  assert.equal(shown.translation, '译:Hello.');
  settings.webTargetLanguage = 'ja';
  settings.baseUrl = 'https://api.example.com/v1';
  settings.model = 'other-model';
  const still = await caption('Hello.');
  assert.equal(still.translation, '译:Hello.');
  assert.equal(requests.length, 1);
  const next = await caption('Next line.');
  assert.equal(next.translation, '译:Next line.');
  assert.equal(requests.at(-1).targetLanguage, 'ja');
  const back = await caption('Hello.');
  assert.equal(back.translation, '译:Hello.');
  assert.equal(requests.length, 3);
  assert.equal(requests.at(-1).targetLanguage, 'ja');
});

test('画面上的字幕句换成另一句文字时，按新的一句来译', async () => {
  const { press, caption, requests } = session();
  await caption('Hello.');
  await press();
  const next = await caption('Bonjour.');
  assert.equal(next.translation, '译:Bonjour.');
  assert.deepEqual(requests.map((request) => request.texts[0]), ['Hello.', 'Bonjour.']);
});

test('已经暂停时点开关立刻提示，不请求，也不等字幕', async () => {
  const { press, requests } = session({ settings: { pausedHosts: ['www.youtube.com'] } });
  const view = await press();
  assert.equal(view.on, false);
  assert.equal(view.translation, null);
  assert.equal(view.notice, PAUSED_NOTICE);
  assert.equal(requests.length, 0);
  assert.equal(view.notice.includes(KEY), false);
});

test('交给页面的设置事实没有密钥本身', () => {
  const facts = videoSubtitleFacts({
    ...DEFAULT_SETTINGS,
    apiKey: KEY,
    webTargetLanguage: 'ja',
    baseUrl: 'https://api.example.com/v1',
    model: 'demo',
    pausedHosts: ['www.youtube.com'],
  });
  assert.equal(facts.hasKey, true);
  assert.equal(Object.hasOwn(facts, 'apiKey'), false);
  assert.equal(JSON.stringify(facts).includes(KEY), false);
  assert.equal(facts.webTargetLanguage, 'ja');
  assert.equal(facts.baseUrl, 'https://api.example.com/v1');
  assert.equal(facts.model, 'demo');
  assert.deepEqual(facts.pausedHosts, ['www.youtube.com']);
  assert.equal(facts.videoSubtitleFontSize, 36);
  assert.equal(videoSubtitleFacts({ ...DEFAULT_SETTINGS, apiKey: '   ' }).hasKey, false);
  const sized = videoSubtitleFacts({ ...DEFAULT_SETTINGS, apiKey: KEY, videoSubtitleFontSize: '48' });
  assert.equal(sized.videoSubtitleFontSize, 48);
  assert.equal(Object.hasOwn(sized, 'apiKey'), false);
  assert.equal(JSON.stringify(sized).includes(KEY), false);
  assert.equal(videoSubtitleFacts({ ...DEFAULT_SETTINGS, videoSubtitleFontSize: 'nope' }).videoSubtitleFontSize, 36);
});

test('设置页说明开关在播放器上且默认关，没有总开关，没有源语言，以后里没有购买', () => {
  const html = readFileSync(join(root, 'extension/options/options.html'), 'utf8');
  assert.match(html, /视频字幕的开关在 YouTube 播放器上，默认关着。换一支视频、刷新或离开页面后会关掉。/);
  assert.match(html, /id="videoSubtitleFontSize"/);
  assert.doesNotMatch(html, /id="videoSubtitles"|视频字幕的目标语言|视频字幕的源语言|总是开启/);
  assert.doesNotMatch(html, /购买/);
  const js = readFileSync(join(root, 'extension/options/options.js'), 'utf8');
  assert.match(js, /videoSubtitleFontSize/);
  assert.match(js, /saveSettings\(\{ videoSubtitleFontSize:/);
});
