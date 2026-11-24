import { createPageSession } from '../core/page-session.js';
import { DEFAULT_SETTINGS } from '../core/settings.js';
import { createEngineProxy } from './engine-proxy.js';

const TRANSLATION_TAG = 'duizhao-translation';
const ORIGINAL_TAG = 'duizhao-original';
const NOTICE_TAG = 'duizhao-notice';
const SELECTION_UI = 'duizhao-selection-dot, duizhao-selection-overlay, duizhao-selection-notice';
// 播放器字幕和双语字幕不是网页翻译的文本块。开关上的字也不是。
const PLAYER_CAPTION = '.ytp-caption-window-container, duizhao-bilingual-subtitle, duizhao-video-subtitles';
const NOTICE_MS = 4000;

// 这些元素里的文字不归入任何文本块。图片替代文字和占位符是属性，不是文字节点，本来就读不到。
// 藏起来的原文属于已经有译文的块，再切块时不算新内容。
const IGNORED_TEXT = `script, style, noscript, template, button, textarea, select, svg, math, ${TRANSLATION_TAG}, ${ORIGINAL_TAG}, ${NOTICE_TAG}, ${SELECTION_UI}, ${PLAYER_CAPTION}`;
// 行内的 code 留在句子里一起译（只插入译文，原文不会被改）；成块的代码和表单整块跳过
const SKIPPED_BLOCK = 'pre, code, form';
// 在这些元素里面的 header / footer 只是文章自己的页眉页脚，算正文
const SECTIONING = 'article, aside, main, nav, section, [role="main"]';
const OBSERVED = { childList: true, subtree: true };

// 内容脚本的 CSS 进不了 shadow root，走进开放的组件时把同一份样式挂进去
const componentStyles = new CSSStyleSheet();
componentStyles.replaceSync(await (await fetch(chrome.runtime.getURL('src/content/page.css'))).text());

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
// 块 id → 包住这块原文的隐藏外壳
const hiddenWrappers = new Map();
let nextBlockId = 0;
// 第一次翻译之前不观察后来的块，没用过翻译的页面不付出这份开销
let observer = null;
let laterLanguage = null;

// 块不跨出组件：走到 shadow root 里最外层的元素就停
function blockContainer(element) {
  let current = element;
  while (current !== document.body && current.parentElement) {
    const { display } = getComputedStyle(current);
    if (!display.startsWith('inline') && display !== 'contents') return current;
    current = current.parentElement;
  }
  return current;
}

// closest() 停在 shadow root 边界；范围规则要连同组件宿主在页面上的位置一起看
function closestAcross(element, selector) {
  for (let current = element; current; current = current.getRootNode().host) {
    const match = current.closest(selector);
    if (match) return match;
  }
  return null;
}

function isPageLevel(landmark) {
  return landmark.hasAttribute('role') || !closestAcross(landmark.parentElement ?? landmark.getRootNode().host, SECTIONING);
}

function regionOf(container) {
  if (closestAcross(container, SKIPPED_BLOCK)) return 'skip';
  if (closestAcross(container, 'nav, [role="navigation"]')) return 'nav';
  if (closestAcross(container, 'aside, [role="complementary"]')) return 'sidebar';
  const header = closestAcross(container, 'header, [role="banner"]');
  if (header && isPageLevel(header)) return 'header';
  const footer = closestAcross(container, 'footer, [role="contentinfo"]');
  if (footer && isPageLevel(footer)) return 'footer';
  return 'body';
}

function idOf(container) {
  if (!blockIds.has(container)) blockIds.set(container, `block-${nextBlockId++}`);
  return blockIds.get(container);
}

// 文本块 = 最近的非行内祖先下面的全部文字；链接等行内元素里的文字留在块内。
// root 必须是一个文本块的容器（或 body），否则会漏掉这个块在 root 外面的文字。
function collectBlocks(root = document.body) {
  const textByContainer = new Map();
  gatherText(root, textByContainer);

  const blocks = [];
  for (const [container, textNodes] of textByContainer) {
    if (!container.checkVisibility()) continue;
    const id = idOf(container);
    blocksById.set(id, { container, textNodes });
    const text = textNodes.map((node) => node.data).join('').replace(/\s+/g, ' ').trim();
    blocks.push({ id, text, region: regionOf(container) });
  }
  return blocks;
}

// 开放的组件（element.shadowRoot）走进去；封闭的拿不到 shadowRoot，自然放过。
// 直接挂在 shadow root 下、没有父元素的文字没有地方插译文，不算文本块。
function gatherText(root, textByContainer) {
  if (root.shadowRoot) enterComponent(root.shadowRoot, textByContainer);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.shadowRoot) enterComponent(node.shadowRoot, textByContainer);
      continue;
    }
    const parent = node.parentElement;
    if (!parent || parent.isContentEditable || closestAcross(parent, IGNORED_TEXT)) continue;
    const container = blockContainer(parent);
    if (!textByContainer.has(container)) textByContainer.set(container, []);
    textByContainer.get(container).push(node);
  }
}

