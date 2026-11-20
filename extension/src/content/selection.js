import { languageByCode } from '../core/languages.js';
import { ADD_LABEL, COPY_LABEL, COPY_SOURCE_LABEL, COPIED_LABEL, SAVED_LABEL, VIEWPORT_MARGIN, clampCardDrag, copyBlock, nodeInsideOverlay, notePhonetic, overlayPointerIntent, selectionCardParts, selectionStar, selectionToolRow, textForCopy } from '../core/selection-card.js';
import { parsePhoneticDictionary, phoneticAtOverlayOpen } from '../core/phonetic.js';
import { commitPassage, createNotebookStore, isSingleWord } from '../core/selection-notebook.js';
import { SPEAK_SOURCE_LABEL, SPEAK_TRANSLATION_LABEL, STOP_LABEL, nextSpeech, speakBlock, speechLangFor, stopSpeaking, voicesReady } from '../core/selection-speech.js';
import { createSelectionSession } from '../core/selection-session.js';
import { DEFAULT_SETTINGS } from '../core/settings.js';
import { WORD_CARDS, wordCardId, wordCardView, wordTranslationText } from '../core/word-card.js';
import { createEngineProxy } from './engine-proxy.js';

const SETTINGS_DEFAULTS = {
  selectionTranslate: DEFAULT_SETTINGS.selectionTranslate,
  webTargetLanguage: DEFAULT_SETTINGS.webTargetLanguage,
  pausedHosts: DEFAULT_SETTINGS.pausedHosts,
  wordCard: DEFAULT_SETTINGS.wordCard,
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
let copyAckButton = null;
// 正在拖的那张浮层。内容状态一变，paint() 会拆掉它并结束这次拖动。
let drag = null;
// 这次按下是在拖浮层。松手即使落在卡片外，也不当改划或点外面关闭。
let dragGesture = false;
// 这次按下发生在浮层里。松手前的选区变化不算改划，也不关掉浮层。
let overlayPointer = false;
// 朗读不跟浮层节点走。重画时不掐断；关掉浮层才停。
let speechToken = 0;
let speechBlock = null;
let speakButtons = [];
let overlayTranslation = '';
const notebook = createNotebookStore(chrome.storage.local);
let overlayMark = { phonetic: null, saved: false };
let overlayActivePos = null;
// 这张浮层用的单词版式。点色点会改它；设置页改的是下一次，不改这一张。
let overlayCard = null;
let overlayPhoneticError = null;
let phoneticTask = Promise.resolve(null);
let dictionaryTask = null;
const STAR_PATH = 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z';

function createSession() {
  return createSelectionSession({ engine, pageUrl: location.href, settings });
}

async function refreshSettings() {
  const stored = await chrome.storage.local.get(SETTINGS_DEFAULTS);
  // 浮层还开着时只改记住的设置。换成新会话会把这张卡片从会话里拆掉，点外面和 Esc 都关不掉。
  if (session.snapshot().overlay) {
    settings.selectionTranslate = stored.selectionTranslate;
    settings.webTargetLanguage = stored.webTargetLanguage;
    settings.pausedHosts = stored.pausedHosts;
    settings.wordCard = wordCardId(stored.wordCard);
    return;
  }
  settings = stored;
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

function fillSource(sourceEl, source, phonetic) {
  sourceEl.replaceChildren();
  const text = document.createElement('span');
  text.className = 'source-text';
  text.textContent = source ?? '';
  sourceEl.append(text);
  if (!phonetic) return;
  const span = document.createElement('span');
  span.className = 'phonetic';
  span.textContent = phonetic;
  sourceEl.append(span);
}

function posMarkElement(mark, { button = false, pressed = false, pos = '' } = {}) {
  const el = document.createElement(button ? 'button' : 'span');
  if (button) el.type = 'button';
  el.className = 'pos-abbr';
  el.textContent = mark;
  if (!button) return el;
  el.dataset.pos = pos;
  el.setAttribute('aria-pressed', pressed ? 'true' : 'false');
  el.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    overlayActivePos = pos;
    paint(session.snapshot());
  });
  return el;
}

function appendPosChoices(parent, view) {
  for (const choice of view.choices) {
    parent.append(posMarkElement(choice.mark, {
      button: view.wide,
      pressed: choice.pos === view.activePos,
      pos: choice.pos,
    }));
  }
}

