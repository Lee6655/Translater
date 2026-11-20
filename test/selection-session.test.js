import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createEngine, EngineError } from '../extension/src/core/engine.js';
import { createSelectionSession } from '../extension/src/core/selection-session.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const KEY = 'sk-0123456789abcdef0123456789abcdef';
const PAGE = 'https://www.example.com/article';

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
  const { engine, requests } = overrides.engine ? { engine: overrides.engine, requests: overrides.requests ?? [] } : fakeEngine();
  const settings = { ...DEFAULT_SETTINGS, apiKey: KEY, ...overrides.settings };
  const created = createSelectionSession({
    engine,
    pageUrl: overrides.pageUrl ?? PAGE,
    settings,
  });
  return { ...created, engine, requests, settings };
}

function body(text, extras = {}) {
  return { text, inEditable: false, discontinuous: false, ...extras };
}

function oneSentence(message) {
  assert.match(message, /^[^\n。！？]+。$/);
}

test('合法正文选区松手后应出跟随点，且不发引擎请求', () => {
  const { release, requests } = session();
  const result = release(body('Hello world'));
  assert.deepEqual(result, { showDot: true, notice: null, overlay: null });
  assert.equal(requests.length, 0);
});

test('划线开关关闭时松手不出点、不请求', () => {
  const { release, requests } = session({ settings: { selectionTranslate: false } });
  assert.deepEqual(release(body('Hello world')), { showDot: false, notice: null, overlay: null });
  assert.equal(requests.length, 0);
});

test('选区在 input、textarea、contenteditable 内不出点、不请求', () => {
  const { release, requests } = session();
  assert.equal(release(body('Hello world', { inEditable: true })).showDot, false);
  assert.equal(requests.length, 0);
});

test('去空白后短于 2 字符、纯空白、纯数字不出点、不请求', () => {
  const { release, requests } = session();
  for (const text of ['a', '  a  ', '', '   ', '12', '  3.14  ', '2024-01-01']) {
    assert.equal(release(body(text)).showDot, false, JSON.stringify(text));
  }
  assert.equal(requests.length, 0);
});

test('去空白后超过约 2000 字符：不出点、一句过长提示、不截断、不请求', () => {
  const { release, requests } = session();
  const long = '字'.repeat(2001);
  const result = release(body(`  ${long}  `));
  assert.equal(result.showDot, false);
  oneSentence(result.notice);
  assert.match(result.notice, /长/);
  assert.equal(requests.length, 0);
  assert.equal(long.length, 2001);
});

test('不连续多段选区不出点、不请求', () => {
  const { release, requests } = session();
  assert.equal(release(body('Hello world', { discontinuous: true })).showDot, false);
  assert.equal(requests.length, 0);
});

test('当前主机已暂停：不出点、已暂停提示、不请求；暂停优先于开关为开', () => {
  const { release, requests } = session({
    settings: { selectionTranslate: true, pausedHosts: ['www.example.com'] },
  });
  const result = release(body('Hello world'));
  assert.equal(result.showDot, false);
  assert.match(result.notice, /这个网站已暂停/);
  oneSentence(result.notice);
  assert.equal(requests.length, 0);
});

test('点击跟随点才调用引擎，目标语言用网页翻译的目标语言', async () => {
  const { release, translate, requests } = session({ settings: { webTargetLanguage: 'ja' } });
  release(body('Hello world'));
  assert.equal(requests.length, 0);
  const result = await translate();
  assert.deepEqual(requests, [{ texts: ['Hello world'], targetLanguage: 'ja' }]);
  assert.deepEqual(result, {
    showDot: false,
    notice: null,
    overlay: { kind: 'translation', text: '译:Hello world' },
  });
});

test('请求中浮层为 loading；成功后仅为译文；失败为一句原因；不自动重试', async () => {
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const requests = [];
  const engine = {
    async translate(texts, targetLanguage) {
      requests.push({ texts, targetLanguage });
      return pending.then(() => texts.map((text) => `译:${text}`));
    },
  };
  const { release, translate, snapshot } = session({ engine, requests });
  release(body('Hello world'));
  const loadingPromise = translate();
  assert.deepEqual(snapshot(), { showDot: false, notice: null, overlay: { kind: 'loading', text: null } });
  finish();
  assert.deepEqual(await loadingPromise, {
    showDot: false,
    notice: null,
    overlay: { kind: 'translation', text: '译:Hello world' },
  });
  assert.equal(requests.length, 1);

  const failing = session({
    engine: {
      async translate() {
        throw new EngineError('network', '连不上服务商，请检查网络和根地址。');
      },
    },
    requests: [],
  });
  failing.release(body('Hello world'));
  const failed = await failing.translate();
  assert.equal(failed.overlay.kind, 'failure');
  oneSentence(failed.overlay.text);
  assert.equal(failing.requests?.length ?? 0, 0);
});

