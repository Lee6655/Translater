import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createPageSession } from '../extension/src/core/page-session.js';
import { EngineError, createEngine } from '../extension/src/core/engine.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const ZH = 'zh-Hans';

function fakeEngine(reply) {
  const calls = [];
  return {
    calls,
    async translate(texts, targetLanguage) {
      calls.push({ texts, targetLanguage });
      return reply(texts, targetLanguage);
    },
  };
}

const TRANSLATIONS = {
  'The quick brown fox jumps over the lazy dog.': '敏捷的棕色狐狸跳过了懒狗。',
  'Read the full report on our blog.': '在我们的博客上阅读完整报告。',
  'Introduction': '引言',
};
const dictionary = (texts) => texts.map((text) => TRANSLATIONS[text]);

function body(id, text) {
  return { id, text, region: 'body' };
}

function pageOf(blocks) {
  return new Map(blocks.map((block) => [block.id, { text: block.text, translation: null }]));
}

function applyTo(page, result) {
  for (const id of result.remove) page.get(id).translation = null;
  for (const { blockId, text } of result.insert) page.get(blockId).translation = text;
  return page;
}

test('正文块下面插入译文；恢复后只去掉插入的译文，原文还在', async () => {
  const blocks = [
    body('h1', 'Introduction'),
    body('p1', 'The quick brown fox jumps over the lazy dog.'),
    body('p2', 'Read the full report on our blog.'),
  ];
  const page = pageOf(blocks);
  const session = createPageSession({ engine: fakeEngine(dictionary) });

  applyTo(page, await session.translateBody(blocks, ZH));
  assert.deepEqual(Object.fromEntries(page), {
    h1: { text: 'Introduction', translation: '引言' },
    p1: { text: 'The quick brown fox jumps over the lazy dog.', translation: '敏捷的棕色狐狸跳过了懒狗。' },
    p2: { text: 'Read the full report on our blog.', translation: '在我们的博客上阅读完整报告。' },
  });

  applyTo(page, session.restore());
  assert.deepEqual(Object.fromEntries(page), {
    h1: { text: 'Introduction', translation: null },
    p1: { text: 'The quick brown fox jumps over the lazy dog.', translation: null },
    p2: { text: 'Read the full report on our blog.', translation: null },
  });
});

test('标成应跳过的块，以及短于 2 个字符、纯空白、纯数字的块不发送', async () => {
  const engine = fakeEngine(dictionary);
  const session = createPageSession({ engine });
  const result = await session.translateBody(
    [
      { id: 'code', text: 'const answer = 42;', region: 'skip' },
      { id: 'button', text: 'Subscribe now', region: 'skip' },
      { id: 'draft', text: 'My unfinished comment', region: 'skip' },
      body('one-char', 'A'),
      body('blank', '  \n\t '),
      body('page-number', '12'),
      body('page-range', '3 / 12'),
      body('p1', 'The quick brown fox jumps over the lazy dog.'),
    ],
    ZH,
  );
  assert.deepEqual(engine.calls, [{ texts: ['The quick brown fox jumps over the lazy dog.'], targetLanguage: ZH }]);
  assert.deepEqual(result.insert, [{ blockId: 'p1', text: '敏捷的棕色狐狸跳过了懒狗。' }]);
});

test('正文翻译不发送页眉、页脚、导航和侧栏里的块', async () => {
  const engine = fakeEngine(dictionary);
  const session = createPageSession({ engine });
  const result = await session.translateBody(
    [
      { id: 'site-title', text: 'Example News', region: 'header' },
      { id: 'menu', text: 'World Politics Business', region: 'nav' },
      body('p1', 'The quick brown fox jumps over the lazy dog.'),
      { id: 'related', text: 'Most read this week', region: 'sidebar' },
      { id: 'copyright', text: 'All rights reserved.', region: 'footer' },
    ],
    ZH,
  );
  assert.deepEqual(engine.calls, [{ texts: ['The quick brown fox jumps over the lazy dog.'], targetLanguage: ZH }]);
  assert.deepEqual(result.insert, [{ blockId: 'p1', text: '敏捷的棕色狐狸跳过了懒狗。' }]);
});

test('同一块已有译文时再点「翻译」不重复发送，也不重复插入', async () => {
  const engine = fakeEngine(dictionary);
  const session = createPageSession({ engine });
  const first = [body('p1', 'The quick brown fox jumps over the lazy dog.')];
  await session.translateBody(first, ZH);

  const second = await session.translateBody([...first, body('p2', 'Read the full report on our blog.')], ZH);
  assert.deepEqual(engine.calls.at(-1).texts, ['Read the full report on our blog.']);
  assert.deepEqual(second.insert, [{ blockId: 'p2', text: '在我们的博客上阅读完整报告。' }]);
  assert.deepEqual(second.remove, []);
});