function appendGlossSections(parent, view) {
  if (view.showHero) {
    const hero = document.createElement('div');
    hero.className = 'translation';
    hero.textContent = view.concise;
    parent.append(hero);
  }
  if (view.sections.length === 0) return;
  const list = document.createElement('div');
  list.className = view.showHero ? 'lex' : 'glosses';
  if (view.showHero) {
    const kicker = document.createElement('p');
    kicker.className = 'lex-kicker';
    kicker.textContent = '词典';
    list.append(kicker);
  }
  for (const section of view.sections) {
    const row = document.createElement('p');
    row.className = view.showHero ? 'lex-row' : 'sense';
    if (section.mark) row.append(posMarkElement(section.mark));
    const gloss = document.createElement('span');
    gloss.className = 'translation';
    gloss.textContent = section.zh;
    row.append(gloss);
    list.append(row);
  }
  parent.append(list);
}

function buildColumns(view, source, phonetic, kind) {
  const split = document.createElement('div');
  split.className = 'split';
  const head = document.createElement('div');
  head.className = 'head';
  const word = document.createElement('p');
  word.className = 'headword';
  word.textContent = source ?? '';
  const meta = document.createElement('p');
  meta.className = 'meta';
  if (phonetic) {
    const mark = document.createElement('span');
    mark.className = 'phonetic';
    mark.textContent = phonetic;
    meta.append(mark);
  }
  appendPosChoices(meta, view);
  head.append(word, meta);
  if (view.showCaption) {
    const caption = document.createElement('p');
    caption.className = 'model';
    caption.textContent = `简洁：${view.concise}`;
    head.append(caption);
  }
  head.append(toolRow('source', selectionToolRow('source', kind)));
  const pairs = document.createElement('div');
  pairs.className = 'pairs';
  const section = view.sections[0];
  const labels = document.createElement('div');
  labels.className = 'pair pair-head';
  const enLabel = document.createElement('span');
  enLabel.textContent = '英文释义';
  const zhLabel = document.createElement('span');
  zhLabel.className = 'sense-mark';
  zhLabel.textContent = section?.mark ?? '';
  labels.append(enLabel, zhLabel);
  pairs.append(labels);
  for (const pair of section?.pairs ?? []) {
    const row = document.createElement('div');
    row.className = 'pair';
    const en = document.createElement('span');
    en.className = 'en';
    en.textContent = pair.en;
    const zh = document.createElement('span');
    zh.className = 'translation';
    zh.textContent = pair.zh;
    row.append(en, zh);
    pairs.append(row);
  }
  pairs.append(toolRow('translation', selectionToolRow('translation', kind)));
  split.append(head, pairs);
  return split;
}

function readDictionary() {
  dictionaryTask ??= fetch(chrome.runtime.getURL('src/core/phonetic-data.txt')).then(async (response) => {
    if (!response.ok) throw new Error('音标词典没有载入。');
    return parsePhoneticDictionary(await response.text());
  }).catch((error) => {
    dictionaryTask = null;
    throw error;
  });
  return dictionaryTask;
}

function phoneticForSource(source) {
  return phoneticAtOverlayOpen(source, readDictionary);
}

function starIcon(filled) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', STAR_PATH);
  if (filled) {
    path.setAttribute('fill', 'currentColor');
  } else {
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.6');
    path.setAttribute('stroke-linejoin', 'round');
  }
  svg.append(path);
  return svg;
}

function lineIcon(kind) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('aria-hidden', 'true');
  const add = (name, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    svg.append(el);
  };
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.6',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  };
  if (kind === 'stop') {
    add('rect', { x: '7', y: '7', width: '10', height: '10', rx: '1.5', ...stroke });
  } else if (kind === 'copy') {
    add('rect', { x: '8', y: '8', width: '11', height: '11', rx: '1.8', ...stroke });
    add('path', { d: 'M7 15.4V6.6A1.6 1.6 0 0 1 8.6 5H16', ...stroke });
  } else {
    add('path', { d: 'M4 10h3.4L11.2 6.1v11.8L7.4 14H4v-4z', ...stroke });
    add('path', { d: 'M14.3 9.2a3.5 3.5 0 0 1 0 5.6', ...stroke });
    add('path', { d: 'M16.8 7.1a6.2 6.2 0 0 1 0 9.8', ...stroke });
  }
  return svg;
}

