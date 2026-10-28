import { EngineError } from '../core/engine.js';

// 密钥只留在后台：内容脚本把翻译交给后台去请求（ADR 0001）。
export function createEngineProxy() {
  return {
    async translate(texts, targetLanguage) {
      const reply = await chrome.runtime.sendMessage({ type: 'translate', texts, targetLanguage });
      if (!reply.ok) throw new EngineError(reply.kind, reply.message);
      return reply.translations;
    },
  };
}
