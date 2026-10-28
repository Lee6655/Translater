import { createTripleSpace, translateInput } from '../core/input-session.js';
import { DEFAULT_SETTINGS } from '../core/settings.js';
import { createEngineProxy } from './engine-proxy.js';

// 只读输入框翻译要用的键，密钥不进内容脚本（ADR 0001）。
const INPUT_SETTINGS = {
  inputTargetLanguage: DEFAULT_SETTINGS.inputTargetLanguage,
  tripleSpace: DEFAULT_SETTINGS.tripleSpace,
  pausedHosts: DEFAULT_SETTINGS.pausedHosts,
};
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel']);
const PLAIN_TAGS = new Set(['DIV', 'P', 'BR', 'SPAN']);
const FORMAT_STYLES = ['fontWeight', 'fontStyle', 'textDecorationLine', 'color', 'backgroundColor', 'fontSize', 'fontFamily'];
const HINT_MS = 4000;
const RICH_TEXT_HINT = '这里有加粗、链接等格式，只改文字做不到，已保持原样。';

const engine = createEngineProxy();
const tripleSpace = createTripleSpace();
let settings = { ...INPUT_SETTINGS };

async function refreshSettings() {
  settings = await chrome.storage.local.get(INPUT_SETTINGS);
}

function focusedElement() {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

function editableField(element) {
  if (element instanceof HTMLTextAreaElement) return element.readOnly || element.disabled ? null : element;
  if (element instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(element.type) && !element.readOnly && !element.disabled ? element : null;
  }
  if (!element?.isContentEditable) return null;
  let host = element;
  while (host.parentElement?.isContentEditable) host = host.parentElement;
  return host;
}

function readText(field) {
  return field.isContentEditable ? field.innerText : field.value;
}

function isRichText(field) {
  if (!field.isContentEditable) return false;
  return [...field.querySelectorAll('*')].some(
    (element) => !PLAIN_TAGS.has(element.tagName) || FORMAT_STYLES.some((property) => element.style?.[property]),
  );
}

// 用 insertText 而不是直接赋值：网页框架能收到 input 事件，撤销也还在。
function replaceText(field, text) {
  if (isRichText(field)) return false;
  field.focus();
  if (field.isContentEditable) getSelection().selectAllChildren(field);
  else field.select();
  return document.execCommand('insertText', false, text);
}

function showHint(field, message) {
  const rect = field.getBoundingClientRect();
  const hint = document.createElement('div');
  hint.setAttribute('role', 'status');
  hint.textContent = message;
  Object.assign(hint.style, {
    position: 'fixed',
    left: `${Math.max(rect.left, 0)}px`,
    top: `${Math.min(rect.bottom + 4, innerHeight - 40)}px`,
    zIndex: '2147483647',
    maxWidth: '24rem',
    padding: '4px 8px',
    borderRadius: '4px',
    background: '#333',
    color: '#fff',
    font: '13px/1.4 system-ui, sans-serif',
    pointerEvents: 'none',
  });
  document.documentElement.append(hint);
  setTimeout(() => hint.remove(), HINT_MS);
}

async function translateField(field) {
  if (isRichText(field)) {
    showHint(field, RICH_TEXT_HINT);
    return;
  }
  const result = await translateInput({ readText: () => readText(field), settings, engine, pageUrl: location.href });
  if (result.replacement !== null && !replaceText(field, result.replacement)) {
    showHint(field, RICH_TEXT_HINT);
    return;
  }
  if (result.message) showHint(field, result.message);
}

window.addEventListener(
  'keydown',
  (event) => {
    if (!settings.tripleSpace) return;
    const field = editableField(focusedElement());
    if (!field) return;
    const plain = !event.isComposing && !event.repeat && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
    if (!tripleSpace.press(plain ? event.key : '', event.timeStamp)) return;
    event.preventDefault();
    translateField(field);
  },
  true,
);

window.addEventListener('focusin', refreshSettings, true);

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== 'translate-input') return;
  const field = editableField(focusedElement());
  if (field) translateField(field);
});

refreshSettings();