function iconButton(name, block, label, locked) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = name;
  button.dataset.block = block;
  button.dataset.label = label;
  button.setAttribute('aria-label', label);
  button.title = label;
  button.append(lineIcon(name));
  if (locked) {
    button.classList.add('is-locked');
    button.setAttribute('aria-disabled', 'true');
    button.tabIndex = -1;
  }
  return button;
}

function toolRow(block, mode) {
  const row = document.createElement('div');
  row.className = `icon-row ${block}-tools`;
  const locked = mode !== 'ready';
  if (mode === 'hidden') row.hidden = true;
  const speakLabel = block === 'translation' ? SPEAK_TRANSLATION_LABEL : SPEAK_SOURCE_LABEL;
  const copyLabel = block === 'translation' ? COPY_LABEL : COPY_SOURCE_LABEL;
  const speak = iconButton('speak', block, speakLabel, locked);
  const copy = iconButton('copy', block, copyLabel, locked);
  const note = document.createElement('p');
  note.className = 'copy-note';
  note.setAttribute('role', 'status');
  note.hidden = true;
  if (!locked) {
    speak.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleBlockSpeech(block);
    });
    copy.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      showCopyResult(copy, note, textForCopy(block, {
        source: overlaySource,
        translation: overlayTranslation,
      }));
    });
  }
  row.append(speak, copy, note);
  if (!row.hidden) speakButtons.push(speak);
  return row;
}

function renderStar(star, mode) {
  star.hidden = mode === 'hidden';
  star.classList.toggle('is-saved', mode === 'saved');
  star.classList.toggle('is-locked', mode === 'locked');
  if (mode === 'add') star.removeAttribute('aria-disabled');
  else star.setAttribute('aria-disabled', 'true');
  const label = mode === 'saved' ? SAVED_LABEL : ADD_LABEL;
  star.setAttribute('aria-label', label);
  star.title = label;
  star.replaceChildren(starIcon(mode === 'saved'));
}

async function addCurrent(translation, star) {
  const source = overlaySource;
  const outcome = await commitPassage({
    notebook,
    source,
    translation,
    phoneticTask,
    stillThere: () => overlaySource === source && star.isConnected,
  });
  if (!outcome.saved || overlaySource !== source || !star.isConnected) return;
  overlayMark = notePhonetic(overlayMark, outcome.result.entry.phonetic, true);
  overlayMark = { ...overlayMark, saved: true };
  renderStar(star, 'saved');
}

async function translateFromDot(event) {
  event.preventDefault();
  event.stopPropagation();
  const source = overlaySource;
  overlayActivePos = null;
  overlayCard = settings.wordCard;
  overlayMark = { phonetic: null, saved: false };
  overlayPhoneticError = null;
  const pending = session.translate();
  phoneticTask = phoneticForSource(source);
  try {
    const phonetic = await phoneticTask;
    if (overlaySource !== source) return;
    overlayMark = notePhonetic(overlayMark, phonetic, true);
  } catch (error) {
    if (overlaySource !== source) return;
    const message = error instanceof Error ? error.message.trim() : '';
    overlayPhoneticError = message ? error : new Error('音标词典没有载入。');
  }
  if (overlaySource !== source) return;
  // 音标已经在手上再画。翻译多半还在进行，单词旁边先有音标。
  paint(session.snapshot());
  let view;
  let translateError;
  try {
    view = await pending;
  } catch (error) {
    translateError = error;
  }
  if (overlaySource !== source) return;
  if (translateError) throw translateError;
  const stillOpen = () => overlaySource === source && session.snapshot().overlay;
  if (!stillOpen()) return;
  let saved = false;
  try {
    if (view.overlay?.kind === 'translation') saved = Boolean(await notebook.find(source));
  } catch (error) {
    if (stillOpen()) paint(view);
    throw error;
  }
  if (!stillOpen()) return;
  overlayMark = { phonetic: overlayMark.phonetic, saved };
  paint(view);
}

