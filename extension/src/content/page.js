import { createPageSession } from '../core/page-session.js';
import { DEFAULT_SETTINGS } from '../core/settings.js';
import { createEngineProxy } from './engine-proxy.js';

const TRANSLATION_TAG = 'duizhao-translation';
const NOTICE_TAG = 'duizhao-notice';
const NOTICE_MS = 4000;

// 这些元素里的文字不归入任何文本块。图片替代文字和占位符是属性，不是文字节点，本来就读不到。
const IGNORED_TEXT = `script, style, noscript, template, button, textarea, select, svg, math, ${TRANSLATION_TAG}, ${NOTICE_TAG}`;
// 行内的 code 留在句子里一起译（只插入译文，原文不会被改）；成块的代码和表单整块跳过
const SKIPPED_BLOCK = 'pre, code, form';
// 在这些元素里面的 header / footer 只是文章自己的页眉页脚，算正文
const SECTIONING = 'article, aside, main, nav, section, [role="main"]';

// 只读暂停列表，密钥不进内容脚本（ADR 0001）。
let pausedHosts = DEFAULT_SETTINGS.pausedHosts;
const pausedHostsLoaded = chrome.storage.local.get({ pausedHosts }).then((stored) => {
  pausedHosts = stored.pausedHosts;
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.pausedHosts) pausedHosts = changes.pausedHosts.newValue ?? DEFAULT_SETTINGS.pausedHosts;
});

const session = createPageSession({
  engine: createEngineProxy(),
  pageUrl: location.href,
  readPausedHosts: () => pausedHosts,
});
const blockIds = new WeakMap();
const blocksById = new Map();
const insertedNodes = new Map();
let nextBlockId = 0;

function blockContainer(element) {
  let current = element;
  while (current !== document.body) {
    const { display } = getComputedStyle(current);
    if (!display.startsWith('inline') && display !== 'contents') return current;
    current = current.parentElement;
  }
  return current;
}

function isPageLevel(landmark) {
  return landmark.hasAttribute('role') || !landmark.parentElement.closest(SECTIONING);
}

function regionOf(container) {
  if (container.closest(SKIPPED_BLOCK)) return 'skip';
  if (container.closest('nav, [role="navigation"]')) return 'nav';
  if (container.closest('aside, [role="complementary"]')) return 'sidebar';
  const header = container.closest('header, [role="banner"]');
  if (header && isPageLevel(header)) return 'header';
  const footer = container.closest('footer, [role="contentinfo"]');
  if (footer && isPageLevel(footer)) return 'footer';
  return 'body';
}

function idOf(container) {
  if (!blockIds.has(container)) blockIds.set(container, `block-${nextBlockId++}`);
  return blockIds.get(container);
}

// 文本块 = 最近的非行内祖先下面的全部文字；链接等行内元素里的文字留在块内。
function collectBlocks() {
  const textByContainer = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent.isContentEditable || parent.closest(IGNORED_TEXT)) continue;
    const container = blockContainer(parent);
    if (!textByContainer.has(container)) textByContainer.set(container, []);
    textByContainer.get(container).push(node);
  }

  const blocks = [];
  for (const [container, textNodes] of textByContainer) {
    if (!container.checkVisibility()) continue;
    const id = idOf(container);
    blocksById.set(id, { container, lastText: textNodes.findLast((node) => node.data.trim()) });
    const text = textNodes.map((node) => node.data).join('').replace(/\s+/g, ' ').trim();
    blocks.push({ id, text, region: regionOf(container) });
  }
  return blocks;
}

// 插在块内最后一段文字所在的那个直接子节点后面：仍在块里（不打乱列表和表格结构），又在嵌套的子块之前。
function insertTranslation(blockId, text, targetLanguage) {
  const { container, lastText } = blocksById.get(blockId);
  let anchor = lastText;
  while (anchor.parentNode && anchor.parentNode !== container) anchor = anchor.parentNode;
  const node = document.createElement(TRANSLATION_TAG);
  node.lang = targetLanguage;
  node.textContent = text;
  anchor.after(node);
  insertedNodes.set(blockId, node);
}

function showNotice(message) {
  document.querySelector(NOTICE_TAG)?.remove();
  const notice = document.createElement(NOTICE_TAG);
  notice.setAttribute('role', 'status');
  notice.textContent = message;
  document.documentElement.append(notice);
  setTimeout(() => notice.remove(), NOTICE_MS);
}

function apply({ insert, remove, notice }, targetLanguage) {
  for (const blockId of remove) {
    insertedNodes.get(blockId).remove();
    insertedNodes.delete(blockId);
  }
  for (const { blockId, text } of insert) insertTranslation(blockId, text, targetLanguage);
  if (notice) showNotice(notice);
}

const ACTIONS = {
  'alt-a': (targetLanguage) => session.pressAltA(collectBlocks(), targetLanguage),
  translate: (targetLanguage) => session.translateBody(collectBlocks(), targetLanguage),
  restore: async () => session.restore(),
};

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'page-action' || sender.id !== chrome.runtime.id) return false;
  const { action, targetLanguage } = message;
  pausedHostsLoaded
    .then(() => ACTIONS[action](targetLanguage))
    .then((result) => apply(result, targetLanguage));
  return false;
});