test('未填密钥或密钥无效时浮层提示，不当成译文', async () => {
  const missing = session({
    engine: createEngine({ ...DEFAULT_SETTINGS, apiKey: '', fetch: async () => {
      throw new Error('should not fetch');
    } }),
  });
  missing.release(body('Hello world'));
  const missingResult = await missing.translate();
  assert.equal(missingResult.overlay.kind, 'failure');
  assert.match(missingResult.overlay.text, /密钥/);
  oneSentence(missingResult.overlay.text);
  assert.doesNotMatch(missingResult.overlay.text, /sk-/);

  const invalid = session({
    engine: {
      async translate() {
        throw new EngineError('invalid-key', '密钥无效，请检查后重新填写。');
      },
    },
  });
  invalid.release(body('Hello world'));
  const invalidResult = await invalid.translate();
  assert.equal(invalidResult.overlay.kind, 'failure');
  assert.match(invalidResult.overlay.text, /密钥无效/);
});

test('频率限制或断网时浮层一句原因，不重试', async () => {
  for (const [kind, message] of [
    ['rate-limited', '请求太频繁，服务商暂时限流，请稍后再试。'],
    ['network', '连不上服务商，请检查网络和根地址。'],
  ]) {
    let calls = 0;
    const { release, translate } = session({
      engine: {
        async translate() {
          calls += 1;
          throw new EngineError(kind, message);
        },
      },
    });
    release(body('Hello world'));
    const result = await translate();
    assert.equal(calls, 1);
    assert.deepEqual(result.overlay, { kind: 'failure', text: message });
  }
});

test('中英夹杂选区整段发送，不做本地语言过滤', async () => {
  const { release, translate, requests } = session();
  const text = 'Hello 世界 and more';
  release(body(text));
  await translate();
  assert.deepEqual(requests[0].texts, [text]);
});

test('假引擎原样返回原文时，浮层仍显示该返回', async () => {
  const { release, translate } = session({
    engine: {
      async translate(texts) {
        return texts;
      },
    },
  });
  release(body('Already Chinese 了'));
  const result = await translate();
  assert.deepEqual(result.overlay, { kind: 'translation', text: 'Already Chinese 了' });
});

test('关闭浮层后 overlay 为空；改划或清空选区去掉点，已打开浮层按关闭处理', async () => {
  const s = session();
  s.release(body('Hello world'));
  await s.translate();
  assert.equal(s.dismiss().overlay, null);

  s.release(body('Hello world'));
  await s.translate();
  assert.equal(s.selectionChanged(null).overlay, null);
  assert.equal(s.snapshot().showDot, false);

  s.release(body('First sentence here'));
  assert.equal(s.snapshot().showDot, true);
  assert.deepEqual(s.selectionChanged(body('Second sentence here')), {
    showDot: true,
    notice: null,
    overlay: null,
  });
});

test('选区滚出视口、换页或刷新去掉点；无超时逻辑', () => {
  const s = session();
  s.release(body('Hello world'));
  assert.equal(s.scrolledOut().showDot, false);

  s.release(body('Hello world'));
  assert.equal(s.pageGone().showDot, false);
});

test('结果返回前重复点击不叠出双重成功态', async () => {
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  let calls = 0;
  const { release, translate, snapshot } = session({
    engine: {
      async translate(texts) {
        calls += 1;
        await pending;
        return texts.map((text) => `译:${text}`);
      },
    },
  });
  release(body('Hello world'));
  const first = translate();
  const second = await translate();
  assert.deepEqual(second, snapshot());
  assert.equal(second.overlay.kind, 'loading');
  assert.equal(calls, 1);
  finish();
  const done = await first;
  assert.equal(done.overlay.kind, 'translation');
  assert.equal(calls, 1);
});

test('提示与错误文案不包含完整密钥', async () => {
  const apiKey = KEY;
  const { release, translate } = session({
    engine: {
      async translate() {
        throw new EngineError('invalid-key', '密钥无效，请检查后重新填写。');
      },
    },
    settings: { apiKey },
  });
  release(body('Hello world'));
  const result = await translate();
  assert.doesNotMatch(result.overlay.text, new RegExp(apiKey));
});

test('一个单词要词典条目，句子仍要原来的一句译文', async () => {
  const requests = [];
  const engine = {
    async translate(texts, targetLanguage) {
      requests.push({ kind: 'sentence', texts, targetLanguage });
      return ['人们很快离开。'];
    },
    async translateWord(text, targetLanguage) {
      requests.push({ kind: 'word', text, targetLanguage });
      return {
        concise: '河岸',
        senses: [{ pos: 'n', mark: 'n.', zh: ['河岸'], en: ['river bank'] }],
      };
    },
  };
  const word = session({ engine, requests });
  word.release(body('bank'));
  const wordResult = await word.translate();
  assert.deepEqual(requests, [{ kind: 'word', text: 'bank', targetLanguage: 'zh-Hans' }]);
  assert.equal(wordResult.overlay.text, '河岸');
  assert.equal(wordResult.overlay.entry.senses[0].mark, 'n.');

  const sentence = session({ engine, requests });
  sentence.release(body('People left.'));
  const sentenceResult = await sentence.translate();
  assert.deepEqual(requests.at(-1), {
    kind: 'sentence',
    texts: ['People left.'],
    targetLanguage: 'zh-Hans',
  });
  assert.deepEqual(sentenceResult.overlay, { kind: 'translation', text: '人们很快离开。' });
});