function paint(view) {
  // 重画会拆掉旧浮层。拖开的位置只留在当前这张卡片上；
  // 内容状态变化、关掉或重新划选都会走 place()，不记住上次拖到的位置。
  if (!view.overlay) stopSpeech();
  endDrag();
  clearUi({ keepNotice: Boolean(view.notice) });
  if (view.notice) showNotice(view.notice);

  if (view.showDot && anchor) {
    if (isSingleWord(overlaySource)) readDictionary().catch(() => {});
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

function closeLayoutMenu(card) {
  card.querySelector('.layout-menu')?.remove();
  card.querySelector('.layout-dot')?.setAttribute('aria-expanded', 'false');
}

function applyWordCard(id, sourceButton) {
  const next = wordCardId(id);
  if (next === wordCardId(overlayCard ?? settings.wordCard)) {
    closeLayoutMenu(sourceButton.closest('.card'));
    return;
  }
  overlayCard = next;
  settings.wordCard = next;
  paint(session.snapshot());
  return chrome.storage.local.set({ wordCard: next });
}

function toggleLayoutMenu(button) {
  const card = button.closest('.card');
  if (card.querySelector('.layout-menu')) {
    closeLayoutMenu(card);
    return;
  }
  const menu = document.createElement('div');
  menu.className = 'layout-menu';
  for (const item of WORD_CARDS) {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.setAttribute('data-card', item.id);
    choice.setAttribute('aria-pressed', item.id === button.getAttribute('data-card') ? 'true' : 'false');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    choice.append(swatch, item.label);
    choice.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      applyWordCard(item.id, choice);
    });
    menu.append(choice);
  }
  card.append(menu);
  button.setAttribute('aria-expanded', 'true');
}

function layoutDot(cardId) {
  const current = WORD_CARDS.find((item) => item.id === cardId) ?? WORD_CARDS.find((item) => item.id === 'concise');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'layout-dot';
  button.setAttribute('data-card', current.id);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-label', `单词版式：${current.label}`);
  button.title = current.label;
  const swatch = document.createElement('span');
  swatch.className = 'swatch';
  button.append(swatch);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    toggleLayoutMenu(button);
  });
  return button;
}

function overlayElement(overlay, source) {
  const { kind, text } = overlay;
  const host = document.createElement(OVERLAY_TAG);
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-label', '划线翻译');

  const root = host.attachShadow({ mode: 'closed' });
  root.adoptedStyleSheets = [overlayStyles];
  const parts = selectionCardParts({
    kind,
    source,
    phonetic: overlayMark.phonetic,
    translation: text,
    saved: overlayMark.saved,
  });
  root.innerHTML = `
    <div class="card">
      <div class="bar">
        <span class="brand"><span class="logo"></span>对照翻译</span>
        <span class="direction"></span>
        <button class="star" type="button"></button>
        <button class="close" type="button" aria-label="关闭" title="关闭（Esc）"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4 L12 12 M12 4 L4 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg></button>
      </div>
      <p class="source"></p>
      <div class="body" role="status"></div>
    </div>`;
  const wordView = kind === 'translation' && isSingleWord(source)
    ? wordCardView({
      card: overlayCard ?? settings.wordCard,
      entry: overlay.entry ?? { concise: text ?? '', senses: [] },
      activePos: overlayActivePos,
    })
    : null;
  const sourceEl = root.querySelector('.source');
  fillSource(sourceEl, parts.source, parts.phonetic);
  if (wordView && !wordView.wide) appendPosChoices(sourceEl, wordView);
  if (overlayPhoneticError) {
    const note = document.createElement('p');
    note.className = 'phonetic-error';
    note.setAttribute('role', 'status');
    note.textContent = overlayPhoneticError.message;
    sourceEl.after(note);
  }
  root.querySelector('.direction').textContent = `自动检测 → ${languageByCode(settings.webTargetLanguage).label}`;
  const star = root.querySelector('.star');
  if (wordView) star.before(layoutDot(wordView.card));
  const mode = selectionStar({ kind, saved: overlayMark.saved });
  renderStar(star, mode);
  if (mode === 'add') {
    star.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      addCurrent(text ?? '', star);
    });
  }
  root.querySelector('.close').addEventListener('click', () => paint(session.dismiss()));

  const body = root.querySelector('.body');
  if (kind === 'loading') {
    body.setAttribute('aria-busy', 'true');
    body.insertAdjacentHTML(
      'beforeend',
      '<span class="hidden">翻译中…</span><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i>',
    );
  } else if (kind === 'failure') {
    const content = document.createElement('div');
    content.className = 'failure';
    content.textContent = text ?? '';
    body.append(content);
  } else if (wordView) {
    appendGlossSections(body, wordView);
  } else {
    const content = document.createElement('div');
    content.className = 'translation';
    content.append(document.createTextNode(parts.translation ?? ''));
    body.append(content);
  }

  const card = root.querySelector('.card');
  if (wordView?.wide) card.classList.add('is-wide');
  // 只有正文划选放行鼠标默认行为。标题栏、按钮和留白仍按下不改页面选区，避免被当成改划关掉浮层。
  card.addEventListener('mousedown', (event) => {
    overlayPointer = true;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!target?.closest('.layout-dot, .layout-menu')) closeLayoutMenu(card);
    if (overlayPointerIntent(elementPath(event)) === 'select') return;
    event.preventDefault();
  });
  attachDrag(host, root.querySelector('.bar'));
  card.classList.add('with-copy');
  overlayTranslation = wordView ? wordTranslationText(wordView) : (parts.translation ?? '');
  speakButtons = [];
  if (wordView?.wide) {
    const split = buildColumns(wordView, parts.source, parts.phonetic, kind);
    sourceEl.remove();
    body.remove();
    root.querySelector('.bar').after(split);
    if (overlayPhoneticError) split.querySelector('.head').append(root.querySelector('.phonetic-error'));
  } else {
    const sourceAnchor = root.querySelector('.phonetic-error') ?? sourceEl;
    sourceAnchor.after(toolRow('source', selectionToolRow('source', kind)));
    body.after(toolRow('translation', selectionToolRow('translation', kind)));
  }
  applySpeakButtons();
  return host;
}

