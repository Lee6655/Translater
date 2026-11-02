import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createTripleSpace, isInputShortcut, translateInput } from '../extension/src/core/input-session.js';
import { createEngine } from '../extension/src/core/engine.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const KEY = 'sk-0123456789abcdef0123456789abcdef';

function replyWith(...translations) {
  return Response.json({ choices: [{ message: { role: 'assistant', content: JSON.stringify(translations) } }] });
}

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

function run(text, { settings = DEFAULT_SETTINGS, engine, readText = () => text } = {}) {
  return translateInput({ readText, settings, engine });
}

test('默认设置下「你好」成功时整段换成英语译文，没有提示', async () => {
  const { engine, requests } = fakeEngine(() => 'Hello');
  const result = await run('你好', { engine });
  assert.deepEqual(requests, [{ texts: ['你好'], targetLanguage: 'en' }]);
  assert.deepEqual(result, { replacement: 'Hello', message: null });
});

test('没有语言命令时用设置里输入框的默认目标语言', async () => {
  for (const inputTargetLanguage of ['zh-Hans', 'zh-Hant', 'ja', 'ko', 'ru', 'fr', 'es']) {
    const { engine, requests } = fakeEngine();
    await run('你好', { engine, settings: { ...DEFAULT_SETTINGS, inputTargetLanguage } });
    assert.equal(requests[0].targetLanguage, inputTargetLanguage);
  }
});

test('句首语言命令只决定这一次的目标语言，不区分大小写，命令本身不发送也不留在结果里', async () => {
  const cases = [
    ['/ja 你好', 'ja'],
    ['/JA 你好', 'ja'],
    ['/zh 你好', 'zh-Hans'],
    ['/zht 你好', 'zh-Hant'],
    ['/ZhT 你好', 'zh-Hant'],
    ['/en 你好', 'en'],
    ['/ko 你好', 'ko'],
    ['/ru 你好', 'ru'],
    ['/fr 你好', 'fr'],
    ['/es 你好', 'es'],
  ];
  for (const [text, targetLanguage] of cases) {
    const { engine, requests } = fakeEngine();
    const settings = { ...DEFAULT_SETTINGS, inputTargetLanguage: 'ko' };
    const result = await run(text, { engine, settings });
    assert.deepEqual(requests, [{ texts: ['你好'], targetLanguage }], text);
    assert.equal(result.replacement, '译:你好', text);
  }
});

test('不在句首、或不是那 8 个的斜杠词不算语言命令，整段照默认目标语言发送', async () => {
  for (const text of ['你好 /ja', '/japan 你好', '/de 你好', '/constructor 你好']) {
    const { engine, requests } = fakeEngine();
    await run(text, { engine });
    assert.deepEqual(requests, [{ texts: [text], targetLanguage: 'en' }], text);
  }
});

test('只有语言命令、没有可译文字时不发请求，输入框保持原样并提示一句', async () => {
  for (const text of ['/ja', '/ja   ', '/ZHT\n', '', '   ']) {
    const { engine, requests } = fakeEngine();
    const result = await run(text, { engine });
    assert.equal(requests.length, 0, JSON.stringify(text));
    assert.equal(result.replacement, null);
    assert.match(result.message, /^[^\n。！？]+。$/);
  }
});

test('分段标记 “ //” 只认第一次：左边连同标记原样留下，只翻译右边', async () => {
  const cases = [
    ['你好 //世界', '世界', '你好 //译:世界'],
    ['你好 //世界 //再见', '世界 //再见', '你好 //译:世界 //再见'],
    ['/ja 你好 //世界', '世界', '你好 //译:世界'],
  ];
  for (const [text, sent, replacement] of cases) {
    const { engine, requests } = fakeEngine();
    const result = await run(text, { engine });
    assert.deepEqual(requests[0].texts, [sent], text);
    assert.equal(result.replacement, replacement, text);
  }
});

test('“//” 前面不是空格时不算分段标记', async () => {
  const { engine, requests } = fakeEngine();
  await run('看 https://example.com', { engine });
  assert.deepEqual(requests[0].texts, ['看 https://example.com']);
});

test('三击空格留在末尾的空格不发送，也不留在结果里；分段标记后的空格照旧留下', async () => {
  const cases = [
    ['你好  ', '你好', '译:你好'],
    ['你好 // 世界  ', '世界', '你好 // 译:世界'],
  ];
  for (const [text, sent, replacement] of cases) {
    const { engine, requests } = fakeEngine();
    const result = await run(text, { engine });
    assert.deepEqual(requests[0].texts, [sent], text);
    assert.equal(result.replacement, replacement, text);
  }
});

