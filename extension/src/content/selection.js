import { createSelectionSession } from '../core/selection-session.js';
import { DEFAULT_SETTINGS } from '../core/settings.js';
import { createEngineProxy } from './engine-proxy.js';

const SETTINGS_DEFAULTS = {
  selectionTranslate: DEFAULT_SETTINGS.selectionTranslate,
  webTargetLanguage: DEFAULT_SETTINGS.webTargetLanguage,
  pausedHosts: DEFAULT_SETTINGS.pausedHosts,
};

const DOT_TAG = 'duizhao-selection-dot';
const OVERLAY_TAG = 'duizhao-selection-overlay';
const NOTICE_TAG = 'duizhao-selection-notice';
const NOTICE_MS = 4000;
const OUR_UI = `${DOT_TAG}, ${OVERLAY_TAG}, ${NOTICE_TAG}`;

const engine = createEngineProxy();
let settings = { ...SETTINGS_DEFAULTS };
let session = createSession();
let anchor = null;
let pressing = false;
let noticeTimer = 0;

function createSession() {
  return createSelectionSession({ engine, pageUrl: location.href, settings });
}

async function refreshSettings() {
  settings = await chrome.storage.local.get(SETTINGS_DEFAULTS);
  session = createSession();
}

function isOurUi(node) {
  return node instanceof Element && node.closest(OUR_UI);
}

function editableHost(node) {
  const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  if (!element) return null;
  if (element.closest('input, textarea')) return element.closest('input, textarea');
  const editable = element.closest('[contenteditable]:not([contenteditable="false"])');
  return editable ?? (element.isContentEditable ? element : null);
}

function selectionFacts() {
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    const { selectionStart, selectionEnd, value } = active;
    if (selectionStart == null || selectionEnd == null || selectionStart === selectionEnd) return null;
    return {
      text: value.slice(selectionStart, selectionEnd),
      inEditable: true,
      discontinuous: false,
      rect: active.getBoundingClientRect(),
    };
  }

  const selection = getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const discontinuous = selection.rangeCount > 1;
  const range = selection.getRangeAt(0);
  const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 || rect.height > 0);
  const rect = rects.at(-1) ?? range.getBoundingClientRect();
  return {
    text: selection.toString(),
    inEditable: Boolean(editableHost(range.commonAncestorContainer)),
    discontinuous,
    rect,
  };
}

function place(el, rect) {
  const gap = 6;
  const width = el.offsetWidth || 14;
  const height = el.offsetHeight || 14;
  const left = Math.min(Math.max(rect.right - width / 2, 8), innerWidth - width - 8);
  let top = rect.bottom + gap;
  if (top + height > innerHeight - 8) top = Math.max(8, rect.top - height - gap);
  if (top < 8) top = Math.min(rect.bottom + gap, innerHeight - height - 8);
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function clearUi({ keepNotice = false } = {}) {
  document.querySelector(DOT_TAG)?.remove();
  document.querySelector(OVERLAY_TAG)?.remove();
  if (!keepNotice) {
    document.querySelector(NOTICE_TAG)?.remove();
    clearTimeout(noticeTimer);
  }
}

function showNotice(message) {
  document.querySelector(NOTICE_TAG)?.remove();
  clearTimeout(noticeTimer);
  const notice = document.createElement(NOTICE_TAG);
  notice.setAttribute('role', 'status');
  notice.textContent = message;
  document.documentElement.append(notice);
  noticeTimer = setTimeout(() => notice.remove(), NOTICE_MS);
}

async function translateFromDot(event) {
  event.preventDefault();
  event.stopPropagation();
  const pending = session.translate();
  // translate 在第一个 await 前同步进入 loading；先画出来再等结果
  paint(session.snapshot());
  paint(await pending);
}

function paint(view) {
  clearUi({ keepNotice: Boolean(view.notice) });
  if (view.notice) showNotice(view.notice);

  if (view.showDot && anchor) {
    const dot = document.createElement(DOT_TAG);
    dot.title = '划线翻译';
    dot.setAttribute('role', 'button');
    dot.tabIndex = 0;
    document.documentElement.append(dot);
    place(dot, anchor);
    dot.addEventListener('mousedown', (event) => event.preventDefault());
    dot.addEventListener('click', translateFromDot);
  }

  if (view.overlay && anchor) {
    const overlay = document.createElement(OVERLAY_TAG);
    overlay.setAttribute('role', 'status');
    if (view.overlay.kind === 'loading') overlay.textContent = '翻译中…';
    else overlay.textContent = view.overlay.text ?? '';
    document.documentElement.append(overlay);
    place(overlay, anchor);
  }
}

function evaluateRelease() {
  const facts = selectionFacts();
  if (!facts) {
    anchor = null;
    paint(session.selectionChanged(null));
    return;
  }
  anchor = facts.rect;
  paint(session.release(facts));
}

function rectInView(rect) {
  return rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
}

document.addEventListener(
  'mousedown',
  (event) => {
    if (isOurUi(event.target)) return;
    pressing = true;
  },
  true,
);

document.addEventListener(
  'mouseup',
  (event) => {
    if (isOurUi(event.target)) {
      pressing = false;
      return;
    }
    pressing = false;
    // 等浏览器把选区定下来再读
    queueMicrotask(evaluateRelease);
  },
  true,
);

document.addEventListener('selectionchange', () => {
  if (pressing) return;
  const facts = selectionFacts();
  if (!facts) {
    anchor = null;
    paint(session.selectionChanged(null));
    return;
  }
  // 浮层打开时改划：按关闭旧浮层并按新选区重估
  if (session.snapshot().overlay) {
    anchor = facts.rect;
    paint(session.selectionChanged(facts));
  }
});

document.addEventListener(
  'keydown',
  (event) => {
    if (event.key !== 'Escape') return;
    // 规格只要求 Esc 关浮层，不要求用 Esc 消跟随点
    if (!session.snapshot().overlay) return;
    event.stopPropagation();
    paint(session.dismiss());
  },
  true,
);

document.addEventListener(
  'mousedown',
  (event) => {
    if (isOurUi(event.target)) return;
    if (!session.snapshot().overlay) return;
    paint(session.dismiss());
  },
  true,
);

window.addEventListener(
  'scroll',
  () => {
    const view = session.snapshot();
    if (view.overlay || !view.showDot) return;
    const facts = selectionFacts();
    if (!facts) {
      anchor = null;
      paint(session.scrolledOut());
      return;
    }
    anchor = facts.rect;
    if (!rectInView(facts.rect)) {
      anchor = null;
      paint(session.scrolledOut());
      return;
    }
    const dot = document.querySelector(DOT_TAG);
    if (dot) place(dot, anchor);
  },
  true,
);

window.addEventListener('pagehide', () => {
  paint(session.pageGone());
  clearUi();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (!['selectionTranslate', 'webTargetLanguage', 'pausedHosts'].some((key) => key in changes)) return;
  refreshSettings();
});

refreshSettings();
