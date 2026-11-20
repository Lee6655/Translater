import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parsePhoneticDictionary, phoneticFor } from '../extension/src/core/phonetic.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dictionary = parsePhoneticDictionary(readFileSync(join(root, 'extension/src/core/phonetic-data.txt'), 'utf8'));

class Node {
  static ELEMENT_NODE = 1;
  constructor() {
    this.parentNode = null;
    this.childNodes = [];
    this.host = null;
  }

  get parentElement() {
    return this.parentNode instanceof Element ? this.parentNode : null;
  }

  get textContent() {
    return this.childNodes.map((node) => node.textContent ?? '').join('');
  }

  set textContent(value) {
    this.replaceChildren();
    if (value != null && value !== '') this.append(String(value));
  }

  append(...nodes) {
    for (const node of nodes) {
      const child = typeof node === 'string' ? new TextNode(node) : node;
      child.remove();
      child.parentNode = this;
      this.childNodes.push(child);
    }
  }

  replaceChildren(...nodes) {
    for (const child of [...this.childNodes]) child.remove();
    if (nodes.length > 0) this.append(...nodes);
  }

  remove() {
    const parent = this.parentNode;
    if (!parent) return;
    parent.childNodes = parent.childNodes.filter((child) => child !== this);
    this.parentNode = null;
  }
}

class TextNode extends Node {
  constructor(text) {
    super();
    this.nodeType = 3;
    this.nodeValue = String(text);
  }

  get textContent() {
    return this.nodeValue;
  }

  set textContent(value) {
    this.nodeValue = String(value);
  }

  remove() {
    super.remove();
  }
}

class ClassList {
  constructor(element) {
    this.element = element;
    this.names = new Set();
  }

  add(...names) {
    for (const name of names) this.names.add(name);
  }

  remove(...names) {
    for (const name of names) this.names.delete(name);
  }

  contains(name) {
    return this.names.has(name);
  }

  toggle(name, force) {
    const next = force === undefined ? !this.names.has(name) : Boolean(force);
    if (next) this.names.add(name);
    else this.names.delete(name);
    return next;
  }

  [Symbol.iterator]() {
    return this.names[Symbol.iterator]();
  }
}

class Element extends Node {
  constructor(tag) {
    super();
    this.nodeType = Node.ELEMENT_NODE;
    this.localName = String(tag).toLowerCase();
    this.attributes = new Map();
    this.classList = new ClassList(this);
    this.style = {};
    this.dataset = {};
    this.listeners = new Map();
    this.hidden = false;
    this.isContentEditable = false;
    this.shadowRoot = null;
    this.adoptedStyleSheets = [];
  }

  get className() {
    return [...this.classList].join(' ');
  }

  set className(value) {
    this.classList.names.clear();
    for (const name of String(value).split(/\s+/)) {
      if (name) this.classList.names.add(name);
    }
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'class') this.className = value;
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === 'class') this.className = '';
  }

  addEventListener(type, fn) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type, fn) {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(type, list.filter((item) => item !== fn));
  }

  dispatch(type, event) {
    const extra = {
      preventDefault() {},
      stopPropagation() {},
      target: this,
      currentTarget: this,
    };
    for (const fn of this.listeners.get(type) ?? []) fn({ ...extra, ...event, target: event?.target ?? this });
  }

  closest(selector) {
    let current = this;
    while (current instanceof Element) {
      if (matches(current, selector)) return current;
      current = current.parentElement ?? current.host ?? null;
    }
    return null;
  }

  querySelector(selector) {
    return query(this, selector, false);
  }

  querySelectorAll(selector) {
    const found = [];
    queryAll(this, selector, found);
    return found;
  }

  attachShadow() {
    const shadow = new Element('#shadow-root');
    shadow.host = this;
    this.shadowRoot = shadow;
    return shadow;
  }

  set innerHTML(html) {
    this.replaceChildren(...parseHTML(html));
  }

  insertAdjacentHTML(position, html) {
    if (position !== 'beforeend') throw new Error(`未实现的插入位置 ${position}`);
    this.append(...parseHTML(html));
  }

  after(...nodes) {
    const parent = this.parentNode;
    if (!parent) throw new Error('没有父节点');
    const index = parent.childNodes.indexOf(this);
    const prepared = nodes.map((node) => (typeof node === 'string' ? new TextNode(node) : node));
    for (const node of prepared) node.remove();
    parent.childNodes.splice(index + 1, 0, ...prepared);
    for (const node of prepared) node.parentNode = parent;
  }

  before(...nodes) {
    const parent = this.parentNode;
    if (!parent) throw new Error('没有父节点');
    const index = parent.childNodes.indexOf(this);
    const prepared = nodes.map((node) => (typeof node === 'string' ? new TextNode(node) : node));
    for (const node of prepared) node.remove();
    parent.childNodes.splice(index, 0, ...prepared);
    for (const node of prepared) node.parentNode = parent;
  }

  get isConnected() {
    let current = this;
    const seen = new Set();
    while (current && !seen.has(current)) {
      if (current === document.documentElement) return true;
      seen.add(current);
      current = current.parentNode ?? current.host ?? null;
    }
    return false;
  }

  getBoundingClientRect() {
    return { top: 20, left: 20, right: 80, bottom: 40, width: 60, height: 20 };
  }
}

