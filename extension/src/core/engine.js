import { languageByCode } from './languages.js';
import { parseWordTranslation } from './word-card.js';

const COMPLETIONS_PATH = '/chat/completions';
const TEMPERATURE = 0.2;
const DEEPSEEK_HOST = 'api.deepseek.com';
// Chrome 会终止 fetch 响应超过 30 秒还没到的扩展后台，超时要比它短，提示才来得及发回页面
const REQUEST_TIMEOUT_MS = 25_000;
const TIMEOUT_MESSAGE = '服务商太久没有回复，请求已超时，请稍后再试。';

const isTimeout = (error) => error instanceof DOMException && error.name === 'TimeoutError';

export class EngineError extends Error {
  constructor(kind, message, options) {
    super(message, options);
    this.name = 'EngineError';
    this.kind = kind;
  }
}

export function countMismatchError() {
  return new EngineError('count-mismatch', '服务商返回的译文条数与原文对不上，没有采用这次的译文。');
}

export function noReplyError() {
  return new EngineError('no-reply', '扩展后台没有回应，请在扩展管理页重新加载扩展并刷新本页后再试。');
}

function systemPrompt(targetLanguage) {
  const name = languageByCode(targetLanguage).englishName;
  return [
    `You are a translation engine. The user message is a JSON array of strings.`,
    `Translate each string into ${name}.`,
    `Reply with only a JSON array of strings: the same number of items, in the same order, with no explanations.`,
    `If a string is already in ${name}, return it unchanged.`,
  ].join(' ');
}

function wordPrompt(targetLanguage) {
  const name = languageByCode(targetLanguage).englishName;
  return [
    'You are a bilingual dictionary. The user message is one JSON string containing a single word.',
    'Reply with only a JSON object and no markdown:',
    '{"concise":"","senses":[{"pos":"n","en":[""],"zh":[""]}]}',
    `concise and every zh string are in ${name}. en strings are short English glosses.`,
    'pos is one of n, v, adj, adv. List each common part of speech once.',
    `If the word is already in ${name}, set concise to the word and senses to an empty array.`,
  ].join(' ');
}

function chatBody({ model, provider, url, messages }) {
  const body = { model, messages };
  if (provider === 'kimi') {
    body.reasoning_effort = 'low';
  } else if (provider === 'minimax') {
    body.temperature = TEMPERATURE;
    body.reasoning_effort = 'low';
  } else {
    body.temperature = TEMPERATURE;
    if (url.hostname === DEEPSEEK_HOST) body.thinking = { type: 'disabled' };
  }
  return body;
}

function completionsUrl(baseUrl) {
  let url;
  try {
    url = new URL(baseUrl);
  } catch (error) {
    throw new EngineError('invalid-base-url', '根地址不是有效的网址，请检查后重新填写。', { cause: error });
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new EngineError('invalid-base-url', '根地址不是有效的网址，请检查后重新填写。');
  }
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path.endsWith(COMPLETIONS_PATH) ? path : path + COMPLETIONS_PATH;
  return url;
}

const BALANCE_MESSAGE = '账户余额或套餐额度不足，请到服务商账户里充值或确认订阅额度。';
const PLAN_MODEL_MESSAGE = '当前套餐用不了这个模型，请到服务商账户里确认套餐包含的模型。';
const QUOTA_MESSAGE = '套餐额度已用完，请等额度恢复或到服务商账户里补充额度。';

function presetProvider(provider) {
  return provider === 'deepseek' || provider === 'minimax' || provider === 'kimi';
}

function errorCode(data) {
  const raw = data?.base_resp?.status_code ?? data?.error?.code;
  const code = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(code) ? code : null;
}

async function errorData(response) {
  try {
    return JSON.parse(await response.text());
  } catch {
    return null;
  }
}

function paymentError(status, code) {
  if (code === 2061 || code === 2068 || code === 2069 || code === 2022) return PLAN_MODEL_MESSAGE;
  if (status === 402 || code === 1008 || code === 2053) return BALANCE_MESSAGE;
  if (code === 2056 || code === 2067) return QUOTA_MESSAGE;
  return '';
}

function badResponseMessage(provider) {
  return presetProvider(provider) ? '服务商的回复格式不对。' : '服务商的回复格式不对，请检查根地址和模型名。';
}

async function readTranslations(response, count, provider) {
  let translations;
  try {
    const data = await response.json();
    translations = JSON.parse(data.choices[0].message.content);
  } catch (error) {
    if (isTimeout(error)) throw new EngineError('timeout', TIMEOUT_MESSAGE, { cause: error });
    throw new EngineError('bad-response', badResponseMessage(provider), { cause: error });
  }
  const valid = Array.isArray(translations) && translations.every((translation) => typeof translation === 'string');
  if (!valid) throw new EngineError('bad-response', badResponseMessage(provider));
  if (translations.length !== count) throw countMismatchError();
  return translations;
}

async function postChat({ baseUrl, apiKey, model, provider, fetch, messages }) {
  if (!apiKey.trim()) {
    throw new EngineError('missing-key', '还没有填写密钥，请先在设置里填写密钥。');
  }
  const url = completionsUrl(baseUrl);
  let response;
  try {
    response = await fetch(url.href, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(chatBody({ model, provider, url, messages })),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (isTimeout(error)) throw new EngineError('timeout', TIMEOUT_MESSAGE, { cause: error });
    const network = presetProvider(provider) ? '连不上服务商，请检查网络。' : '连不上服务商，请检查网络和根地址。';
    throw new EngineError('network', network, { cause: error });
  }
  if (response.status === 401 || response.status === 403) {
    throw new EngineError('invalid-key', '密钥无效，请检查后重新填写。');
  }
  if (response.status === 429) {
    throw new EngineError('rate-limited', '请求太频繁，服务商暂时限流，请稍后再试。');
  }
  if (!response.ok) {
    const payment = paymentError(response.status, errorCode(await errorData(response)));
    if (payment) throw new EngineError('payment', payment);
    const http = presetProvider(provider)
      ? `服务商返回错误（HTTP ${response.status}）。`
      : `服务商返回错误（HTTP ${response.status}），请检查根地址和模型名。`;
    throw new EngineError('http', http);
  }
  return response;
}

async function messageContent(response, provider) {
  try {
    const data = await response.json();
    const content = data.choices[0].message.content;
    if (typeof content !== 'string') throw new Error('empty');
    return content;
  } catch (error) {
    if (error instanceof EngineError) throw error;
    if (isTimeout(error)) throw new EngineError('timeout', TIMEOUT_MESSAGE, { cause: error });
    throw new EngineError('bad-response', badResponseMessage(provider), { cause: error });
  }
}

export function createEngine({ baseUrl, apiKey, model, provider, fetch }) {
  return {
    async translate(texts, targetLanguage) {
      const response = await postChat({
        baseUrl,
        apiKey,
        model,
        provider,
        fetch,
        messages: [
          { role: 'system', content: systemPrompt(targetLanguage) },
          { role: 'user', content: JSON.stringify(texts) },
        ],
      });
      return readTranslations(response, texts.length, provider);
    },

    async translateWord(text, targetLanguage) {
      const response = await postChat({
        baseUrl,
        apiKey,
        model,
        provider,
        fetch,
        messages: [
          { role: 'system', content: wordPrompt(targetLanguage) },
          { role: 'user', content: JSON.stringify(text) },
        ],
      });
      const entry = parseWordTranslation(await messageContent(response, provider));
      if (!entry) throw new EngineError('bad-response', badResponseMessage(provider));
      return entry;
    },
  };
}
