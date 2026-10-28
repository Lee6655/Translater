import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createPageSession } from '../extension/src/core/page-session.js';
import { translateInput } from '../extension/src/core/input-session.js';
import { createEngine } from '../extension/src/core/engine.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const ZH = 'zh-Hans';
const PARAGRAPH = { id: 'p1', text: 'The quick brown fox jumps over the lazy dog.', region: 'body' };

function fakeEngine() {
  const calls = [];
  return {
    calls,
    async translate(texts) {
      calls.push(texts);
      return texts.map((text) => `译:${text}`);
    },
  };
}

const HEADER = { id: 'site-title', text: 'Example News Network', region: 'header' };
const LATER = { id: 'p2', text: 'Read the full report on our blog.', region: 'body' };

function switchablePause(pageUrl, engine) {
  const site = { pausedHosts: [] };
  const session = createPageSession({ engine, wait: async () => {}, pageUrl, readPausedHosts: () => site.pausedHosts });
  return { site, session };
}

test('当前主机已暂停时，Alt+A 和菜单里的「翻译」都不向引擎要译文，并提示这个网站已暂停', async () => {
  for (const action of ['pressAltA', 'translateBody']) {
    const engine = fakeEngine();
    const session = createPageSession({
      engine,
      pageUrl: 'https://www.example.com/news/1',
      readPausedHosts: () => ['www.example.com'],
    });
    const result = await session[action]([PARAGRAPH], ZH);
    assert.equal(engine.calls.length, 0, action);
    assert.deepEqual(result.insert, [], action);
    assert.match(result.notice, /这个网站已暂停/, action);
  }
});

test('当前主机已暂停时，Alt+W 的整页翻译不向引擎要译文，并提示这个网站已暂停', async () => {
  const engine = fakeEngine();
  const { site, session } = switchablePause('https://www.example.com/', engine);
  site.pausedHosts = ['www.example.com'];
  const result = await session.pressAltW([HEADER, PARAGRAPH], ZH);
  assert.equal(engine.calls.length, 0);
  assert.deepEqual(result.insert, []);
  assert.match(result.notice, /这个网站已暂停/);
});

test('正文已译后暂停，Alt+W 不补译也不恢复；取消暂停后 Alt+W 照常补上页眉', async () => {
  const engine = fakeEngine();
  const { site, session } = switchablePause('https://www.example.com/', engine);
  await session.translateBody([HEADER, PARAGRAPH], ZH);

  site.pausedHosts = ['www.example.com'];
  const paused = await session.pressAltW([HEADER, PARAGRAPH], ZH);
  assert.deepEqual(engine.calls, [[PARAGRAPH.text]]);
  assert.deepEqual(paused, { insert: [], remove: [], notice: paused.notice });
  assert.match(paused.notice, /这个网站已暂停/);

  site.pausedHosts = [];
  const filled = await session.pressAltW([HEADER, PARAGRAPH], ZH);
  assert.deepEqual(filled.insert, [{ blockId: 'site-title', text: `译:${HEADER.text}` }]);
});

test('网页翻译开着时暂停，后来出现的块不向引擎要译文，也不逐次提示', async () => {
  const engine = fakeEngine();
  const { site, session } = switchablePause('https://www.example.com/', engine);
  await session.translateBody([PARAGRAPH], ZH);

  site.pausedHosts = ['www.example.com'];
  const result = await session.blocksAdded([LATER]);
  assert.deepEqual(engine.calls, [[PARAGRAPH.text]]);
  assert.deepEqual(result, { insert: [], remove: [], notice: null });
});

test('暂停时恢复照常可用：Alt+A、Alt+W 的恢复分支和菜单里的「恢复」都去掉已插入的译文', async () => {
  const cases = [
    ['Alt+A', (session) => session.translateBody([PARAGRAPH], ZH), (session) => session.pressAltA([PARAGRAPH], ZH)],
    ['Alt+W', (session) => session.pressAltW([HEADER, PARAGRAPH], ZH), (session) => session.pressAltW([HEADER, PARAGRAPH], ZH)],
    ['菜单「恢复」', (session) => session.translateBody([PARAGRAPH], ZH), async (session) => session.restore()],
  ];
  for (const [name, translate, restore] of cases) {
    const { site, session } = switchablePause('https://www.example.com/', fakeEngine());
    const translated = await translate(session);
    site.pausedHosts = ['www.example.com'];
    const restored = await restore(session);
    assert.deepEqual(
      [...restored.remove].sort(),
      translated.insert.map(({ blockId }) => blockId).sort(),
      name,
    );
    assert.ok(restored.remove.length > 0, name);
  }
});