test('服务商把原文原样返回的块不插入第二份，这一页也不再发送', async () => {
  const engine = fakeEngine((texts) => texts.map((text) => (text === '这一段本来就是中文。' ? text : TRANSLATIONS[text])));
  const session = createPageSession({ engine });
  const blocks = [body('zh', '这一段本来就是中文。'), body('p1', 'The quick brown fox jumps over the lazy dog.')];

  const result = await session.translateBody(blocks, ZH);
  assert.deepEqual(result.insert, [{ blockId: 'p1', text: '敏捷的棕色狐狸跳过了懒狗。' }]);
  assert.equal(result.notice, null);

  await session.translateBody(blocks, ZH);
  assert.equal(engine.calls.length, 1);
});

test('整次操作没有插入任何译文、也不是错误时，提示没有需要翻译的新内容', async () => {
  const cases = [
    ['全部原样返回', [body('zh', '这一段本来就是中文。')]],
    ['没有可发送的块', [{ id: 'nav', text: 'Home About', region: 'nav' }, body('n', '42')]],
  ];
  for (const [name, blocks] of cases) {
    const session = createPageSession({ engine: fakeEngine((texts) => texts) });
    const result = await session.translateBody(blocks, ZH);
    assert.deepEqual(result.insert, [], name);
    assert.match(result.notice, /没有需要翻译的新内容/, name);
  }
});

test('引擎拒绝密钥、频率限制、断网或条数对不上时不插入、不自动重试，已成功的块保留', async () => {
  const failures = [
    ['拒绝密钥', /密钥无效/, () => Promise.reject(new EngineError('invalid-key', '密钥无效，请检查后重新填写。'))],
    ['频率限制', /频繁/, () => Promise.reject(new EngineError('rate-limited', '请求太频繁，服务商暂时限流，请稍后再试。'))],
    ['断网', /网络/, () => Promise.reject(new EngineError('network', '连不上服务商，请检查网络和根地址。'))],
    ['条数对不上', /条数/, (texts) => [...dictionary(texts), '多出来的一条']],
  ];
  for (const [name, expected, fail] of failures) {
    let failing = false;
    const engine = fakeEngine((texts) => (failing ? fail(texts) : dictionary(texts)));
    const session = createPageSession({ engine });
    const translated = body('p1', 'The quick brown fox jumps over the lazy dog.');
    const page = pageOf([translated, body('p2', 'Read the full report on our blog.')]);
    applyTo(page, await session.translateBody([translated], ZH));

    failing = true;
    const result = await session.translateBody([translated, body('p2', 'Read the full report on our blog.')], ZH);
    applyTo(page, result);
    assert.equal(engine.calls.length, 2, name);
    assert.match(result.notice, expected, name);
    assert.deepEqual(
      Object.fromEntries(page),
      {
        p1: { text: 'The quick brown fox jumps over the lazy dog.', translation: '敏捷的棕色狐狸跳过了懒狗。' },
        p2: { text: 'Read the full report on our blog.', translation: null },
      },
      name,
    );
  }
});

test('没填密钥时不发出请求，页面不改，并提示去填写密钥', async () => {
  const requests = [];
  const fetch = async (url) => {
    requests.push(url);
    throw new Error('不应发出请求');
  };
  const engine = createEngine({ ...DEFAULT_SETTINGS, apiKey: '', fetch });
  const session = createPageSession({ engine });
  const result = await session.translateBody([body('p1', 'The quick brown fox jumps over the lazy dog.')], ZH);
  assert.equal(requests.length, 0);
  assert.deepEqual(result.insert, []);
  assert.match(result.notice, /填写密钥/);
});

function deferredEngine() {
  const pending = [];
  return {
    pending,
    translate(texts) {
      return new Promise((resolve, reject) => pending.push({ texts, resolve, reject }));
    },
  };
}

test('恢复之后，晚到的译文和错误都不再插入或提示', async () => {
  const engine = deferredEngine();
  const session = createPageSession({ engine });
  const blocks = [body('p1', 'The quick brown fox jumps over the lazy dog.'), body('p2', 'Read the full report on our blog.')];

  const late = session.translateBody(blocks.slice(0, 1), ZH);
  const lateFailure = session.translateBody(blocks.slice(1), ZH);
  session.restore();
  engine.pending[0].resolve(dictionary(engine.pending[0].texts));
  engine.pending[1].reject(new EngineError('network', '连不上服务商，请检查网络和根地址。'));

  assert.deepEqual(await late, { insert: [], remove: [], notice: null });
  assert.deepEqual(await lateFailure, { insert: [], remove: [], notice: null });
  assert.deepEqual(session.restore().remove, []);
});

