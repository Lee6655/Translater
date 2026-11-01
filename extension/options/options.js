import { LANGUAGES } from '../src/core/languages.js';
import { LATER_CAPABILITIES } from '../src/core/paywall.js';
import { loadSettings, saveSettings } from '../src/storage.js';

const FIELDS = ['baseUrl', 'apiKey', 'model', 'webTargetLanguage', 'inputTargetLanguage'];
const CHECKBOXES = ['tripleSpace', 'selectionTranslate'];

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

function renderPausedHosts(pausedHosts) {
  field('pausedHosts').replaceChildren(
    ...pausedHosts.map((host) => {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '移除';
      remove.addEventListener('click', async () => {
        const { pausedHosts: current } = await loadSettings();
        await saveSettings({ pausedHosts: current.filter((item) => item !== host) });
      });
      const item = document.createElement('li');
      item.append(host, ' ', remove);
      return item;
    }),
  );
  field('noPausedHosts').hidden = pausedHosts.length > 0;
}

async function main() {
  renderStatic();
  const settings = await loadSettings();
  renderPausedHosts(settings.pausedHosts);
  // 工具栏菜单和这里的「移除」都只写存储，列表跟着存储重画
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.pausedHosts) renderPausedHosts(changes.pausedHosts.newValue ?? []);
  });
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