test('当前主机已暂停时，输入框翻译不向引擎要译文，输入框保持原样，并提示一句这个网站已暂停', async () => {
  const engine = fakeEngine();
  const result = await translateInput({
    readText: () => '/ja 你好',
    settings: { ...DEFAULT_SETTINGS, pausedHosts: ['localhost:3000'] },
    engine,
    pageUrl: 'http://localhost:3000/chat',
  });
  assert.equal(engine.calls.length, 0);
  assert.equal(result.replacement, null);
  assert.match(result.message, /这个网站已暂停/);
  assert.match(result.message, /^[^\n。！？]+。$/);
});

test('另一个主机被暂停时，输入框翻译照常进行', async () => {
  const engine = fakeEngine();
  const result = await translateInput({
    readText: () => '你好',
    settings: { ...DEFAULT_SETTINGS, pausedHosts: ['localhost:3000'] },
    engine,
    pageUrl: 'http://localhost:8080/chat',
  });
  assert.deepEqual(result, { replacement: '译:你好', message: null });
});

test('暂停不动密钥：取消暂停后，同一页不用刷新就用原来的密钥照常请求', async () => {
  const key = 'sk-0123456789abcdef0123456789abcdef';
  const requests = [];
  const fetch = async (url, init) => {
    requests.push(init.headers.Authorization);
    const texts = JSON.parse(JSON.parse(init.body).messages.at(-1).content);
    const content = JSON.stringify(texts.map(() => '敏捷的棕色狐狸跳过了懒狗。'));
    return Response.json({ choices: [{ message: { role: 'assistant', content } }] });
  };
  let pausedHosts = ['www.example.com'];
  const session = createPageSession({
    engine: createEngine({ ...DEFAULT_SETTINGS, apiKey: key, fetch }),
    pageUrl: 'https://www.example.com/',
    readPausedHosts: () => pausedHosts,
  });

  assert.match((await session.pressAltA([PARAGRAPH], ZH)).notice, /这个网站已暂停/);
  assert.equal(requests.length, 0);

  pausedHosts = [];
  const result = await session.pressAltA([PARAGRAPH], ZH);
  assert.deepEqual(requests, [`Bearer ${key}`]);
  assert.deepEqual(result.insert, [{ blockId: 'p1', text: '敏捷的棕色狐狸跳过了懒狗。' }]);
});

test('暂停按地址栏里的主机部分算：子域名、根域和端口不同就是另一个主机，路径和查询不影响', async () => {
  const cases = [
    ['www.example.com', 'https://news.example.com/', false],
    ['www.example.com', 'https://example.com/', false],
    ['example.com', 'https://www.example.com/', false],
    ['localhost:3000', 'http://localhost:8080/', false],
    ['localhost:3000', 'http://localhost/', false],
    ['www.example.com', 'https://www.example.com/a/b?q=1#top', true],
    ['www.example.com', 'http://WWW.Example.com/', true],
    ['localhost:3000', 'http://localhost:3000/app', true],
    ['127.0.0.1:8080', 'http://127.0.0.1:8080/', true],
  ];
  for (const [pausedHost, pageUrl, paused] of cases) {
    const engine = fakeEngine();
    const session = createPageSession({ engine, pageUrl, readPausedHosts: () => [pausedHost] });
    const result = await session.translateBody([PARAGRAPH], ZH);
    const label = `暂停 ${pausedHost}，打开 ${pageUrl}`;
    assert.equal(engine.calls.length, paused ? 0 : 1, label);
    assert.equal(/这个网站已暂停/.test(result.notice ?? ''), paused, label);
  }
});
