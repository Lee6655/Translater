import { loadSettings } from './storage.js';

// 快捷键、右键菜单和工具栏菜单都经这里把动作交给页面里的内容脚本；内容脚本不读密钥，目标语言和显示方式由这里带过去。
// 根地址和模型名不是密钥，带过去只用于这一页「不重复请求」的记忆。
export async function sendPageAction(tabId, action) {
  const { webTargetLanguage, displayMode, baseUrl, model } = await loadSettings();
  await chrome.tabs.sendMessage(tabId, {
    type: 'page-action',
    action,
    targetLanguage: webTargetLanguage,
    displayMode,
    provider: { baseUrl, model },
  });
}
