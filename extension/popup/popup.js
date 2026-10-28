import { isPausedAt, siteHost } from '../src/core/pause.js';
import { sendPageAction } from '../src/page-actions.js';
import { loadSettings, saveSettings } from '../src/storage.js';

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
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // 只有普通网页能翻译，也只有它们能暂停；扩展对别的页面读不到地址。
  if (!/^https?:/.test(tab?.url ?? '')) return;
  const button = document.getElementById('pause');
  const host = siteHost(tab.url);
  const render = (paused) => {
    button.textContent = paused ? `取消暂停 ${host}` : `暂停 ${host}`;
    button.hidden = false;
  };
  render(isPausedAt(tab.url, (await loadSettings()).pausedHosts));

  button.addEventListener('click', async () => {
    const { pausedHosts } = await loadSettings();
    const paused = isPausedAt(tab.url, pausedHosts);
    await saveSettings({ pausedHosts: paused ? pausedHosts.filter((item) => item !== host) : [...pausedHosts, host] });
    render(!paused);
    document.getElementById('status').value = paused
      ? `已取消暂停，${host} 上可以照常翻译。`
      : `已暂停，${host} 上的网页翻译和输入框翻译都不再发请求。`;
  });
}

setUpPause();

const { displayMode } = await loadSettings();
for (const radio of document.querySelectorAll('input[name="displayMode"]')) {
  radio.checked = radio.value === displayMode;
  radio.addEventListener('change', async () => {
    await saveSettings({ displayMode: radio.value });
    await sendToActiveTab('display-mode');
  });
}
