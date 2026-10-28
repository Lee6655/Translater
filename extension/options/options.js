import { LANGUAGES } from '../src/core/languages.js';
import { LATER_CAPABILITIES } from '../src/core/paywall.js';
import { loadSettings, saveSettings } from '../src/storage.js';

const FIELDS = ['baseUrl', 'apiKey', 'model', 'webTargetLanguage', 'inputTargetLanguage'];
const CHECKBOXES = ['tripleSpace'];

const field = (id) => document.getElementById(id);

function readForm() {
  return {
    ...Object.fromEntries(FIELDS.map((id) => [id, field(id).value.trim()])),
    ...Object.fromEntries(CHECKBOXES.map((id) => [id, field(id).checked])),
  };
}

function renderStatic() {
  for (const language of LANGUAGES) {
    field('webTargetLanguage').append(new Option(language.label, language.code));
    field('inputTargetLanguage').append(new Option(language.label, language.code));
  }
  for (const capability of LATER_CAPABILITIES) {
    const item = document.createElement('li');
    item.textContent = capability.label;
    field('later').append(item);
  }
}

async function main() {
  renderStatic();
  const settings = await loadSettings();
  for (const id of FIELDS) {
    field(id).value = settings[id];
    field(id).addEventListener('change', () => saveSettings(readForm()));
  }
  for (const id of CHECKBOXES) {
    field(id).checked = settings[id];
    field(id).addEventListener('change', () => saveSettings(readForm()));
  }

  field('toggleKey').addEventListener('click', () => {
    const hidden = field('apiKey').type === 'password';
    field('apiKey').type = hidden ? 'text' : 'password';
    field('toggleKey').textContent = hidden ? '隐藏' : '显示';
  });

  field('testConnection').addEventListener('click', async () => {
    const button = field('testConnection');
    button.disabled = true;
    field('testResult').value = '正在测试…';
    try {
      await saveSettings(readForm());
      const result = await chrome.runtime.sendMessage({ type: 'test-connection' });
      field('testResult').value = result.message;
    } catch (error) {
      field('testResult').value = '测试连接没有完成，详情见控制台。';
      throw error;
    } finally {
      button.disabled = false;
    }
  });
}

main();
