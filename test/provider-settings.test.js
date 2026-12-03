import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeSettings, providerForm, writeProviderForm } from '../extension/src/core/settings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const DEEPSEEK_KEY = 'sk-deepseek';
const MINIMAX_KEY = 'sk-minimax';

test('没存过设置时选中 DeepSeek，密钥为空，根地址和模型名是钉死的那一组', () => {
  const settings = normalizeSettings({});
  assert.equal(settings.provider, 'deepseek');
  assert.equal(settings.apiKey, '');
  assert.equal(settings.apiKeys.deepseek, '');
  assert.equal(settings.baseUrl, 'https://api.deepseek.com');
  assert.equal(settings.model, 'deepseek-flash');
  assert.equal(providerForm(settings).showEndpoint, false);
  assert.equal(providerForm(settings).keyUrl, 'https://platform.deepseek.com/api_keys');
});

test('主机名是 api.deepseek.com 且模型名是 deepseek-flash 时归入 DeepSeek，密钥跟着走', () => {
  const settings = normalizeSettings({
    baseUrl: 'http://API.DeepSeek.COM/v1/',
    model: 'deepseek-flash',
    apiKey: `  ${DEEPSEEK_KEY}  `,
  });
  assert.equal(settings.provider, 'deepseek');
  assert.equal(settings.apiKey, DEEPSEEK_KEY);
  assert.equal(settings.apiKeys.deepseek, DEEPSEEK_KEY);
  assert.equal(settings.baseUrl, 'https://api.deepseek.com');
  assert.equal(settings.model, 'deepseek-flash');
});

test('改过根地址或模型名时归入自定义，三项原样保留', () => {
  const byUrl = normalizeSettings({
    baseUrl: 'https://llm.example.com/v1',
    model: 'my-model',
    apiKey: 'sk-custom',
  });
  assert.equal(byUrl.provider, 'custom');
  assert.equal(byUrl.baseUrl, 'https://llm.example.com/v1');
  assert.equal(byUrl.model, 'my-model');
  assert.equal(byUrl.apiKey, 'sk-custom');
  assert.equal(providerForm(byUrl).showEndpoint, true);
  assert.equal(providerForm(byUrl).keyUrl, '');

  const byModel = normalizeSettings({
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    apiKey: DEEPSEEK_KEY,
  });
  assert.equal(byModel.provider, 'custom');
  assert.equal(byModel.baseUrl, 'https://api.deepseek.com');
  assert.equal(byModel.model, 'deepseek-chat');
  assert.equal(byModel.apiKey, DEEPSEEK_KEY);
});

test('已经选过的服务商不会因为自定义填了 DeepSeek 官方地址而改回去', () => {
  const settings = normalizeSettings({
    provider: 'custom',
    apiKeys: { deepseek: DEEPSEEK_KEY, minimax: '', kimi: '', custom: 'sk-custom' },
    customBaseUrl: 'https://api.deepseek.com',
    customModel: 'deepseek-flash',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
    apiKey: 'sk-custom',
  });
  assert.equal(settings.provider, 'custom');
  assert.equal(settings.apiKey, 'sk-custom');
  assert.equal(settings.apiKeys.deepseek, DEEPSEEK_KEY);
  assert.equal(settings.baseUrl, 'https://api.deepseek.com');
  assert.equal(settings.model, 'deepseek-flash');
});

