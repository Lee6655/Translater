import { LANGUAGES } from '../src/core/languages.js';
import { LATER_CAPABILITIES } from '../src/core/paywall.js';
import { persistableSettings, providerForm, videoSubtitleFontSize, writeProviderForm } from '../src/core/settings.js';
import { WORD_CARDS } from '../src/core/word-card.js';
import { loadSettings, saveSettings } from '../src/storage.js';

const CHECKBOXES = ['selectionTranslate'];

const field = (id) => document.getElementById(id);

function renderProvider(settings) {
  const form = providerForm(settings);
  field('provider').value = settings.provider;
  field('apiKey').value = form.apiKey;
  field('baseUrl').value = form.baseUrl;
  field('model').value = form.model;
  field('endpointFields').hidden = !form.showEndpoint;
  field('keyLink').hidden = form.keyUrl === '';
  if (form.keyUrl) field('keyLink').href = form.keyUrl;
}

function renderStatic() {
  for (const language of LANGUAGES) {
    field('webTargetLanguage').append(new Option(language.label, language.code));
    field('inputTargetLanguage').append(new Option(language.label, language.code));
  }
  for (const card of WORD_CARDS) {
    field('wordCard').append(new Option(card.label, card.id));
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
  let settings = await loadSettings();
  renderPausedHosts(settings.pausedHosts);
  // 工具栏菜单和这里的「移除」都只写存储，列表跟着存储重画
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.pausedHosts) renderPausedHosts(changes.pausedHosts.newValue ?? []);
  });
  renderProvider(settings);
  const commitProvider = async () => {
    settings = writeProviderForm(settings, {
      provider: field('provider').value,
      apiKey: field('apiKey').value,
      baseUrl: field('baseUrl').value,
      model: field('model').value,
    });
    renderProvider(settings);
    await saveSettings(persistableSettings(settings));
  };
  for (const id of ['provider', 'apiKey', 'baseUrl', 'model']) {
    field(id).addEventListener('change', () => commitProvider());
  }
  for (const id of ['webTargetLanguage', 'inputTargetLanguage', 'wordCard']) {
    field(id).value = settings[id];
    field(id).addEventListener('change', async () => {
      await commitProvider();
      await saveSettings({ [id]: field(id).value });
    });
  }
  const fontSize = field('videoSubtitleFontSize');
  fontSize.value = settings.videoSubtitleFontSize;
  fontSize.addEventListener('change', async () => {
    const next = videoSubtitleFontSize(fontSize.value);
    fontSize.value = next;
    await commitProvider();
    await saveSettings({ videoSubtitleFontSize: next });
  });
  for (const id of CHECKBOXES) {
    field(id).checked = settings[id];
    field(id).addEventListener('change', async () => {
      await commitProvider();
      await saveSettings({ [id]: field(id).checked });
    });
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
      await commitProvider();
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