test('页面没有译文时 Alt+A 开始正文翻译，有译文时 Alt+A 恢复', async () => {
  const engine = fakeEngine(dictionary);
  const session = createPageSession({ engine });
  const blocks = [{ id: 'menu', text: 'World Politics', region: 'nav' }, body('p1', 'The quick brown fox jumps over the lazy dog.')];
  const page = pageOf(blocks);

  applyTo(page, await session.pressAltA(blocks, ZH));
  assert.equal(page.get('p1').translation, '敏捷的棕色狐狸跳过了懒狗。');
  assert.equal(page.get('menu').translation, null);

  applyTo(page, await session.pressAltA(blocks, ZH));
  assert.equal(page.get('p1').translation, null);
  assert.equal(engine.calls.length, 1);

  applyTo(page, await session.pressAltA(blocks, ZH));
  assert.equal(page.get('p1').translation, '敏捷的棕色狐狸跳过了懒狗。');
});

test('译文还没返回时按 Alt+A 恢复，晚到的结果不再插入', async () => {
  const engine = deferredEngine();
  const session = createPageSession({ engine });
  const blocks = [body('p1', 'The quick brown fox jumps over the lazy dog.')];

  const late = session.pressAltA(blocks, ZH);
  await session.pressAltA(blocks, ZH);
  engine.pending[0].resolve(dictionary(engine.pending[0].texts));

  assert.deepEqual((await late).insert, []);
  assert.equal(engine.pending.length, 1);
});

const FULL_PAGE_TRANSLATIONS = {
  'Example News': '示例新闻',
  'World Politics Business': '国际 政治 商业',
  'Most read this week': '本周最多阅读',
  'All rights reserved.': '保留所有权利。',
};
const fullPageDictionary = (texts) => texts.map((text) => TRANSLATIONS[text] ?? FULL_PAGE_TRANSLATIONS[text]);

function fullPageBlocks() {
  return [
    { id: 'site-title', text: 'Example News', region: 'header' },
    { id: 'menu', text: 'World Politics Business', region: 'nav' },
    body('p1', 'The quick brown fox jumps over the lazy dog.'),
    { id: 'related', text: 'Most read this week', region: 'sidebar' },
    { id: 'copyright', text: 'All rights reserved.', region: 'footer' },
    { id: 'code', text: 'const answer = 42;', region: 'skip' },
    { id: 'button', text: 'Subscribe now', region: 'skip' },
    { id: 'draft', text: 'My unfinished comment', region: 'skip' },
  ];
}

test('还没有译文时 Alt+W 做整页翻译：页眉、页脚、导航和侧栏也被译，应跳过的块仍不发送', async () => {
  const engine = fakeEngine(fullPageDictionary);
  const session = createPageSession({ engine });
  const blocks = fullPageBlocks();
  const page = pageOf(blocks);

  applyTo(page, await session.pressAltW(blocks, ZH));
  assert.deepEqual(engine.calls.flatMap((call) => call.texts).sort(), [
    'All rights reserved.',
    'Example News',
    'Most read this week',
    'The quick brown fox jumps over the lazy dog.',
    'World Politics Business',
  ]);
  assert.deepEqual(
    Object.fromEntries([...page].map(([id, { translation }]) => [id, translation])),
    {
      'site-title': '示例新闻',
      menu: '国际 政治 商业',
      p1: '敏捷的棕色狐狸跳过了懒狗。',
      related: '本周最多阅读',
      copyright: '保留所有权利。',
      code: null,
      button: null,
      draft: null,
    },
  );
});

test('已有正文译文、整页还没有时，Alt+W 只补上页眉、页脚、导航和侧栏，不先恢复', async () => {
  const engine = fakeEngine(fullPageDictionary);
  const session = createPageSession({ engine });
  const blocks = fullPageBlocks();
  const page = pageOf(blocks);
  applyTo(page, await session.pressAltA(blocks, ZH));

  const result = await session.pressAltW(blocks, ZH);
  applyTo(page, result);
  assert.deepEqual(result.remove, []);
  assert.deepEqual(engine.calls.at(-1).texts.sort(), [
    'All rights reserved.',
    'Example News',
    'Most read this week',
    'World Politics Business',
  ]);
  assert.equal(page.get('p1').translation, '敏捷的棕色狐狸跳过了懒狗。');
  assert.equal(page.get('menu').translation, '国际 政治 商业');
  assert.equal(page.get('copyright').translation, '保留所有权利。');
});

