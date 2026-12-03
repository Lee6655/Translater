import { DEFAULT_WORD_CARD, wordCardId } from './word-card.js';

const DEEPSEEK_HOST = 'api.deepseek.com';

export const PROVIDERS = Object.freeze([
  Object.freeze({
    id: 'deepseek',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
    keyUrl: 'https://platform.deepseek.com/api_keys',
  }),
  Object.freeze({
    id: 'minimax',
    label: 'MiniMax',
    baseUrl: 'https://api.minimax.cn/v1',
    model: 'MiniMax-M3.1-Flash',
    keyUrl: 'https://platform.minimax.cn/console/plan',
  }),
  Object.freeze({
    id: 'kimi',
    label: 'Kimi',
    baseUrl: 'https://api.kimi.com/coding/v1',
    model: 'kimi-for-coding',
    keyUrl: 'https://www.kimi.com/code/console',
  }),
  Object.freeze({ id: 'custom', label: '自定义' }),
]);

const PRESETS = new Map(PROVIDERS.filter((provider) => provider.baseUrl).map((provider) => [provider.id, provider]));
const KNOWN_PROVIDERS = new Set(PROVIDERS.map((provider) => provider.id));

export const DEFAULT_VIDEO_SUBTITLE_FONT_SIZE = 36;
const VIDEO_SUBTITLE_FONT_SIZE_MIN = 24;
const VIDEO_SUBTITLE_FONT_SIZE_MAX = 96;

// 译文的像素字号。空的、不是整数、或超出 24–96，都回到 36。
export function videoSubtitleFontSize(value) {
  const raw = typeof value === 'string' ? value.trim() : value;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(n) || n < VIDEO_SUBTITLE_FONT_SIZE_MIN || n > VIDEO_SUBTITLE_FONT_SIZE_MAX) {
    return DEFAULT_VIDEO_SUBTITLE_FONT_SIZE;
  }
  return n;
}

export const DEFAULT_SETTINGS = Object.freeze({
  provider: 'deepseek',
  apiKeys: Object.freeze({ deepseek: '', minimax: '', kimi: '', custom: '' }),
  customBaseUrl: '',
  customModel: '',
  baseUrl: 'https://api.deepseek.com',
  apiKey: '',
  model: 'deepseek-flash',
  webTargetLanguage: 'zh-Hans',
  displayMode: 'bilingual',
  inputTargetLanguage: 'en',
  tripleSpace: true,
  selectionTranslate: true,
  wordCard: DEFAULT_WORD_CARD,
  pausedHosts: Object.freeze([]),
  videoSubtitleFontSize: DEFAULT_VIDEO_SUBTITLE_FONT_SIZE,
});

function hostname(baseUrl) {
  try {
    return new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function legacyEndpoint(stored) {
  const baseUrl = typeof stored.baseUrl === 'string' ? stored.baseUrl.trim() : DEFAULT_SETTINGS.baseUrl;
  const model = typeof stored.model === 'string' ? stored.model.trim() : DEFAULT_SETTINGS.model;
  return {
    baseUrl,
    model,
    apiKey: text(stored.apiKey),
    pinned: hostname(baseUrl) === DEEPSEEK_HOST && model === DEFAULT_SETTINGS.model,
  };
}

function apiKeysFrom(stored) {
  const incoming = stored.apiKeys && typeof stored.apiKeys === 'object' ? stored.apiKeys : {};
  return {
    deepseek: text(incoming.deepseek),
    minimax: text(incoming.minimax),
    kimi: text(incoming.kimi),
    custom: text(incoming.custom),
  };
}

function resolveEndpoint(provider, apiKeys, customBaseUrl, customModel) {
  const preset = PRESETS.get(provider);
  if (preset) return { baseUrl: preset.baseUrl, model: preset.model, apiKey: apiKeys[provider] };
  return { baseUrl: customBaseUrl, model: customModel, apiKey: apiKeys.custom };
}

export function normalizeSettings(stored = {}) {
  const known = KNOWN_PROVIDERS.has(stored.provider);
  const legacy = legacyEndpoint(stored);
  const provider = known ? stored.provider : (legacy.pinned ? 'deepseek' : 'custom');
  const apiKeys = apiKeysFrom(stored);
  if (!known) apiKeys[provider] = legacy.apiKey;
  const customBaseUrl = known ? text(stored.customBaseUrl) : (provider === 'custom' ? legacy.baseUrl : '');
  const customModel = known ? text(stored.customModel) : (provider === 'custom' ? legacy.model : '');
  const rest = { ...stored };
  for (const key of ['provider', 'apiKeys', 'customBaseUrl', 'customModel', 'baseUrl', 'apiKey', 'model']) delete rest[key];
  const settings = {
    ...DEFAULT_SETTINGS,
    ...rest,
    provider,
    apiKeys,
    customBaseUrl,
    customModel,
    ...resolveEndpoint(provider, apiKeys, customBaseUrl, customModel),
  };
  settings.wordCard = wordCardId(settings.wordCard);
  settings.videoSubtitleFontSize = videoSubtitleFontSize(settings.videoSubtitleFontSize);
  return settings;
}

// 切走之前，输入框里的密钥记在当前这家上。只有当前是自定义时，才把根地址和模型名记进自定义。
export function writeProviderForm(settings, { provider, apiKey, baseUrl, model }) {
  const current = normalizeSettings(settings);
  const apiKeys = { ...current.apiKeys, [current.provider]: text(apiKey) };
  const leavingCustom = current.provider === 'custom';
  return normalizeSettings({
    ...current,
    provider,
    apiKeys,
    customBaseUrl: leavingCustom ? text(baseUrl) : current.customBaseUrl,
    customModel: leavingCustom ? text(model) : current.customModel,
  });
}

export function providerForm(settings) {
  const current = normalizeSettings(settings);
  const preset = PRESETS.get(current.provider);
  if (preset) return { showEndpoint: false, apiKey: current.apiKey, baseUrl: '', model: '', keyUrl: preset.keyUrl };
  return {
    showEndpoint: true,
    apiKey: current.apiKey,
    baseUrl: current.customBaseUrl,
    model: current.customModel,
    keyUrl: '',
  };
}

export function persistableSettings(settings) {
  const current = normalizeSettings(settings);
  return {
    provider: current.provider,
    apiKeys: current.apiKeys,
    customBaseUrl: current.customBaseUrl,
    customModel: current.customModel,
    baseUrl: current.baseUrl,
    apiKey: current.apiKey,
    model: current.model,
  };
}
