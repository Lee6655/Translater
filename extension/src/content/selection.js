import { languageByCode } from '../core/languages.js';
import { COPY_LABEL, COPIED_LABEL, VIEWPORT_MARGIN, clampCardDrag, copyTranslation, nodeInsideOverlay, overlayPointerIntent, selectionCardParts } from '../core/selection-card.js';
import { NOT_ENGLISH_TITLE, UNSPOKEN, canSpeak, pickRemoteGoogleOrLocalEnglishVoice, speakButton } from '../core/selection-speech.js';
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
const COPY_ACK_MS = 1500;
const OUR_UI = `${DOT_TAG}, ${OVERLAY_TAG}, ${NOTICE_TAG}`;

const overlayStyles = new CSSStyleSheet();
overlayStyles.replaceSync(await (await fetch(chrome.runtime.getURL('src/content/selection-overlay.css'))).text());

const engine = createEngineProxy();
let settings = { ...SETTINGS_DEFAULTS };
let session = createSession();
let anchor = null;
// 浮层里的原文副本，取自出跟随点时的选区。会话意图仍只有译文。
let overlaySource = '';
let pressing = false;
let noticeTimer = 0;
let copyTimer = 0;
// 正在拖的那张浮层。内容状态一变，paint() 会拆掉它并结束这次拖动。
let drag = null;
// 这次按下是在拖浮层。松手即使落在卡片外，也不当改划或点外面关闭。
let dragGesture = false;
// 这次按下发生在浮层里。松手前的选区变化不算改划，也不关掉浮层。
let overlayPointer = false;
// 朗读不跟浮层节点走。重画时不掐断；关掉浮层才停。
let speechToken = 0;
let speechPhase = 'idle';
let speechNote = '';
let speakUi = null;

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
  const margin = VIEWPORT_MARGIN;
  const width = el.offsetWidth || 14;
  const height = el.offsetHeight || 14;
  const left = Math.min(Math.max(rect.right - width / 2, margin), innerWidth - width - margin);
  let top = rect.bottom + gap;
  if (top + height > innerHeight - margin) top = Math.max(margin, rect.top - height - gap);
  if (top < margin) top = Math.min(rect.bottom + gap, innerHeight - height - margin);
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function endDrag() {
  if (!drag) return;
  const { host, pointerId, move, up } = drag;
  host.removeEventListener('pointermove', move);
  host.removeEventListener('pointerup', up);
  host.removeEventListener('pointercancel', up);
  if (host.isConnected && host.hasPointerCapture(pointerId)) host.releasePointerCapture(pointerId);
  drag = null;
}

function clearUi({ keepNotice = false } = {}) {
  clearTimeout(copyTimer);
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
  // 重画会拆掉旧浮层。拖开的位置只留在当前这张卡片上；
  // 内容状态变化、关掉或重新划选都会走 place()，不记住上次拖到的位置。
  if (!view.overlay) stopSpeech();
  endDrag();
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
    const overlay = overlayElement(view.overlay, overlaySource);
    document.documentElement.append(overlay);
    place(overlay, anchor);
  }
}

