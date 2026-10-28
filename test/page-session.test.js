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

test('请求超时时停住并提示超时，不自动重试；已译的块留下，失败的块不插入', async () => {
  const key = 'sk-0123456789abcdef0123456789abcdef';
  let stalled = false;
  const requests = [];
  const fetch = async (url, init) => {
    requests.push(init);
    assert.ok(init.signal instanceof AbortSignal);
    if (stalled) throw new DOMException('signal timed out', 'TimeoutError');
    const texts = JSON.parse(JSON.parse(init.body).messages.at(-1).content);
    return Response.json({ choices: [{ message: { role: 'assistant', content: JSON.stringify(dictionary(texts)) } }] });
  };
  const session = createPageSession({ engine: createEngine({ ...DEFAULT_SETTINGS, apiKey: key, fetch }) });
  const translated = body('p1', 'The quick brown fox jumps over the lazy dog.');
  const page = pageOf([translated, body('p2', 'Read the full report on our blog.')]);
  applyTo(page, await session.translateBody([translated], ZH));

  stalled = true;
  const result = await session.translateBody([translated, body('p2', 'Read the full report on our blog.')], ZH);
  applyTo(page, result);
  assert.equal(requests.length, 2);
  assert.match(result.notice, /超时/);
  assert.equal(result.notice.includes(key), false);
  assert.deepEqual(Object.fromEntries(page), {
    p1: { text: 'The quick brown fox jumps over the lazy dog.', translation: '敏捷的棕色狐狸跳过了懒狗。' },
    p2: { text: 'Read the full report on our blog.', translation: null },
  });
});

