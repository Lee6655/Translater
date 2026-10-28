import { createEngine } from './core/engine.js';
import { testConnection } from './core/session.js';
import { loadSettings } from './storage.js';

async function runTestConnection() {
  const settings = await loadSettings();
  const engine = createEngine({ ...settings, fetch: globalThis.fetch.bind(globalThis) });
  return testConnection({ settings, engine });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'test-connection' || sender.id !== chrome.runtime.id) return false;
  runTestConnection().then(sendResponse, (error) => {
    sendResponse({ ok: false, message: '测试连接时扩展内部出错，详情见后台日志。' });
    throw error;
  });
  return true;
});