test('整页已经译过时，Alt+A 和 Alt+W 都恢复全部', async () => {
  const ways = [
    ['Alt+W 整页后按 Alt+A', [], (session, blocks) => session.pressAltA(blocks, ZH)],
    ['Alt+W 整页后按 Alt+W', [], (session, blocks) => session.pressAltW(blocks, ZH)],
    ['Alt+A 再 Alt+W 补译后按 Alt+W', ['alt-a'], (session, blocks) => session.pressAltW(blocks, ZH)],
    ['Alt+A 再 Alt+W 补译后按 Alt+A', ['alt-a'], (session, blocks) => session.pressAltA(blocks, ZH)],
  ];
  for (const [name, before, press] of ways) {
    const engine = fakeEngine(fullPageDictionary);
    const session = createPageSession({ engine });
    const blocks = fullPageBlocks();
    const page = pageOf(blocks);
    if (before.includes('alt-a')) applyTo(page, await session.pressAltA(blocks, ZH));
    applyTo(page, await session.pressAltW(blocks, ZH));
    const sent = engine.calls.length;

    applyTo(page, await press(session, blocks));
    assert.equal(engine.calls.length, sent, name);
    assert.deepEqual(
      [...page.values()].map(({ text, translation }) => [text, translation]),
      blocks.map((block) => [block.text, null]),
      name,
    );
  }
});

test('Alt+W 补译失败后，正文译文还在；再按 Alt+W 重新补译，而不是恢复', async () => {
  let offline = false;
  const engine = fakeEngine((texts) =>
    offline ? Promise.reject(new EngineError('network', '连不上服务商，请检查网络和根地址。')) : fullPageDictionary(texts),
  );
  const session = createPageSession({ engine });
  const blocks = fullPageBlocks();
  const page = pageOf(blocks);
  applyTo(page, await session.pressAltA(blocks, ZH));

  offline = true;
  const failed = await session.pressAltW(blocks, ZH);
  applyTo(page, failed);
  assert.match(failed.notice, /网络/);

  offline = false;
  const retried = await session.pressAltW(blocks, ZH);
  applyTo(page, retried);
  assert.deepEqual(retried.remove, []);
  assert.equal(page.get('p1').translation, '敏捷的棕色狐狸跳过了懒狗。');
  assert.equal(page.get('site-title').translation, '示例新闻');
});

test('菜单和右键的「翻译」在已有正文或整页译文时不会恢复', async () => {
  for (const press of ['pressAltA', 'pressAltW']) {
    const session = createPageSession({ engine: fakeEngine(fullPageDictionary) });
    const blocks = fullPageBlocks();
    const page = pageOf(blocks);
    applyTo(page, await session[press](blocks, ZH));
    const before = structuredClone(Object.fromEntries(page));

    const result = await session.translateBody(blocks, ZH);
    applyTo(page, result);
    assert.deepEqual(result.remove, [], press);
    assert.deepEqual(Object.fromEntries(page), before, press);
  }
});

test('只显示译文时，有译文的块原文被藏起来但不删除；恢复后原文重新可见', async () => {
  const engine = fakeEngine((texts) => texts.map((text) => (text === '这一段本来就是中文。' ? text : TRANSLATIONS[text])));
  const session = createPageSession({ engine });
  session.setDisplayMode('translation-only');
  const blocks = [body('p1', 'The quick brown fox jumps over the lazy dog.'), body('zh', '这一段本来就是中文。')];
  const page = pageOf(blocks);

  const translated = await session.translateBody(blocks, ZH);
  applyTo(page, translated);
  assert.deepEqual(translated.remove, []);
  assert.deepEqual(session.hiddenOriginals(), ['p1']);
  assert.deepEqual(page.get('p1'), { text: 'The quick brown fox jumps over the lazy dog.', translation: '敏捷的棕色狐狸跳过了懒狗。' });

  applyTo(page, session.restore());
  assert.deepEqual(session.hiddenOriginals(), []);
  assert.deepEqual(page.get('p1'), { text: 'The quick brown fox jumps over the lazy dog.', translation: null });
});

test('这一页已有译文时，切换显示方式立刻生效，不重新请求', async () => {
  const engine = fakeEngine(fullPageDictionary);
  const session = createPageSession({ engine });
  const blocks = fullPageBlocks();
  await session.pressAltW(blocks, ZH);
  assert.deepEqual(session.hiddenOriginals(), []);

  session.setDisplayMode('translation-only');
  assert.deepEqual(session.hiddenOriginals().sort(), ['copyright', 'menu', 'p1', 'related', 'site-title']);

  session.setDisplayMode('bilingual');
  assert.deepEqual(session.hiddenOriginals(), []);
  assert.equal(engine.calls.length, 1);
});
