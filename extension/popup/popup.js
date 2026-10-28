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

const { displayMode } = await loadSettings();
for (const radio of document.querySelectorAll('input[name="displayMode"]')) {
  radio.checked = radio.value === displayMode;
  radio.addEventListener('change', async () => {
    await saveSettings({ displayMode: radio.value });
    await sendToActiveTab('display-mode');
  });
}
