import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createVideoSubtitlesSession, videoSubtitleFacts } from '../extension/src/core/video-subtitles-session.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';
import { isAllowed, LATER_CAPABILITIES } from '../extension/src/core/paywall.js';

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
  for (const text of ['a', '  a  ', '', '   ', '12', '  3.14  ', '2024-01-01']) {
    const view = await caption(text);
    assert.equal(view.on, true, JSON.stringify(text));
    assert.equal(view.notice, null, JSON.stringify(text));
    assert.equal(view.translation, null, JSON.stringify(text));
  }
  assert.equal(requests.length, 0);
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
  assert.equal(videoSubtitleFacts({ ...DEFAULT_SETTINGS, apiKey: '   ' }).hasKey, false);
});

test('设置页说明开关在播放器上且默认关，没有总开关，没有源语言，以后里没有购买', () => {
  const html = readFileSync(join(root, 'extension/options/options.html'), 'utf8');
  assert.match(html, /视频字幕的开关在 YouTube 播放器上，默认关着。换一支视频、刷新或离开页面后会关掉。/);
  assert.doesNotMatch(html, /id="videoSubtitles"|视频字幕的目标语言|视频字幕的源语言|总是开启/);
  assert.doesNotMatch(html, /购买/);
});