test('分段标记右边没有可译文字时不发请求', async () => {
  const { engine, requests } = fakeEngine();
  const result = await run('你好 //  ', { engine });
  assert.equal(requests.length, 0);
  assert.equal(result.replacement, null);
});

test('请求失败时输入框保持触发前的文字，提示一句原因，不含完整密钥', async () => {
  const echo = { error: { message: `Authentication Fails, your api key: ${KEY} is invalid` } };
  const cases = [
    ['没填密钥', /填写密钥/, '', () => replyWith('Hello')],
    ['密钥被拒绝', /密钥无效/, KEY, () => Response.json(echo, { status: 401 })],
    ['频率限制', /频繁/, KEY, () => Response.json(echo, { status: 429 })],
    ['断网', /网络/, KEY, () => Promise.reject(new TypeError(`Failed to fetch with ${KEY}`))],
    ['条数对不上', /条数.*对不上/, KEY, () => replyWith('Hello', 'World')],
  ];
  for (const [name, expected, apiKey, respond] of cases) {
    const settings = { ...DEFAULT_SETTINGS, apiKey };
    const engine = createEngine({ ...settings, fetch: async () => respond() });
    const result = await run('你好', { engine, settings });
    assert.equal(result.replacement, null, name);
    assert.match(result.message, expected, name);
    assert.match(result.message, /^[^\n。！？]+。$/, name);
    assert.equal(result.message.includes(KEY), false, name);
  }
});

test('请求超时时输入框保持原文，提示一句超时，不自动重试', async () => {
  const settings = { ...DEFAULT_SETTINGS, apiKey: KEY };
  const requests = [];
  const fetch = async (url, init) => {
    requests.push(init);
    assert.ok(init.signal instanceof AbortSignal);
    throw new DOMException('signal timed out', 'TimeoutError');
  };
  const result = await run('你好', { engine: createEngine({ ...settings, fetch }), settings });
  assert.equal(requests.length, 1);
  assert.equal(result.replacement, null);
  assert.match(result.message, /超时/);
  assert.match(result.message, /^[^\n。！？]+。$/);
  assert.equal(result.message.includes(KEY), false);
});

test('结果返回前输入框的文字已经改过，则不覆盖，也不提示失败', async () => {
  let current = '你好';
  const engine = {
    async translate(texts) {
      current = '你好啊';
      return texts.map(() => 'Hello');
    },
  };
  const result = await run('你好', { engine, readText: () => current });
  assert.deepEqual(result, { replacement: null, message: null });
});

function pressAll(presses) {
  const tripleSpace = createTripleSpace();
  return presses.map(([key, time]) => tripleSpace.press(key, time));
}

test('约 0.4 秒内连按 3 次空格，第 3 次构成三击空格', () => {
  assert.deepEqual(pressAll([[' ', 1000], [' ', 1150], [' ', 1400]]), [false, false, true]);
});

test('相邻两下都在 0.4 秒内就算连按，整段可以长过 0.4 秒', () => {
  assert.deepEqual(pressAll([[' ', 0], [' ', 300], [' ', 600]]), [false, false, true]);
});

test('相邻空格超过 0.4 秒、或中间按了别的键，都不构成三击空格；输入法插入的空事件不打断', () => {
  assert.deepEqual(pressAll([[' ', 1000], [' ', 1200], [' ', 1601]]), [false, false, false]);
  assert.deepEqual(pressAll([[' ', 1000], ['a', 1100], [' ', 1150], [' ', 1200]]), [false, false, false, false]);
  assert.deepEqual(pressAll([[' ', 0], [null, 100], [' ', 200], [' ', 300]]), [false, false, false, true]);
});

test('三击空格之后重新计数，第 4 次空格不再触发', () => {
  assert.deepEqual(pressAll([[' ', 0], [' ', 50], [' ', 100], [' ', 150]]), [false, false, true, false]);
});

test('输入框里的 Option+I 或 Alt+I 才是快捷键，带 Command 或正在组字时不算', () => {
  const shortcut = { code: 'KeyI', altKey: true, shiftKey: false, ctrlKey: false, metaKey: false, repeat: false, isComposing: false };
  assert.equal(isInputShortcut(shortcut), true);
  assert.equal(isInputShortcut({ ...shortcut, metaKey: true }), false);
  assert.equal(isInputShortcut({ ...shortcut, isComposing: true }), false);
  assert.equal(isInputShortcut({ ...shortcut, code: 'KeyA' }), false);
});

test('引擎以外的异常不被吞掉', async () => {
  const engine = {
    async translate() {
      throw new TypeError('bug');
    },
  };
  await assert.rejects(run('你好', { engine }), TypeError);
});