test('切换服务商时，框里的密钥留在原来那一家，新的一家用自己的密钥和钉死的地址', () => {
  const start = normalizeSettings({ apiKey: DEEPSEEK_KEY, baseUrl: 'https://api.deepseek.com', model: 'deepseek-flash' });
  const minimax = writeProviderForm(start, { provider: 'minimax', apiKey: DEEPSEEK_KEY, baseUrl: '', model: '' });
  assert.equal(minimax.provider, 'minimax');
  assert.equal(minimax.apiKeys.deepseek, DEEPSEEK_KEY);
  assert.equal(minimax.apiKey, '');
  assert.equal(minimax.baseUrl, 'https://api.minimax.cn/v1');
  assert.equal(minimax.model, 'MiniMax-M3.1-Flash');
  assert.equal(providerForm(minimax).keyUrl, 'https://platform.minimax.cn/console/plan');

  const typed = writeProviderForm(minimax, { provider: 'minimax', apiKey: MINIMAX_KEY, baseUrl: '', model: '' });
  const back = writeProviderForm(typed, { provider: 'deepseek', apiKey: MINIMAX_KEY, baseUrl: '', model: '' });
  assert.equal(back.apiKeys.minimax, MINIMAX_KEY);
  assert.equal(back.apiKey, DEEPSEEK_KEY);
  assert.equal(back.baseUrl, 'https://api.deepseek.com');

  const kimi = writeProviderForm(back, { provider: 'kimi', apiKey: DEEPSEEK_KEY, baseUrl: '', model: '' });
  assert.equal(kimi.baseUrl, 'https://api.kimi.com/coding/v1');
  assert.equal(kimi.model, 'kimi-for-coding');
  assert.equal(kimi.apiKeys.deepseek, DEEPSEEK_KEY);
  assert.equal(providerForm(kimi).keyUrl, 'https://www.kimi.com/code/console');
});

test('从 DeepSeek 改选自定义时，根地址和模型名是空的，不抄 DeepSeek', () => {
  const start = normalizeSettings({});
  const custom = writeProviderForm(start, {
    provider: 'custom',
    apiKey: '',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
  });
  assert.equal(custom.provider, 'custom');
  assert.equal(custom.customBaseUrl, '');
  assert.equal(custom.customModel, '');
  assert.equal(custom.baseUrl, '');
  assert.equal(custom.model, '');
  assert.equal(providerForm(custom).showEndpoint, true);
});

test('设置页先选服务商，三家只露密钥和申请链接，自定义才露根地址和模型名', () => {
  const html = readFileSync(join(root, 'extension/options/options.html'), 'utf8');
  const js = readFileSync(join(root, 'extension/options/options.js'), 'utf8');
  assert.match(html, /id="provider"[\s\S]*value="deepseek"[\s\S]*DeepSeek[\s\S]*value="minimax"[\s\S]*MiniMax[\s\S]*value="kimi"[\s\S]*Kimi[\s\S]*value="custom"[\s\S]*自定义/);
  assert.match(html, /id="endpointFields"[^>]*hidden/);
  assert.match(html, /id="keyLink"[^>]*target="_blank"[^>]*>申请密钥/);
  assert.match(js, /writeProviderForm/);
  assert.match(html, /选一家服务商，填写密钥/);
});

test('视频字幕字号默认 36，空的和非法回到 36', () => {
  assert.equal(normalizeSettings({}).videoSubtitleFontSize, 36);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: '' }).videoSubtitleFontSize, 36);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: '  ' }).videoSubtitleFontSize, 36);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: 'nope' }).videoSubtitleFontSize, 36);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: 12 }).videoSubtitleFontSize, 36);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: 200 }).videoSubtitleFontSize, 36);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: 36.5 }).videoSubtitleFontSize, 36);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: '48' }).videoSubtitleFontSize, 48);
  assert.equal(normalizeSettings({ videoSubtitleFontSize: 64 }).videoSubtitleFontSize, 64);
});

test('自定义里改过的根地址和模型名会留下', () => {
  const custom = writeProviderForm(normalizeSettings({ provider: 'custom' }), {
    provider: 'custom',
    apiKey: 'sk-custom',
    baseUrl: ' https://llm.example.com/v1 ',
    model: ' my-model ',
  });
  assert.equal(custom.baseUrl, 'https://llm.example.com/v1');
  assert.equal(custom.model, 'my-model');
  assert.equal(custom.apiKey, 'sk-custom');
});
