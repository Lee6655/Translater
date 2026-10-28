import { sendPageAction } from '../src/page-actions.js';

for (const button of document.querySelectorAll('button[data-action]')) {
  button.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    try {
      await sendPageAction(tab.id, button.dataset.action);
    } catch (error) {
      document.getElementById('status').value = '这个页面不能翻译，或是在安装扩展之前打开的，请刷新后再试。';
      throw error;
    }
    window.close();
  });
}