function applySpeakButtons() {
  for (const button of speakButtons) {
    if (!button.isConnected) continue;
    const stopping = speechBlock !== null && button.dataset.block === speechBlock;
    const label = stopping ? STOP_LABEL : (button.dataset.label || '');
    button.setAttribute('aria-label', label);
    button.title = label;
    button.classList.toggle('is-speaking', stopping);
    button.replaceChildren(lineIcon(stopping ? 'stop' : 'speak'));
  }
}

function stopSpeech() {
  const active = speechBlock !== null;
  speechToken += 1;
  speechBlock = null;
  if (active) stopSpeaking(window.speechSynthesis);
  applySpeakButtons();
}

async function toggleBlockSpeech(block) {
  const next = nextSpeech(speechBlock, block);
  if (next == null) {
    stopSpeech();
    return;
  }
  const my = ++speechToken;
  speechBlock = next;
  applySpeakButtons();
  stopSpeaking(window.speechSynthesis);
  const text = next === 'translation' ? overlayTranslation : overlaySource;
  const lang = speechLangFor(next);
  const voices = next === 'source' ? await voicesReady(window.speechSynthesis) : undefined;
  if (my !== speechToken) return;
  let ended = false;
  const finish = () => {
    if (ended || my !== speechToken) return;
    ended = true;
    speechBlock = null;
    applySpeakButtons();
  };
  const result = speakBlock({
    synth: window.speechSynthesis,
    Utterance: window.SpeechSynthesisUtterance,
    text,
    lang,
    voices,
    onend: finish,
    onerror: finish,
  });
  if (ended || my !== speechToken || !result.ok) {
    if (!ended && my === speechToken) finish();
    return;
  }
  applySpeakButtons();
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

function restoreCopyLabel(button) {
  const label = button.dataset.label || '';
  button.setAttribute('aria-label', label);
  button.title = label;
}

async function showCopyResult(button, note, text) {
  clearTimeout(copyTimer);
  if (copyAckButton && copyAckButton !== button && copyAckButton.isConnected) restoreCopyLabel(copyAckButton);
  note.hidden = true;
  note.textContent = '';
  restoreCopyLabel(button);
  const message = await copyBlock(text, (value) => navigator.clipboard.writeText(value));
  if (!button.isConnected || message == null) return;
  if (message === COPIED_LABEL) {
    button.setAttribute('aria-label', COPIED_LABEL);
    button.title = COPIED_LABEL;
    copyAckButton = button;
    copyTimer = setTimeout(() => {
      if (!button.isConnected) return;
      restoreCopyLabel(button);
      if (copyAckButton === button) copyAckButton = null;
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
  if (!['selectionTranslate', 'webTargetLanguage', 'pausedHosts', 'wordCard'].some((key) => key in changes)) return;
  refreshSettings();
});

refreshSettings();