function overlayElement({ kind, text }, source) {
  const host = document.createElement(OVERLAY_TAG);
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-label', '划线翻译');

  const root = host.attachShadow({ mode: 'closed' });
  root.adoptedStyleSheets = [overlayStyles];
  const parts = selectionCardParts({ kind, source });
  root.innerHTML = `
    <div class="card">
      <div class="bar">
        <span class="brand"><span class="logo"></span>对照翻译</span>
        <span class="direction"></span>
        <button class="close" type="button" aria-label="关闭" title="关闭（Esc）">×</button>
      </div>
      <p class="source"></p>
      <div class="body" role="status"></div>
    </div>`;
  root.querySelector('.source').textContent = parts.source ?? '';
  root.querySelector('.direction').textContent = `自动检测 → ${languageByCode(settings.webTargetLanguage).label}`;
  root.querySelector('.close').addEventListener('click', () => paint(session.dismiss()));

  const body = root.querySelector('.body');
  if (kind === 'loading') {
    body.setAttribute('aria-busy', 'true');
    body.insertAdjacentHTML(
      'beforeend',
      '<span class="hidden">翻译中…</span><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i>',
    );
  } else {
    const content = document.createElement('div');
    content.className = kind === 'failure' ? 'failure' : 'translation';
    content.textContent = text ?? '';
    body.append(content);
  }

  const card = root.querySelector('.card');
  // 只有正文划选放行鼠标默认行为。标题栏、按钮和留白仍按下不改页面选区，避免被当成改划关掉浮层。
  card.addEventListener('mousedown', (event) => {
    overlayPointer = true;
    if (overlayPointerIntent(elementPath(event)) === 'select') return;
    event.preventDefault();
  });
  attachDrag(host, root.querySelector('.bar'));
  const foot = document.createElement('div');
  foot.className = 'foot';
  card.classList.add('with-copy');
  const control = speakButton({ source, phase: speechPhase });
  const wrap = document.createElement('span');
  wrap.className = 'hit';
  const speak = document.createElement('button');
  speak.className = 'speak';
  speak.type = 'button';
  speak.textContent = control.label;
  speak.setAttribute('aria-label', control.label);
  if (!control.enabled) {
    speak.classList.add('is-muted');
    speak.setAttribute('aria-disabled', 'true');
    speak.tabIndex = -1;
    speak.style.pointerEvents = 'none';
    wrap.title = control.title || NOT_ENGLISH_TITLE;
  } else {
    speak.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleSpeak();
    });
  }
  wrap.append(speak);
  const note = document.createElement('p');
  note.className = 'copy-note';
  note.setAttribute('role', 'status');
  note.hidden = speechNote === '';
  note.textContent = speechNote;
  foot.append(wrap);
  if (parts.showCopy) {
    const button = document.createElement('button');
    button.className = 'copy';
    button.type = 'button';
    button.textContent = COPY_LABEL;
    const copyNote = document.createElement('p');
    copyNote.className = 'copy-note';
    copyNote.setAttribute('role', 'status');
    copyNote.hidden = true;
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      showCopyResult(button, copyNote, text ?? '');
    });
    foot.append(button, copyNote);
  }
  foot.append(note);
  card.append(foot);
  speakUi = { button: speak, note };
  return host;
}

function applySpeakButton() {
  if (!speakUi?.button.isConnected) return;
  const control = speakButton({ source: overlaySource, phase: speechPhase });
  speakUi.button.textContent = control.label;
  speakUi.button.setAttribute('aria-label', control.label);
  speakUi.note.hidden = speechNote === '';
  speakUi.note.textContent = speechNote;
}

function stopSpeech() {
  const active = speechPhase !== 'idle';
  speechToken += 1;
  speechPhase = 'idle';
  speechNote = '';
  if (active) window.speechSynthesis?.cancel();
}

function voicesReady() {
  const synth = window.speechSynthesis;
  if (!synth) return Promise.resolve([]);
  const current = synth.getVoices();
  if (current.length > 0) return Promise.resolve(current);
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener('voiceschanged', finish);
    setTimeout(finish, 1200);
  });
}

async function toggleSpeak() {
  if (!canSpeak(overlaySource)) return;
  if (speechPhase !== 'idle') {
    stopSpeech();
    applySpeakButton();
    return;
  }
  const my = ++speechToken;
  speechPhase = 'pending';
  speechNote = '';
  applySpeakButton();
  const voice = pickRemoteGoogleOrLocalEnglishVoice(await voicesReady());
  if (my !== speechToken) return;
  if (!voice || !window.speechSynthesis) {
    speechPhase = 'idle';
    speechNote = UNSPOKEN;
    applySpeakButton();
    return;
  }
  const utter = new SpeechSynthesisUtterance(overlaySource);
  utter.voice = voice;
  utter.lang = voice.lang || 'en-US';
  const finish = (failed) => {
    if (my !== speechToken) return;
    speechPhase = 'idle';
    if (failed) speechNote = UNSPOKEN;
    applySpeakButton();
  };
  utter.onend = () => finish(false);
  utter.onerror = (event) => {
    const canceled = event.error === 'interrupted' || event.error === 'canceled';
    finish(!canceled);
  };
  speechPhase = 'speaking';
  window.speechSynthesis.speak(utter);
  applySpeakButton();
}

function elementPath(event) {
  const path = [];
  for (const node of event.composedPath()) {
    if (!(node instanceof Element)) continue;
    path.push({ tag: node.localName, classes: [...node.classList] });
  }
  return path;
}