// 切块只在翻译动作里发生，那时观察已经开始；组件里后来出现的块也要看得到
function enterComponent(shadowRoot, textByContainer) {
  if (!shadowRoot.adoptedStyleSheets.includes(componentStyles)) {
    shadowRoot.adoptedStyleSheets = [...shadowRoot.adoptedStyleSheets, componentStyles];
  }
  observer?.observe(shadowRoot, OBSERVED);
  gatherText(shadowRoot, textByContainer);
}

// 块里装着这个文字节点的那个直接子节点
function childOfContainer(container, node) {
  let child = node;
  while (child.parentNode && child.parentNode !== container) child = child.parentNode;
  return child;
}

// 插在块内最后一段文字所在的那个直接子节点后面：仍在块里（不打乱列表和表格结构），又在嵌套的子块之前。
function insertTranslation(blockId, text, targetLanguage) {
  const { container, textNodes } = blocksById.get(blockId);
  const anchor = childOfContainer(container, textNodes.findLast((node) => node.data.trim()));
  const node = document.createElement(TRANSLATION_TAG);
  node.lang = targetLanguage;
  node.textContent = text;
  anchor.after(node);
  insertedNodes.set(blockId, node);
}

// 文字节点本身没法用样式藏起来，所以把这块原文所在的直接子节点原样移进一个隐藏的外壳；
// 显示时把同一批节点移回原处，链接和它们身上的事件都还在。嵌套的子块和译文不在外壳里。
function hideOriginal(blockId) {
  const { container, textNodes } = blocksById.get(blockId);
  const segments = new Set(textNodes.map((node) => childOfContainer(container, node)));
  const wrappers = [...segments].map((segment) => {
    const wrapper = document.createElement(ORIGINAL_TAG);
    segment.before(wrapper);
    wrapper.append(segment);
    return wrapper;
  });
  hiddenWrappers.set(blockId, wrappers);
}

function showOriginal(blockId) {
  for (const wrapper of hiddenWrappers.get(blockId)) wrapper.replaceWith(...wrapper.childNodes);
  hiddenWrappers.delete(blockId);
}

function showOnlyTranslationsOf(blockIdsToHide) {
  for (const blockId of [...hiddenWrappers.keys()]) {
    if (!blockIdsToHide.includes(blockId)) showOriginal(blockId);
  }
  for (const blockId of blockIdsToHide) {
    if (!hiddenWrappers.has(blockId)) hideOriginal(blockId);
  }
}

function showNotice(message) {
  document.querySelector(NOTICE_TAG)?.remove();
  const notice = document.createElement(NOTICE_TAG);
  notice.setAttribute('role', 'status');
  notice.textContent = message;
  document.documentElement.append(notice);
  setTimeout(() => notice.remove(), NOTICE_MS);
}

// 插入译文、搬动原文前先把页面自己积压的变化交出去；做完再丢掉这次自己造成的变化，它们不是新内容
function apply({ insert, remove, notice }, targetLanguage) {
  if (observer) onNodesAdded(observer.takeRecords());
  for (const blockId of remove) {
    insertedNodes.get(blockId).remove();
    insertedNodes.delete(blockId);
  }
  for (const { blockId, text } of insert) insertTranslation(blockId, text, targetLanguage);
  showOnlyTranslationsOf(session.hiddenOriginals());
  observer?.takeRecords();
  if (notice) showNotice(notice);
}

// 后来加进页面的节点：从它所在的文本块往下切块交给会话，会话只在「开着」时才译。
function onNodesAdded(records) {
  const blocks = new Map();
  for (const { addedNodes } of records) {
    for (const node of addedNodes) {
      const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
      if (!element?.isConnected || element.closest(`${TRANSLATION_TAG}, ${ORIGINAL_TAG}, ${NOTICE_TAG}, ${SELECTION_UI}, ${PLAYER_CAPTION}`)) continue;
      for (const block of collectBlocks(blockContainer(element))) blocks.set(block.id, block);
    }
  }
  if (blocks.size > 0) session.blocksAdded([...blocks.values()]).then((result) => apply(result, laterLanguage));
}

function watchLaterBlocks(targetLanguage) {
  laterLanguage = targetLanguage;
  if (observer) return;
  observer = new MutationObserver(onNodesAdded);
  observer.observe(document.body, OBSERVED);
}

const ACTIONS = {
  'alt-a': (targetLanguage, endpoint) => session.pressAltA(collectBlocks(), targetLanguage, endpoint),
  'alt-w': (targetLanguage, endpoint) => session.pressAltW(collectBlocks(), targetLanguage, endpoint),
  translate: (targetLanguage, endpoint) => session.translateBody(collectBlocks(), targetLanguage, endpoint),
  restore: async () => session.restore(),
  'display-mode': async () => ({ insert: [], remove: [], notice: null }),
};
const TRANSLATING = new Set(['alt-a', 'alt-w', 'translate']);

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'page-action' || sender.id !== chrome.runtime.id) return false;
  const { action, targetLanguage, displayMode, endpoint } = message;
  session.setDisplayMode(displayMode);
  if (TRANSLATING.has(action)) watchLaterBlocks(targetLanguage);
  pausedHostsLoaded
    .then(() => ACTIONS[action](targetLanguage, endpoint))
    .then((result) => apply(result, targetLanguage));
  return false;
});

// 离开页面时恢复：页面若进了往返缓存再回来，不会带着「开着」，晚到的结果也不再插入
addEventListener('pagehide', () => apply(session.restore()));
