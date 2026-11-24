import { EngineError, createEngine } from './core/engine.js';
import { parsePhoneticDictionary, phoneticFor } from './core/phonetic.js';
import { testConnection } from './core/session.js';
import { sendPageAction } from './page-actions.js';
import { videoSubtitleFacts } from './core/video-subtitles-session.js';
import { loadSettings } from './storage.js';

const PAGE_MENU = [
  { id: 'translate', title: '翻译' },
  { id: 'restore', title: '恢复' },
];

async function engineWithSettings() {
  const settings = await loadSettings();
  return { settings, engine: createEngine({ ...settings, fetch: globalThis.fetch.bind(globalThis) }) };
}

async function runTestConnection() {
  return testConnection(await engineWithSettings());
}

let dictionaryPromise;

function phoneticDictionary() {
  dictionaryPromise ??= fetch(chrome.runtime.getURL('src/core/phonetic-data.txt')).then(async (response) => {
    if (!response.ok) throw new Error('音标词典没有载入。');
    return parsePhoneticDictionary(await response.text());
  }).catch((error) => {
    dictionaryPromise = null;
    throw error;
  });
  return dictionaryPromise;
}

async function runPhonetic({ text }) {
  return { ok: true, phonetic: phoneticFor(text, await phoneticDictionary()) };
}

async function runTranslate({ texts, targetLanguage }) {
  const { engine } = await engineWithSettings();
  try {
    return { ok: true, translations: await engine.translate(texts, targetLanguage) };
  } catch (error) {
    if (error instanceof EngineError) return { ok: false, kind: error.kind, message: error.message };
    throw error;
  }
}

async function runVideoSubtitleFacts() {
  return { ok: true, ...videoSubtitleFacts(await loadSettings()) };
}

async function runTranslateWord({ text, targetLanguage }) {
  const { engine } = await engineWithSettings();
  try {
    return { ok: true, entry: await engine.translateWord(text, targetLanguage) };
  } catch (error) {
    if (error instanceof EngineError) return { ok: false, kind: error.kind, message: error.message };
    throw error;
  }
}

// 消息类型 → 处理函数，以及扩展内部出错时回给对方的一句话
const MESSAGE_HANDLERS = new Map([
  ['test-connection', [runTestConnection, { ok: false, message: '测试连接时扩展内部出错，详情见后台日志。' }]],
  ['translate', [runTranslate, { ok: false, kind: 'internal', message: '翻译时扩展内部出错，详情见后台日志。' }]],
  ['translate-word', [runTranslateWord, { ok: false, kind: 'internal', message: '翻译时扩展内部出错，详情见后台日志。' }]],
  ['video-subtitle-facts', [runVideoSubtitleFacts, { ok: false }]],
  ['phonetic', [runPhonetic, { ok: false, message: '查音标时扩展内部出错，详情见后台日志。' }]],
]);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = MESSAGE_HANDLERS.get(message?.type);
  if (!handler || sender.id !== chrome.runtime.id) return false;
  const [run, internalFailure] = handler;
  run(message).then(sendResponse, (error) => {
    sendResponse(internalFailure);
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
