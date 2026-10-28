import { loadSettings } from './storage.js';

// 快捷键、右键菜单和工具栏菜单都经这里把动作交给页面里的内容脚本；内容脚本不读存储，目标语言由这里带过去。
export async function sendPageAction(tabId, action) {
  const { webTargetLanguage } = await loadSettings();
  await chrome.tabs.sendMessage(tabId, { type: 'page-action', action, targetLanguage: webTargetLanguage });
}
