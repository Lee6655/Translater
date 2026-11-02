import { test } from 'node:test';
import assert from 'node:assert/strict';

import { testConnection } from '../extension/src/core/session.js';
import { createEngine } from '../extension/src/core/engine.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const KEY = 'sk-0123456789abcdef0123456789abcdef';

function fakeFetch(respond = () => replyWith('你好')) {
  const requests = [];
  const fetch = async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(init.body) });
    return respond();
  };
  return { fetch, requests };
}

function replyWith(content) {
  return Response.json({ choices: [{ message: { role: 'assistant', content: JSON.stringify([content]) } }] });
}

function assertOneSentenceWithoutKey(message) {
  assert.match(message, /^[^\n。！？]+[。！？]$/);
  assert.equal(message.includes(KEY), false);
}

function run(settings, fetch) {
  return testConnection({ settings, engine: createEngine({ ...settings, fetch }) });
}

test('默认设置下测试连接发往 DeepSeek 官方根地址，用 deepseek-flash 模型', async () => {
  const { fetch, requests } = fakeFetch();
  await run({ ...DEFAULT_SETTINGS, apiKey: KEY }, fetch);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.deepseek.com/chat/completions');
  assert.equal(requests[0].body.model, 'deepseek-flash');
});

test('没填密钥时测试连接不发出请求，并提示去填写密钥', async () => {
  for (const apiKey of ['', '   ']) {
    const { fetch, requests } = fakeFetch();
    const result = await run({ ...DEFAULT_SETTINGS, apiKey }, fetch);
    assert.equal(requests.length, 0);
    assert.equal(result.ok, false);
    assert.match(result.message, /填写密钥/);
  }
});

test('测试连接发送 “Hello”，目标语言用网页翻译当前的目标语言', async () => {
  const cases = [
    [DEFAULT_SETTINGS.webTargetLanguage, 'Simplified Chinese'],
    ['ja', 'Japanese'],
  ];
  for (const [webTargetLanguage, languageName] of cases) {
    const { fetch, requests } = fakeFetch();
    await run({ ...DEFAULT_SETTINGS, webTargetLanguage, apiKey: KEY }, fetch);
    const sent = JSON.stringify(requests[0].body.messages);
    assert.match(sent, /Hello/);
    assert.match(sent, new RegExp(languageName));
  }
});

test('测试连接成功时只有一句话，带上译文，不含密钥', async () => {
  const { fetch } = fakeFetch(() => replyWith('你好'));
  const result = await run({ ...DEFAULT_SETTINGS, apiKey: KEY }, fetch);
  assert.equal(result.ok, true);
  assert.match(result.message, /成功/);
  assert.match(result.message, /你好/);
  assertOneSentenceWithoutKey(result.message);
});

test('密钥被拒绝时只有一句话说密钥无效，不含服务商回显的完整密钥', async () => {
  const { fetch } = fakeFetch(() =>
    Response.json({ error: { message: `Authentication Fails, your api key: ${KEY} is invalid` } }, { status: 401 }),
  );
  const result = await run({ ...DEFAULT_SETTINGS, apiKey: KEY }, fetch);
  assert.equal(result.ok, false);
  assert.match(result.message, /密钥无效/);
  assertOneSentenceWithoutKey(result.message);
});

test('频率限制、断网、服务商出错、回复格式不对、根地址无效时，各只有一句话，不含密钥', async () => {
  const echo = { error: { message: `request with key ${KEY} failed` } };
  const cases = [
    ['频率限制', /频繁/, {}, () => Response.json(echo, { status: 429 })],
    ['断网', /网络/, {}, () => Promise.reject(new TypeError(`Failed to fetch with ${KEY}`))],
    ['服务商出错', /500/, {}, () => Response.json(echo, { status: 500 })],
    ['回复不是 JSON', /格式/, {}, () => new Response(`<html>${KEY}</html>`, { status: 200 })],
    ['回复不是译文数组', /格式/, {}, () => Response.json({ choices: [{ message: { content: `sure! ${KEY}` } }] })],
    ['根地址无效', /根地址/, { baseUrl: 'api.deepseek.com' }, () => replyWith('你好')],
  ];
  for (const [name, expected, overrides, respond] of cases) {
    const { fetch } = fakeFetch(respond);
    const result = await run({ ...DEFAULT_SETTINGS, apiKey: KEY, ...overrides }, fetch);
    assert.equal(result.ok, false, name);
    assert.match(result.message, expected, name);
    assertOneSentenceWithoutKey(result.message);
  }
});

test('连到 api.deepseek.com 时这次请求关闭思考', async () => {
  for (const baseUrl of ['https://api.deepseek.com', 'https://api.deepseek.com/v1/']) {
    const { fetch, requests } = fakeFetch();
    await run({ ...DEFAULT_SETTINGS, baseUrl, apiKey: KEY }, fetch);
    assert.deepEqual(requests[0].body.thinking, { type: 'disabled' }, baseUrl);
  }
});

test('根地址是别的主机时不发送思考字段', async () => {
  for (const baseUrl of ['https://llm.example.com/v1', 'https://deepseek.example.com', 'http://localhost:11434/v1']) {
    const { fetch, requests } = fakeFetch();
    await run({ ...DEFAULT_SETTINGS, baseUrl, apiKey: KEY }, fetch);
    assert.equal('thinking' in requests[0].body, false, baseUrl);
  }
});

