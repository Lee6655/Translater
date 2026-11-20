import { isPausedAt, siteHost } from '../src/core/pause.js';
import { sendPageAction } from '../src/page-actions.js';
import { loadSettings, saveSettings } from '../src/storage.js';
import { pauseButtonView } from './pause-button.js';

async function sendToActiveTab(action) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await sendPageAction(tab.id, action);
  } catch (error) {
    document.getElementById('status').value = '这个页面不能翻译，或是在安装扩展之前打开的，请刷新后再试。';
    throw error;
  }
}

for (const button of document.querySelectorAll('button[data-action]')) {
  button.addEventListener('click', async () => {
    await sendToActiveTab(button.dataset.action);
    window.close();
  });
}

async function setUpPause() {
  const button = document.getElementById('pause');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const render = (pausedHosts) => {
    const { text, disabled } = pauseButtonView(tab?.url, pausedHosts);
    button.textContent = text;
    button.disabled = disabled;
  };
  const { pausedHosts: initialPausedHosts } = await loadSettings();
  render(initialPausedHosts);
  // 只有普通网页能翻译，也只有它们能暂停；扩展对别的页面读不到地址，按钮已置灰并写明原因。
  if (button.disabled) return;
  const host = siteHost(tab.url);

  button.addEventListener('click', async () => {
    const { pausedHosts } = await loadSettings();
    const paused = isPausedAt(tab.url, pausedHosts);
    const nextPausedHosts = paused ? pausedHosts.filter((item) => item !== host) : [...pausedHosts, host];
    await saveSettings({ pausedHosts: nextPausedHosts });
    render(nextPausedHosts);
    document.getElementById('status').value = paused
      ? `已取消暂停，${host} 上可以照常翻译。`
      : `已暂停，${host} 上的网页翻译、输入框翻译和划线翻译都不再发请求。`;
  });
}

setUpPause().catch((error) => {
  const button = document.getElementById('pause');
  button.textContent = '暂停功能加载失败';
  button.disabled = true;
  throw error;
});

document.getElementById('notebook').addEventListener('click', async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL('notebook/notebook.html') });
  window.close();
});

document.getElementById('settings').addEventListener('click', async () => {
  await chrome.runtime.openOptionsPage();
  window.close();
});

const { displayMode } = await loadSettings();
for (const radio of document.querySelectorAll('input[name="displayMode"]')) {
  radio.checked = radio.value === displayMode;
  radio.addEventListener('change', async () => {
    await saveSettings({ displayMode: radio.value });
    await sendToActiveTab('display-mode');
  });
}
