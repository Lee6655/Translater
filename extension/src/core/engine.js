import { languageByCode } from './languages.js';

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

function systemPrompt(targetLanguage) {
  const name = languageByCode(targetLanguage).englishName;
  return [
    `You are a translation engine. The user message is a JSON array of strings.`,
    `Translate each string into ${name}.`,
    `Reply with only a JSON array of strings: the same number of items, in the same order, with no explanations.`,
    `If a string is already in ${name}, return it unchanged.`,
  ].join(' ');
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

async function readTranslations(response, count) {
  let translations;
  try {
    const data = await response.json();
    translations = JSON.parse(data.choices[0].message.content);
  } catch (error) {
    if (isTimeout(error)) throw new EngineError('timeout', TIMEOUT_MESSAGE, { cause: error });
    throw new EngineError('bad-response', '服务商的回复格式不对，请检查根地址和模型名。', { cause: error });
  }
  const valid = Array.isArray(translations) && translations.every((translation) => typeof translation === 'string');
  if (!valid) throw new EngineError('bad-response', '服务商的回复格式不对，请检查根地址和模型名。');
  if (translations.length !== count) throw countMismatchError();
  return translations;
}

export function createEngine({ baseUrl, apiKey, model, fetch }) {
  return {
    async translate(texts, targetLanguage) {
      if (!apiKey.trim()) {
        throw new EngineError('missing-key', '还没有填写密钥，请先在设置里填写密钥。');
      }
      const url = completionsUrl(baseUrl);
      const body = {
        model,
        temperature: TEMPERATURE,
        messages: [
          { role: 'system', content: systemPrompt(targetLanguage) },
          { role: 'user', content: JSON.stringify(texts) },
        ],
      };
      if (url.hostname === DEEPSEEK_HOST) body.thinking = { type: 'disabled' };

      let response;
      try {
        response = await fetch(url.href, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } catch (error) {
        if (isTimeout(error)) throw new EngineError('timeout', TIMEOUT_MESSAGE, { cause: error });
        throw new EngineError('network', '连不上服务商，请检查网络和根地址。', { cause: error });
      }
      if (response.status === 401 || response.status === 403) {
        throw new EngineError('invalid-key', '密钥无效，请检查后重新填写。');
      }
      if (response.status === 429) {
        throw new EngineError('rate-limited', '请求太频繁，服务商暂时限流，请稍后再试。');
      }
      if (!response.ok) {
        throw new EngineError('http', `服务商返回错误（HTTP ${response.status}），请检查根地址和模型名。`);
      }
      return readTranslations(response, texts.length);
    },
  };
}