function selectionAnchoredInOverlay() {
  const host = document.querySelector(OVERLAY_TAG);
  const selection = getSelection();
  if (!host || !selection) return false;
  const nodes = [selection.anchorNode, selection.focusNode];
  if (selection.rangeCount > 0) nodes.push(selection.getRangeAt(0).commonAncestorContainer);
  return nodes.some((node) => node && nodeInsideOverlay(node, host));
}

function attachDrag(host, bar) {
  bar.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (overlayPointerIntent(elementPath(event)) !== 'drag') return;

    const box = host.getBoundingClientRect();
    const origin = { left: box.left, top: box.top };
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    const move = (ev) => {
      if (!drag || ev.pointerId !== pointerId) return;
      const next = clampCardDrag({
        origin,
        delta: { x: ev.clientX - startX, y: ev.clientY - startY },
        card: { width: host.offsetWidth, height: host.offsetHeight },
        viewport: { width: innerWidth, height: innerHeight },
      });
      host.style.left = `${next.left}px`;
      host.style.top = `${next.top}px`;
    };
    const up = (ev) => {
      if (!drag || ev.pointerId !== pointerId) return;
      const cancelled = ev.type === 'pointercancel';
      endDrag();
      overlayPointer = false;
      // pointercancel 后面通常没有 mouseup，不能把「松手在卡片外」的标记留到下一次真正的松开。
      if (cancelled) dragGesture = false;
    };

    endDrag();
    drag = { host, pointerId, move, up };
    dragGesture = true;
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    host.setPointerCapture(pointerId);
  });
}

async function showCopyResult(button, note, translation) {
  clearTimeout(copyTimer);
  note.hidden = true;
  note.textContent = '';
  button.textContent = COPY_LABEL;
  const message = await copyTranslation(translation, (value) => navigator.clipboard.writeText(value));
  if (!button.isConnected) return;
  if (message === COPIED_LABEL) {
    button.textContent = COPIED_LABEL;
    copyTimer = setTimeout(() => {
      if (!button.isConnected) return;
      button.textContent = COPY_LABEL;
    }, COPY_ACK_MS);
    return;
  }
  note.textContent = message;
  note.hidden = false;
}

function evaluateRelease() {
  const facts = selectionFacts();
  if (!facts) {
    anchor = null;
    overlaySource = '';
    paint(session.selectionChanged(null));
    return;
  }
  anchor = facts.rect;
  const view = session.release(facts);
  overlaySource = view.showDot ? facts.text.trim() : '';
  paint(view);
}

function rectInView(rect) {
  return rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
}

document.addEventListener(
  'mousedown',
  (event) => {
    // 标题栏拖动会在 pointerdown 里抢走指针，随后的 mousedown 落在宿主上，卡片里的监听收不到。
    if (dragGesture) {
      event.preventDefault();
      return;
    }
    if (isOurUi(event.target)) return;
    pressing = true;
  },
  true,
);

document.addEventListener(
  'mouseup',
  (event) => {
    if (dragGesture) {
      endDrag();
      overlayPointer = false;
      pressing = false;
      // 松开点可能在卡片外。别让这次松开变成改划，也别冒泡成点外面。
      // 标记留到这次事件的微任务之后再清，免得紧跟着的 selectionchange 把浮层关掉。
      event.preventDefault();
      event.stopPropagation();
      queueMicrotask(() => {
        dragGesture = false;
      });
      return;
    }
    if (overlayPointer || isOurUi(event.target)) {
      pressing = false;
      // 同一次松开触发的 selectionchange 仍算浮层内操作；锚点留在浮层里时之后也不会当成改划。
      queueMicrotask(() => {
        overlayPointer = false;
      });
      return;
    }
    pressing = false;
    // 等浏览器把选区定下来再读
    queueMicrotask(evaluateRelease);
  },
  true,
);

document.addEventListener('selectionchange', () => {
  if (pressing || dragGesture || overlayPointer || selectionAnchoredInOverlay()) return;
  const facts = selectionFacts();
  if (!facts) {
    anchor = null;
    overlaySource = '';
    paint(session.selectionChanged(null));
    return;
  }
  // 浮层打开时改划：按关闭旧浮层并按新选区重估
  if (session.snapshot().overlay) {
    anchor = facts.rect;
    const view = session.selectionChanged(facts);
    overlaySource = view.showDot ? facts.text.trim() : '';
    paint(view);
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