test('选中 MiniMax 时请求发往国内根地址，用月套餐的 MiniMax-M3.1-Flash，思考调到最低档', async () => {
  const { fetch, requests } = fakeFetch();
  await run({
    ...DEFAULT_SETTINGS,
    provider: 'minimax',
    baseUrl: 'https://api.minimax.cn/v1',
    model: 'MiniMax-M3.1-Flash',
    apiKey: KEY,
  }, fetch);
  assert.equal(requests[0].url, 'https://api.minimax.cn/v1/chat/completions');
  assert.equal(requests[0].body.model, 'MiniMax-M3.1-Flash');
  assert.equal(requests[0].body.reasoning_effort, 'low');
  assert.equal('thinking' in requests[0].body, false);
  assert.equal(requests[0].body.temperature, 0.2);
});

test('选中 Kimi 时走 Coding 订阅，推理强度为最低档，不带温度和思考开关', async () => {
  const { fetch, requests } = fakeFetch();
  await run({
    ...DEFAULT_SETTINGS,
    provider: 'kimi',
    baseUrl: 'https://api.kimi.com/coding/v1',
    model: 'kimi-for-coding',
    apiKey: KEY,
  }, fetch);
  assert.equal(requests[0].url, 'https://api.kimi.com/coding/v1/chat/completions');
  assert.equal(requests[0].body.model, 'kimi-for-coding');
  assert.equal(requests[0].body.reasoning_effort, 'low');
  assert.equal('temperature' in requests[0].body, false);
  assert.equal('thinking' in requests[0].body, false);
});

test('HTTP 402 说明余额或套餐额度不足，不提密钥，也不叫人改根地址', async () => {
  const body = { error: { message: `insufficient balance for key ${KEY}`, code: 1008 } };
  const { fetch } = fakeFetch(() => Response.json(body, { status: 402 }));
  const result = await run({
    ...DEFAULT_SETTINGS,
    provider: 'minimax',
    baseUrl: 'https://api.minimax.cn/v1',
    model: 'MiniMax-M3',
    apiKey: KEY,
  }, fetch);
  assert.equal(result.ok, false);
  assert.match(result.message, /余额|额度/);
  assert.doesNotMatch(result.message, /根地址/);
  assertOneSentenceWithoutKey(result.message);
});

test('套餐不含该模型时说明套餐，不把密钥说成无效', async () => {
  const body = { base_resp: { status_code: 2068, status_msg: `plan cannot use model, key ${KEY}` } };
  const { fetch } = fakeFetch(() => Response.json(body, { status: 402 }));
  const result = await run({ ...DEFAULT_SETTINGS, provider: 'minimax', apiKey: KEY }, fetch);
  assert.equal(result.ok, false);
  assert.match(result.message, /套餐/);
  assert.match(result.message, /模型/);
  assert.doesNotMatch(result.message, /密钥无效/);
  assertOneSentenceWithoutKey(result.message);
});

test('三家已知服务商失败时不叫人去改根地址和模型名，自定义仍会', async () => {
  const preset = { ...DEFAULT_SETTINGS, provider: 'deepseek', apiKey: KEY };
  const custom = {
    ...DEFAULT_SETTINGS,
    provider: 'custom',
    baseUrl: 'https://llm.example.com/v1',
    model: 'my-model',
    apiKey: KEY,
  };
  const cases = [
    ['断网', () => Promise.reject(new TypeError('Failed to fetch')), /网络/, /根地址/],
    ['回复不是译文数组', () => Response.json({ choices: [{ message: { content: 'sure' } }] }), /格式/, /模型名/],
    ['服务商出错', () => Response.json({ error: { message: 'nope' } }, { status: 500 }), /500/, /模型名/],
  ];
  for (const [name, respond, kept, dropped] of cases) {
    const presetResult = await run(preset, fakeFetch(respond).fetch);
    assert.match(presetResult.message, kept, name);
    assert.doesNotMatch(presetResult.message, dropped, name);
    const customResult = await run(custom, fakeFetch(respond).fetch);
    assert.match(customResult.message, kept, `${name} 自定义`);
    assert.match(customResult.message, dropped, `${name} 自定义`);
  }
});

test('改过的根地址和模型名被使用，/chat/completions 只拼接一次', async () => {
  const cases = [
    ['https://llm.example.com/v1', 'https://llm.example.com/v1/chat/completions'],
    ['https://llm.example.com/v1/', 'https://llm.example.com/v1/chat/completions'],
    ['https://llm.example.com/v1/chat/completions', 'https://llm.example.com/v1/chat/completions'],
    ['https://llm.example.com/v1/chat/completions/', 'https://llm.example.com/v1/chat/completions'],
  ];
  for (const [baseUrl, expected] of cases) {
    const { fetch, requests } = fakeFetch();
    await run({ ...DEFAULT_SETTINGS, baseUrl, model: 'my-model', apiKey: KEY }, fetch);
    assert.equal(requests[0].url, expected, baseUrl);
    assert.equal(requests[0].body.model, 'my-model');
  }
});