class HTMLInputElement extends Element {}
class HTMLTextAreaElement extends Element {}

function matches(element, selector) {
  return selector.split(',').some((part) => matchOne(element, part.trim()));
}

function matchOne(element, selector) {
  if (!selector || selector.startsWith('[')) return false;
  const dot = selector.indexOf('.');
  if (dot === 0) return element.classList.contains(selector.slice(1));
  if (dot > 0) {
    return element.localName === selector.slice(0, dot) && element.classList.contains(selector.slice(dot + 1));
  }
  return element.localName === selector;
}

function query(node, selector, includeSelf) {
  if (includeSelf && node instanceof Element && matches(node, selector)) return node;
  for (const child of node.childNodes ?? []) {
    if (!(child instanceof Element)) continue;
    const found = query(child, selector, true);
    if (found) return found;
  }
  return null;
}

function queryAll(node, selector, found) {
  for (const child of node.childNodes ?? []) {
    if (!(child instanceof Element)) continue;
    if (matches(child, selector)) found.push(child);
    queryAll(child, selector, found);
  }
}

function parseHTML(html) {
  const root = new Element('fragment');
  const stack = [root];
  const re = /<(\/?)([a-zA-Z0-9:-]+)([^>]*?)(\/?)>|([^<]+)/g;
  for (let match = re.exec(html); match; match = re.exec(html)) {
    if (match[5] != null) {
      if (match[5].trim()) stack.at(-1).append(match[5]);
      continue;
    }
    const name = match[2].toLowerCase();
    if (match[1] === '/') {
      while (stack.length > 1 && stack.at(-1).localName !== name) stack.pop();
      if (stack.length > 1) stack.pop();
      continue;
    }
    const element = new Element(name);
    const attrRe = /([^\s=/]+)(?:="([^"]*)")?/g;
    for (let attr = attrRe.exec(match[3]); attr; attr = attrRe.exec(match[3])) {
      element.setAttribute(attr[1], attr[2] ?? '');
    }
    stack.at(-1).append(element);
    if (match[4] !== '/') stack.push(element);
  }
  return root.childNodes;
}

function dump(node, depth = 0) {
  if (!(node instanceof Element) || depth > 7) return '';
  const lines = [];
  for (const child of node.childNodes) {
    if (!(child instanceof Element)) continue;
    const cls = child.className ? `.${child.className.trim().replace(/\s+/g, '.')}` : '';
    const onlyText = child.childNodes.every((item) => !(item instanceof Element));
    const text = onlyText && child.textContent ? ` ${JSON.stringify(child.textContent)}` : '';
    lines.push(`${'  '.repeat(depth)}${child.localName}${cls}${text}`);
    const nested = dump(child, depth + 1);
    if (nested) lines.push(nested);
  }
  return lines.join('\n');
}

const document = {
  documentElement: new Element('html'),
  activeElement: null,
  listeners: new Map(),
  createElement(tag) {
    return new Element(tag);
  },
  createTextNode(text) {
    return new TextNode(text);
  },
  createElementNS(_namespace, tag) {
    return new Element(tag);
  },
  querySelector(selector) {
    return query(this.documentElement, selector, false);
  },
  addEventListener(type, fn) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  },
  dispatch(type, event) {
    for (const fn of this.listeners.get(type) ?? []) {
      fn({
        preventDefault() {},
        stopPropagation() {},
        button: 0,
        ...event,
      });
    }
  },
};

const stored = {};
const storageListeners = [];

function pickStored(keys) {
  const picked = {};
  for (const key of Object.keys(keys)) {
    if (Object.prototype.hasOwnProperty.call(stored, key)) picked[key] = stored[key];
  }
  return picked;
}

let selectionText = '';
const paragraph = new Element('p');
const textNode = new TextNode('');
paragraph.append(textNode);
document.documentElement.append(paragraph);

