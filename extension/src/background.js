import { EngineError, createEngine } from './core/engine.js';
import { testConnection } from './core/session.js';
import { sendPageAction } from './page-actions.js';
import { loadSettings } from './storage.js';

const PAGE_MENU = [
  { id: 'translate', title: '翻译' },
  { id: 'restore', title: '恢复' },
];

async function runTestConnection() {
  const settings = await loadSettings();
  const engine = createEngine({ ...settings, fetch: globalThis.fetch.bind(globalThis) });
  return testConnection({ settings, engine });
}

async function runTranslate({ texts, targetLanguage }) {
  const settings = await loadSettings();
  const engine = createEngine({ ...settings, fetch: globalThis.fetch.bind(globalThis) });
  try {
    return { ok: true, translations: await engine.translate(texts, targetLanguage) };
  } catch (error) {
    if (error instanceof EngineError) return { ok: false, kind: error.kind, message: error.message };
    throw error;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'test-connection' || sender.id !== chrome.runtime.id) return false;
  runTestConnection().then(sendResponse, (error) => {
    sendResponse({ ok: false, message: '测试连接时扩展内部出错，详情见后台日志。' });
    throw error;
  });
  return true;
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'translate' || sender.id !== chrome.runtime.id) return false;
  runTranslate(message).then(sendResponse, (error) => {
    sendResponse({ ok: false, kind: 'internal', message: '翻译时扩展内部出错，详情见后台日志。' });
    throw error;
  });
  return true;
});

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll();
  for (const { id, title } of PAGE_MENU) {
    chrome.contextMenus.create({
      id,
      title,
      contexts: ['page', 'selection', 'link'],
      documentUrlPatterns: ['http://*/*', 'https://*/*'],
    });
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (PAGE_MENU.some(({ id }) => id === info.menuItemId)) sendPageAction(tab.id, info.menuItemId);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'body-translation') sendPageAction(tab.id, 'alt-a');
  if (command === 'full-page-translation') sendPageAction(tab.id, 'alt-w');
  if (command === 'translate-input' && tab?.id !== undefined) {
    chrome.tabs.sendMessage(tab.id, { type: 'translate-input' });
  }
});