test('接真实引擎时服务商返回的条数对不上，这一批不插入，提示条数对不上', async () => {
  const fetch = async () =>
    Response.json({ choices: [{ message: { role: 'assistant', content: JSON.stringify(['引言', '多出来的一条']) } }] });
  const engine = createEngine({ ...DEFAULT_SETTINGS, apiKey: 'sk-test', fetch });
  const session = createPageSession({ engine });
  const result = await session.translateBody([body('h1', 'Introduction')], ZH);
  assert.deepEqual(result.insert, []);
  assert.match(result.notice, /条数.*对不上/);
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

const echoEngine = () => fakeEngine((texts) => texts.map((text) => `译：${text}`));

function paragraphs(count, length = 30) {
  return Array.from({ length: count }, (_, index) => body(`p${index}`, `Paragraph ${index} `.padEnd(length, 'x')));
}

test('很长的一页按每批最多 20 块请求，所有块都插入译文', async () => {
  const engine = echoEngine();
  const session = createPageSession({ engine });
  const blocks = paragraphs(45);

  const result = await session.translateBody(blocks, ZH);
  assert.deepEqual(
    engine.calls.map((call) => call.texts.length),
    [20, 20, 5],
  );
  assert.equal(result.insert.length, 45);
  assert.deepEqual(result.insert[44], { blockId: 'p44', text: `译：${blocks[44].text}` });
});

test('一批合计约 4000 个字符就先发出，单块超长时自成一批', async () => {
  const engine = echoEngine();
  const session = createPageSession({ engine });
  const lengths = [1500, 1500, 1500, 5000, 100, 100];
  const blocks = lengths.map((length, index) => body(`p${index}`, `Paragraph ${index} `.padEnd(length, 'x')));

  const result = await session.translateBody(blocks, ZH);
  assert.deepEqual(
    engine.calls.map((call) => call.texts.map((text) => text.length)),
    [[1500, 1500], [1500], [5000], [100, 100]],
  );
  assert.equal(result.insert.length, 6);
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

function answer(request) {
  request.resolve(request.texts.map((text) => `译：${text}`));
}

test('同一页同时最多 3 个请求在途，返回一个才发下一个', async () => {
  const engine = deferredEngine();
  const session = createPageSession({ engine });
  const blocks = paragraphs(100);

  const first = session.translateBody(blocks.slice(0, 80), ZH);
  const second = session.translateBody(blocks.slice(80), ZH);
  await settle();
  assert.equal(engine.pending.length, 3);

  answer(engine.pending[0]);
  await settle();
  assert.equal(engine.pending.length, 4);

  for (let answered = 1; answered < 5; answered += 1) {
    answer(engine.pending[answered]);
    await settle();
  }
  assert.equal(engine.pending.length, 5);
  assert.equal((await first).insert.length, 80);
  assert.equal((await second).insert.length, 20);
});

test('某一批失败时，其他批的译文留下，失败那批的块不插入，也不自动重试', async () => {
  const engine = fakeEngine((texts) => {
    if (texts.includes('Paragraph 20 xxxxxxxxxxxxxxxxx')) {
      return Promise.reject(new EngineError('rate-limited', '请求太频繁，服务商暂时限流，请稍后再试。'));
    }
    return texts.map((text) => `译：${text}`);
  });
  const session = createPageSession({ engine });
  const blocks = paragraphs(45);

  const result = await session.translateBody(blocks, ZH);
  await settle();
  assert.equal(engine.calls.length, 3);
  assert.match(result.notice, /频繁/);
  const inserted = result.insert.map((item) => item.blockId);
  assert.equal(inserted.length, 25);
  assert.ok(inserted.includes('p19') && inserted.includes('p40'));
  assert.ok(!inserted.includes('p20') && !inserted.includes('p39'));
});

const DEEPSEEK = { baseUrl: 'https://api.deepseek.com', model: 'deepseek-flash' };
const FOX = 'The quick brown fox jumps over the lazy dog.';

test('同一页里相同原文、目标语言、根地址和模型名只请求一次，恢复后再译也不再请求', async () => {
  const engine = fakeEngine(dictionary);
  const session = createPageSession({ engine });
  const blocks = [body('p1', FOX), body('p2', FOX)];

  const first = await session.translateBody(blocks, ZH, DEEPSEEK);
  assert.deepEqual(engine.calls, [{ texts: [FOX], targetLanguage: ZH }]);
  assert.deepEqual(first.insert, [
    { blockId: 'p1', text: '敏捷的棕色狐狸跳过了懒狗。' },
    { blockId: 'p2', text: '敏捷的棕色狐狸跳过了懒狗。' },
  ]);

  session.restore();
  const again = await session.translateBody([body('p3', FOX)], ZH, DEEPSEEK);
  assert.equal(engine.calls.length, 1);
  assert.deepEqual(again.insert, [{ blockId: 'p3', text: '敏捷的棕色狐狸跳过了懒狗。' }]);
});

test('目标语言、根地址或模型名换了，相同原文会重新请求', async () => {
  const engine = fakeEngine((texts) => texts.map((text) => `译：${text}`));
  const session = createPageSession({ engine });
  const settingsList = [
    [ZH, DEEPSEEK],
    ['ja', DEEPSEEK],
    [ZH, { ...DEEPSEEK, baseUrl: 'https://llm.example.com/v1' }],
    [ZH, { ...DEEPSEEK, model: 'deepseek-pro' }],
  ];
  for (const [targetLanguage, endpoint] of settingsList) {
    await session.translateBody([body('p1', FOX)], targetLanguage, endpoint);
    session.restore();
  }
  assert.equal(engine.calls.length, 4);
});

const REPORT = 'Read the full report on our blog.';

function manualTimer() {
  const waiting = [];
  return {
    wait: () => new Promise((resolve) => waiting.push(resolve)),
    elapse: () => waiting.splice(0).forEach((resolve) => resolve()),
  };
}

test('网页翻译开着时，后来出现的块按同样的范围规则被译', async () => {
  const engine = fakeEngine(dictionary);
  const timer = manualTimer();
  const session = createPageSession({ engine, wait: timer.wait });
  const later = [{ id: 'menu', text: 'World Politics', region: 'nav' }, body('p2', REPORT), body('page', '42')];
  const page = pageOf([body('p1', FOX), ...later]);

  applyTo(page, await session.translateBody([body('p1', FOX)], ZH, DEEPSEEK));
  const added = session.blocksAdded(later);
  timer.elapse();
  applyTo(page, await added);

  assert.deepEqual(engine.calls.at(-1), { texts: [REPORT], targetLanguage: ZH });
  assert.deepEqual(
    [...page].map(([id, { translation }]) => [id, translation]),
    [
      ['p1', '敏捷的棕色狐狸跳过了懒狗。'],
      ['menu', null],
      ['p2', '在我们的博客上阅读完整报告。'],
      ['page', null],
    ],
  );
});

test('连续出现的新块先合并，再一起请求', async () => {
  const engine = fakeEngine(dictionary);
  const timer = manualTimer();
  const session = createPageSession({ engine, wait: timer.wait });
  const page = pageOf([body('p1', FOX), body('h1', 'Introduction'), body('p2', REPORT)]);

  applyTo(page, await session.translateBody([body('p1', FOX)], ZH, DEEPSEEK));
  const added = [session.blocksAdded([body('h1', 'Introduction')]), session.blocksAdded([body('h1', 'Introduction'), body('p2', REPORT)])];
  timer.elapse();
  for (const result of await Promise.all(added)) applyTo(page, result);

  assert.deepEqual(engine.calls.slice(1), [{ texts: ['Introduction', REPORT], targetLanguage: ZH }]);
  assert.equal(page.get('h1').translation, '引言');
  assert.equal(page.get('p2').translation, '在我们的博客上阅读完整报告。');
});

test('后来出现的块与还在途的请求原文相同时，等那次的译文，不发第二次请求', async () => {
  const engine = deferredEngine();
  const timer = manualTimer();
  const session = createPageSession({ engine, wait: timer.wait });

  const opening = session.translateBody([body('p1', FOX)], ZH, DEEPSEEK);
  const added = session.blocksAdded([body('p9', FOX)]);
  timer.elapse();
  await settle();
  assert.equal(engine.pending.length, 1);

  engine.pending[0].resolve(dictionary(engine.pending[0].texts));
  assert.deepEqual((await opening).insert, [{ blockId: 'p1', text: '敏捷的棕色狐狸跳过了懒狗。' }]);
  assert.deepEqual((await added).insert, [{ blockId: 'p9', text: '敏捷的棕色狐狸跳过了懒狗。' }]);
});

const EMPTY = { insert: [], remove: [], notice: null };

test('刷新后的新会话不带着上次的「开着」，也不记得上次的译文', async () => {
  const engine = fakeEngine(dictionary);
  const timer = manualTimer();
  const before = createPageSession({ engine, wait: timer.wait });
  await before.translateBody([body('p1', FOX)], ZH, DEEPSEEK);

  const after = createPageSession({ engine, wait: timer.wait });
  const added = after.blocksAdded([body('p1', FOX), body('p2', REPORT)]);
  timer.elapse();
  assert.deepEqual(await added, EMPTY);
  assert.equal(engine.calls.length, 1);

  await after.translateBody([body('p1', FOX)], ZH, DEEPSEEK);
  assert.equal(engine.calls.length, 2);
});

test('恢复之后，后来出现的块不再请求；恢复前已在等或已发出的，结果不再插入', async () => {
  const engine = deferredEngine();
  const timer = manualTimer();
  const session = createPageSession({ engine, wait: timer.wait });
  const opening = session.translateBody([body('p1', FOX)], ZH, DEEPSEEK);
  answer(engine.pending[0]);
  await opening;

  const sent = session.blocksAdded([body('h1', 'Introduction')]);
  timer.elapse();
  await settle();
  assert.equal(engine.pending.length, 2);
  const waiting = session.blocksAdded([body('p2', REPORT)]);
  session.restore();
  timer.elapse();
  answer(engine.pending[1]);
  assert.deepEqual(await sent, EMPTY);
  assert.deepEqual(await waiting, EMPTY);

  const afterRestore = session.blocksAdded([body('p3', 'Dogs sleep for most of the day.')]);
  timer.elapse();
  assert.deepEqual(await afterRestore, EMPTY);
  assert.equal(engine.pending.length, 2);
});

test('恢复时还在排队、没发出的批不再发出', async () => {
  const engine = deferredEngine();
  const session = createPageSession({ engine });
  const translating = session.translateBody(paragraphs(100), ZH, DEEPSEEK);
  await settle();
  session.restore();
  for (const request of engine.pending.slice()) answer(request);
  await settle();

  assert.equal(engine.pending.length, 3);
  assert.deepEqual(await translating, EMPTY);
});

test('后来出现的块请求失败时提示，此后不再自动请求新块，也不重发失败的块', async () => {
  let failing = false;
  const engine = fakeEngine((texts) =>
    failing ? Promise.reject(new EngineError('network', '连不上服务商，请检查网络和根地址。')) : dictionary(texts),
  );
  const timer = manualTimer();
  const session = createPageSession({ engine, wait: timer.wait });
  const page = pageOf([body('p1', FOX), body('h1', 'Introduction'), body('p2', REPORT)]);
  applyTo(page, await session.translateBody([body('p1', FOX)], ZH, DEEPSEEK));

  failing = true;
  const failed = session.blocksAdded([body('h1', 'Introduction')]);
  timer.elapse();
  const result = await failed;
  applyTo(page, result);
  assert.match(result.notice, /网络/);

  const next = session.blocksAdded([body('h1', 'Introduction'), body('p2', REPORT)]);
  timer.elapse();
  applyTo(page, await next);
  assert.equal(engine.calls.length, 2);
  assert.deepEqual(
    [...page].map(([id, { translation }]) => [id, translation]),
    [
      ['p1', '敏捷的棕色狐狸跳过了懒狗。'],
      ['h1', null],
      ['p2', null],
    ],
  );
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

test('整页翻译开着时，后来出现的页眉、页脚、导航和侧栏块也被译，应跳过的块仍不发送', async () => {
  for (const [name, open] of [
    ['Alt+W 整页翻译', ['pressAltW']],
    ['Alt+A 后 Alt+W 补译', ['pressAltA', 'pressAltW']],
  ]) {
    const engine = fakeEngine(fullPageDictionary);
    const timer = manualTimer();
    const session = createPageSession({ engine, wait: timer.wait });
    const later = fullPageBlocks().filter((block) => block.id !== 'p1');
    const page = pageOf([body('p1', FOX), ...later]);
    for (const press of open) applyTo(page, await session[press]([body('p1', FOX)], ZH, DEEPSEEK));

    const added = session.blocksAdded(later);
    timer.elapse();
    applyTo(page, await added);
    assert.deepEqual(
      Object.fromEntries([...page].map(([id, { translation }]) => [id, translation])),
      {
        p1: '敏捷的棕色狐狸跳过了懒狗。',
        'site-title': '示例新闻',
        menu: '国际 政治 商业',
        related: '本周最多阅读',
        copyright: '保留所有权利。',
        code: null,
        button: null,
        draft: null,
      },
      name,
    );
  }
});

test('只显示译文时，后来出现的块插入译文后原文也被藏起来', async () => {
  const engine = fakeEngine(dictionary);
  const timer = manualTimer();
  const session = createPageSession({ engine, wait: timer.wait });
  session.setDisplayMode('translation-only');
  await session.translateBody([body('p1', FOX)], ZH, DEEPSEEK);

  const added = session.blocksAdded([body('p2', REPORT)]);
  timer.elapse();
  assert.deepEqual((await added).insert, [{ blockId: 'p2', text: '在我们的博客上阅读完整报告。' }]);
  assert.deepEqual(session.hiddenOriginals(), ['p1', 'p2']);
});