function installBrowser() {
  globalThis.CSSStyleSheet = class {
    replaceSync() {}
  };
  globalThis.Element = Element;
  globalThis.Node = Node;
  globalThis.HTMLInputElement = HTMLInputElement;
  globalThis.HTMLTextAreaElement = HTMLTextAreaElement;
  globalThis.document = document;
  globalThis.location = { href: 'https://example.com/article.html' };
  globalThis.innerWidth = 1000;
  globalThis.innerHeight = 800;
  globalThis.getSelection = () => ({
    isCollapsed: selectionText.length === 0,
    rangeCount: selectionText.length === 0 ? 0 : 1,
    toString: () => selectionText,
    anchorNode: textNode,
    focusNode: textNode,
    getRangeAt: () => ({
      commonAncestorContainer: textNode,
      getBoundingClientRect: () => paragraph.getBoundingClientRect(),
      getClientRects: () => [paragraph.getBoundingClientRect()],
    }),
  });
  globalThis.window = {
    addEventListener() {},
    speechSynthesis: {
      cancel() {},
      getVoices() { return []; },
      addEventListener() {},
      removeEventListener() {},
    },
    SpeechSynthesisUtterance: class {},
  };
  const translations = [];
  globalThis.chrome = {
    runtime: {
      getURL: (path) => `ext://${path}`,
      sendMessage: (message) => new Promise((resolve) => {
        if (message?.type === 'translate' || message?.type === 'translate-word') translations.push(resolve);
        else resolve({ ok: false, message: '未处理' });
      }),
    },
    translations,
    storage: {
      local: {
        async get(keys) {
          if (typeof keys === 'string') return { [keys]: stored[keys] };
          if (keys && typeof keys === 'object') return { ...keys, ...pickStored(keys) };
          return { ...stored };
        },
        async set(values) {
          Object.assign(stored, values);
          const changes = Object.fromEntries(
            Object.entries(values).map(([key, value]) => [key, { newValue: value }]),
          );
          for (const listener of storageListeners) listener(changes, 'local');
        },
      },
      onChanged: {
        addListener(listener) {
          storageListeners.push(listener);
        },
      },
    },
  };
  globalThis.fetch = async (url) => {
    const relative = String(url).replace(/^ext:\/\//, '');
    try {
      const text = readFileSync(join(root, 'extension', relative), 'utf8');
      return { ok: true, async text() { return text; } };
    } catch {
      return { ok: false, async text() { return ''; } };
    }
  };
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function waitFor(read, label) {
  const started = Date.now();
  while (Date.now() - started < 5000) {
    const value = read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`${label}\n${dump(document.documentElement)}`);
}

test('单词浮层一出现就有音标；句子没有；查不到不显示失败', async () => {
  installBrowser();
  await import(new URL('../extension/src/content/selection.js', import.meta.url));
  await flush();

  async function openOverlay(text) {
    selectionText = text;
    textNode.textContent = text;
    if (document.querySelector('duizhao-selection-overlay')) {
      document.dispatch('selectionchange', { target: paragraph });
    } else {
      document.dispatch('mouseup', { target: paragraph });
      await flush();
    }
    const dot = await waitFor(() => document.querySelector('duizhao-selection-dot'), `跟随点没有出现：${text}`);
    dot.dispatch('click', { target: dot });
    const overlay = await waitFor(() => document.querySelector('duizhao-selection-overlay'), `浮层没有出现：${text}`);
    return overlay.shadowRoot;
  }

  function sourceLine(shadow) {
    const source = shadow.querySelector('.source');
    assert.ok(source, `源文行不在\n${dump(shadow)}`);
    return source;
  }

  const word = await openOverlay('ephemeral');
  const wordSource = sourceLine(word);
  const phonetic = wordSource.querySelector('.phonetic');
  assert.ok(phonetic, `单词浮层初始渲染没有音标\n${dump(word)}`);
  assert.equal(phonetic.textContent, phoneticFor('ephemeral', dictionary));
  assert.equal(wordSource.querySelector('.source-text')?.textContent, 'ephemeral');
  assert.equal(phonetic.parentNode, wordSource);
  assert.equal(word.querySelector('.phonetic-error'), null);
  const labels = word.querySelectorAll('button').map((button) => button.getAttribute('aria-label'));
  assert.ok(labels.includes('朗读原文'));
  assert.ok(labels.includes('复制原文'));

  globalThis.chrome.translations.at(-1)({ ok: true, entry: { concise: '短暂的', senses: [] } });
  const translated = await waitFor(() => {
    const shadow = document.querySelector('duizhao-selection-overlay')?.shadowRoot;
    return shadow?.querySelector('.translation')?.textContent === '短暂的' ? shadow : null;
  }, '译文回来后浮层不在');
  assert.equal(translated.querySelector('.phonetic')?.textContent, phoneticFor('ephemeral', dictionary));
  assert.equal(translated.querySelector('.phonetic-error'), null);

  const dotted = await openOverlay('Summarize.');
  assert.equal(sourceLine(dotted).querySelector('.phonetic')?.textContent, phoneticFor('Summarize.', dictionary));
  assert.equal(dotted.querySelector('.phonetic-error'), null);

  const hyphen = await openOverlay('well-known');
  assert.equal(sourceLine(hyphen).querySelector('.phonetic')?.textContent, phoneticFor('well-known', dictionary));

  const sentence = await openOverlay('Please summarize the quarterly report before Friday.');
  assert.equal(sourceLine(sentence).querySelector('.phonetic'), null);
  assert.equal(sentence.querySelector('.phonetic-error'), null);
  assert.equal(sentence.textContent.includes('查询失败'), false);
  assert.equal(sentence.textContent.includes('暂无音标'), false);

  const missing = await openOverlay('zzzzqqq');
  assert.equal(sourceLine(missing).querySelector('.source-text')?.textContent, 'zzzzqqq');
  assert.equal(sourceLine(missing).querySelector('.phonetic'), null);
  assert.equal(missing.querySelector('.phonetic-error'), null);
  assert.equal(missing.textContent.includes('查询失败'), false);
  assert.equal(missing.textContent.includes('音标词典没有载入'), false);
  assert.equal(missing.textContent.includes('暂无音标'), false);

  const bank = await openOverlay('bank');
  assert.equal(bank.querySelector('.layout-dot'), null);

  globalThis.chrome.translations.at(-1)({
    ok: true,
    entry: {
      concise: '河岸',
      senses: [
        { pos: 'n', mark: 'n.', zh: ['银行', '河岸'], en: ['a business that keeps money', 'the land along a river'] },
      ],
    },
  });
  const concise = await waitFor(() => {
    const shadow = document.querySelector('duizhao-selection-overlay')?.shadowRoot;
    const dot = shadow?.querySelector('.layout-dot');
    return dot?.getAttribute('aria-label') === '单词版式：字典' ? shadow : null;
  }, '单词译完后没有当前版式点');
  assert.equal(concise.querySelector('.layout-dot').getAttribute('data-card'), 'concise');
  assert.equal(concise.querySelector('.layout-dot').getAttribute('aria-expanded'), 'false');
  assert.equal(concise.querySelector('.layout-menu'), null);
  assert.equal(concise.querySelector('.lex-kicker')?.textContent, '词典');

  concise.querySelector('.layout-dot').dispatch('click', { target: concise.querySelector('.layout-dot') });
  const menu = concise.querySelector('.layout-menu');
  assert.ok(menu, `点版式点没有打开菜单\n${dump(concise)}`);
  assert.deepEqual(
    menu.querySelectorAll('button').map((button) => button.textContent),
    ['简洁', '字典', '中英'],
  );

  menu.querySelector('button').dispatch('click', { target: menu.querySelector('button') });
  const gloss = await waitFor(() => {
    const shadow = document.querySelector('duizhao-selection-overlay')?.shadowRoot;
    return shadow?.querySelector('.layout-dot')?.getAttribute('data-card') === 'gloss' ? shadow : null;
  }, '选了简洁后浮层没有换排法');
  assert.equal(gloss.querySelector('.layout-menu'), null);
  assert.equal(gloss.querySelector('.lex-kicker'), null);
  assert.match(gloss.querySelector('.sense')?.textContent ?? '', /银行/);
  assert.equal(stored.wordCard, 'gloss');

  document.dispatch('mousedown', { target: paragraph });
  await flush();
  assert.equal(document.querySelector('duizhao-selection-overlay'), null);

  const sentenceLoading = await openOverlay('People moved quickly along the bank and were gone.');
  globalThis.chrome.translations.at(-1)({ ok: true, translations: ['人们沿着河岸迅速离开，然后就不见了。'] });
  const sentenceReady = await waitFor(() => {
    const shadow = document.querySelector('duizhao-selection-overlay')?.shadowRoot;
    return shadow?.querySelector('.translation')?.textContent === '人们沿着河岸迅速离开，然后就不见了。' ? shadow : null;
  }, '句子译文没有出现');
  assert.equal(sentenceLoading.querySelector('.layout-dot'), null);
  assert.equal(sentenceReady.querySelector('.layout-dot'), null);
});
