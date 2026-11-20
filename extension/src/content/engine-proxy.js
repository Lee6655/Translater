import { EngineError } from '../core/engine.js';

const NO_REPLY_MESSAGE = '扩展后台没有回应，请在扩展管理页重新加载扩展并刷新本页后再试。';

// 后台没有接这种消息时，Chrome 交回的是 undefined，不是拒绝。
async function ask(message) {
  const reply = await chrome.runtime.sendMessage(message);
  if (!reply) throw new EngineError('no-reply', NO_REPLY_MESSAGE);
  if (!reply.ok) throw new EngineError(reply.kind, reply.message);
  return reply;
}

// 密钥只在后台：内容脚本把翻译交给后台，再把失败还原成和引擎同形的 EngineError。
export function createEngineProxy() {
  return {
    async translate(texts, targetLanguage) {
      return (await ask({ type: 'translate', texts, targetLanguage })).translations;
    },

    async translateWord(text, targetLanguage) {
      return (await ask({ type: 'translate-word', text, targetLanguage })).entry;
    },
  };
}
