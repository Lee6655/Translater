import { EngineError } from '../core/engine.js';

// 密钥只在后台：内容脚本把翻译交给后台，再把失败还原成和引擎同形的 EngineError。
export function createEngineProxy() {
  return {
    async translate(texts, targetLanguage) {
      const reply = await chrome.runtime.sendMessage({ type: 'translate', texts, targetLanguage });
      if (!reply.ok) throw new EngineError(reply.kind, reply.message);
      return reply.translations;
    },

    async translateWord(text, targetLanguage) {
      const reply = await chrome.runtime.sendMessage({ type: 'translate-word', text, targetLanguage });
      if (!reply.ok) throw new EngineError(reply.kind, reply.message);
      return reply.entry;
    },
  };
}
