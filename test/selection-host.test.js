import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ADD_LABEL,
  COPY_LABEL,
  COPY_SOURCE_LABEL,
  COPIED_LABEL,
  SAVED_LABEL,
  clampCardDrag,
  copyBlock,
  copyTranslation,
  nodeInsideOverlay,
  notePhonetic,
  overlayPointerIntent,
  selectionCardParts,
  selectionStar,
  selectionToolRow,
  textForCopy,
} from '../extension/src/core/selection-card.js';
import { createSelectionSession } from '../extension/src/core/selection-session.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'extension/manifest.json'), 'utf8'));

function contentScriptWouldInject(url) {
  // 与本期 manifest 的 matches（仅 http://*/*、https://*/*）对齐；不是完整实现 Chrome match pattern。
  return manifest.content_scripts.some((entry) =>
    (entry.matches ?? []).some((pattern) => {
      if (pattern === 'http://*/*') return url.startsWith('http://');
      if (pattern === 'https://*/*') return url.startsWith('https://');
      return false;
    }),
  );
}

test('划线内容脚本只匹配 http(s)，不匹配 chrome:// 与 file://', () => {
  assert.equal(contentScriptWouldInject('http://127.0.0.1:8765/article.html'), true);
  assert.equal(contentScriptWouldInject('https://example.com/'), true);
  assert.equal(contentScriptWouldInject('chrome://newtab/'), false);
  assert.equal(contentScriptWouldInject('chrome://new-tab-page/'), false);
  assert.equal(contentScriptWouldInject('chrome-untrusted://new-tab-page/'), false);
  assert.equal(contentScriptWouldInject('file:///tmp/article.html'), false);
});

test('跨行正文选区在会话层会出跟随点', () => {
  const session = createSelectionSession({
    engine: { async translate(texts) { return texts; } },
    pageUrl: 'https://example.com/',
    settings: { ...DEFAULT_SETTINGS },
  });
  const result = session.release({
    text: 'Your briefing\nSunday, November 1',
    inEditable: false,
    discontinuous: false,
  });
  assert.deepEqual(result, { showDot: true, notice: null, overlay: null });
});

test('浮层卡片各状态都带原文，只有成功态复制译文', async () => {
  const source = 'Hello world\nsecond line';
  assert.equal(COPY_LABEL, '复制译文');
  assert.equal(COPIED_LABEL, '已复制');
  assert.deepEqual(selectionCardParts({ kind: 'loading', source }), {
    source,
    phonetic: null,
    translation: null,
    showCopy: false,
    showAdd: false,
    showSaved: false,
  });
  assert.deepEqual(selectionCardParts({ kind: 'failure', source }), {
    source,
    phonetic: null,
    translation: null,
    showCopy: false,
    showAdd: false,
    showSaved: false,
  });
  assert.deepEqual(selectionCardParts({ kind: 'translation', source }), {
    source,
    phonetic: null,
    translation: null,
    showCopy: true,
    showAdd: true,
    showSaved: false,
  });

  const written = [];
  assert.equal(await copyTranslation('你好', async (text) => {
    written.push(text);
  }), COPIED_LABEL);
  assert.deepEqual(written, ['你好']);

  const reason = '页面不允许写入剪贴板。';
  assert.equal(await copyTranslation('你好', async () => {
    throw new Error(reason);
  }), reason);
  await assert.rejects(copyTranslation('你好', async () => {
    throw new Error('  ');
  }));
  await assert.rejects(copyTranslation('你好', async () => {
    throw 'nope';
  }));
});

test('只有翻译成功且未收藏才能加入；已收藏标在当场译文上；失败不标', () => {
  const source = 'ephemeral';
  const phonetic = '/ɪˈfɛmɚəl/';
  assert.equal(ADD_LABEL, '加入收藏本');
  assert.equal(SAVED_LABEL, '已在收藏本');

  const loading = selectionCardParts({ kind: 'loading', source, phonetic, saved: true });
  assert.equal(loading.showAdd, false);
  assert.equal(loading.showSaved, false);
  assert.equal(loading.showCopy, false);
  assert.equal(loading.phonetic, phonetic);
  assert.equal(loading.translation, null);

  const failure = selectionCardParts({ kind: 'failure', source, phonetic, saved: true });
  assert.equal(failure.showAdd, false);
  assert.equal(failure.showSaved, false);
  assert.equal(failure.phonetic, phonetic);

  const fresh = selectionCardParts({
    kind: 'translation',
    source,
    phonetic,
    translation: '短暂的',
    saved: false,
  });
  assert.equal(fresh.showAdd, true);
  assert.equal(fresh.showSaved, false);
  assert.equal(fresh.showCopy, true);
  assert.equal(fresh.translation, '短暂的');

  const again = selectionCardParts({
    kind: 'translation',
    source,
    phonetic,
    translation: '转瞬即逝的',
    saved: true,
  });
  assert.equal(again.showAdd, false);
  assert.equal(again.showSaved, true);
  assert.equal(again.showCopy, true);
  assert.equal(again.translation, '转瞬即逝的');
});

test('译文已经返回后查到的音标仍记在这条上，换了选区就不要', () => {
  const mark = { phonetic: null, saved: false };
  assert.deepEqual(notePhonetic(mark, '/ɪˈfɛmɚəl/', true), {
    phonetic: '/ɪˈfɛmɚəl/',
    saved: false,
  });
  assert.deepEqual(notePhonetic({ phonetic: null, saved: true }, '/ɪˈfɛmɚəl/', false), {
    phonetic: null,
    saved: true,
  });
  assert.equal(notePhonetic(mark, null, true).phonetic, null);
});

test('源文行复制原文，译文行复制译文；没有可读原因时不拒绝', async () => {
  const source = 'Deep Seek';
  const translation = '深度求索';
  assert.equal(COPY_SOURCE_LABEL, '复制原文');
  assert.equal(textForCopy('source', { source, translation }), source);
  assert.equal(textForCopy('translation', { source, translation }), translation);

  const written = [];
  const write = async (text) => {
    written.push(text);
  };
  assert.equal(await copyBlock(textForCopy('source', { source, translation }), write), COPIED_LABEL);
  assert.equal(await copyBlock(textForCopy('translation', { source, translation }), write), COPIED_LABEL);
  assert.deepEqual(written, [source, translation]);

  const reason = '页面不允许写入剪贴板。';
  assert.equal(await copyBlock(translation, async () => {
    throw new Error(reason);
  }), reason);
  assert.equal(await copyBlock(translation, async () => {
    throw new Error('  ');
  }), null);
  assert.equal(await copyBlock(translation, async () => {
    throw 'nope';
  }), null);
});

test('译文行的朗读和复制对齐星标：翻译中锁住，失败不显示，成功可用；源文行一开始就能用', () => {
  for (const kind of ['loading', 'failure', 'translation']) {
    assert.equal(selectionToolRow('source', kind), 'ready');
  }
  assert.equal(selectionToolRow('translation', 'loading'), 'locked');
  assert.equal(selectionStar({ kind: 'loading', saved: false }), 'locked');
  assert.equal(selectionToolRow('translation', 'failure'), 'hidden');
  assert.equal(selectionStar({ kind: 'failure', saved: false }), 'hidden');
  assert.equal(selectionToolRow('translation', 'translation'), 'ready');
});

test('选区译文浮层在原文和译文下面放朗读和复制图标', () => {
  const js = readFileSync(join(root, 'extension/src/content/selection.js'), 'utf8');
  const css = readFileSync(join(root, 'extension/src/content/selection-overlay.css'), 'utf8');
  const paint = js.slice(js.indexOf('function overlayElement'), js.indexOf('function applySpeakButtons'));
  const sourceAt = paint.indexOf("toolRow('source'");
  const translationAt = paint.indexOf("toolRow('translation'");
  assert.ok(sourceAt !== -1 && translationAt !== -1 && sourceAt < translationAt);
  assert.match(js, /textForCopy/);
  assert.match(js, /speakBlock/);
  assert.doesNotMatch(js, /识别为/);
  const speakFn = js.slice(js.indexOf('function toggleBlockSpeech'), js.indexOf('function elementPath'));
  const readyAt = speakFn.indexOf('voicesReady(');
  const speakAt = speakFn.indexOf('speakBlock');
  assert.ok(readyAt !== -1 && speakAt !== -1 && readyAt < speakAt);
  assert.match(speakFn, /voices/);
  const speechJs = readFileSync(join(root, 'extension/src/core/selection-speech.js'), 'utf8');
  const speakBlockFn = speechJs.slice(
    speechJs.indexOf('export function speakBlock'),
    speechJs.indexOf('export function stopSpeaking'),
  );
  assert.match(speakBlockFn, /pickRemoteGoogleOrLocalEnglishVoice/);
  assert.match(css, /\.icon-row \{[^}]*justify-content:\s*flex-start/);
  assert.match(css, /\.icon-row\[hidden\] \{[^}]*display:\s*none/);
});

test('右上角星标：翻译中锁住，失败不显示，成功才能加入，已收藏是实心星', () => {
  assert.equal(selectionStar({ kind: 'loading', saved: false }), 'locked');
  assert.equal(selectionStar({ kind: 'failure', saved: true }), 'hidden');
  assert.equal(selectionStar({ kind: 'translation', saved: false }), 'add');
  assert.equal(selectionStar({ kind: 'translation', saved: true }), 'saved');
});

test('标题栏可以拖，关闭和复制按钮不拖，正文划选不拖', () => {
  const bar = { tag: 'div', classes: ['bar'] };
  const brand = { tag: 'span', classes: ['brand'] };
  const close = { tag: 'button', classes: ['close'] };
  const source = { tag: 'p', classes: ['source'] };
  const translation = { tag: 'div', classes: ['translation'] };
  const failure = { tag: 'div', classes: ['failure'] };
  const note = { tag: 'p', classes: ['copy-note'] };
  const copy = { tag: 'button', classes: ['copy'] };
  const add = { tag: 'button', classes: ['add'] };
  const padding = { tag: 'div', classes: ['body'] };

  assert.equal(overlayPointerIntent([brand, bar]), 'drag');
  assert.equal(overlayPointerIntent([bar]), 'drag');
  assert.equal(overlayPointerIntent([close, bar]), 'inert');
  assert.equal(overlayPointerIntent([copy]), 'inert');
  assert.equal(overlayPointerIntent([add]), 'inert');
  assert.equal(overlayPointerIntent([source]), 'select');
  assert.equal(overlayPointerIntent([translation]), 'select');
  assert.equal(overlayPointerIntent([failure]), 'select');
  assert.equal(overlayPointerIntent([note]), 'select');
  assert.equal(overlayPointerIntent([padding]), 'inert');
});

test('浮层阴影里的选区锚点算在浮层内，页面正文不算', () => {
  const host = { parentNode: null };
  const shadow = { parentNode: null, host };
  const text = { parentNode: { parentNode: shadow } };
  assert.equal(nodeInsideOverlay(text, host), true);
  assert.equal(nodeInsideOverlay(host, host), true);

  const pageText = { parentNode: { parentNode: null } };
  assert.equal(nodeInsideOverlay(pageText, host), false);
  assert.equal(nodeInsideOverlay(null, host), false);
});

test('浮层在视口内拖动时，左上角等于起点加上指针位移', () => {
  assert.deepEqual(
    clampCardDrag({
      origin: { left: 100, top: 80 },
      delta: { x: 40, y: -15 },
      card: { width: 200, height: 120 },
      viewport: { width: 800, height: 600 },
    }),
    { left: 140, top: 65 },
  );
});

test('浮层拖到视口外时，整张卡片停在 8px 边距内', () => {
  assert.deepEqual(
    clampCardDrag({
      origin: { left: 500, top: 400 },
      delta: { x: 300, y: 300 },
      card: { width: 200, height: 100 },
      viewport: { width: 800, height: 600 },
    }),
    { left: 592, top: 492 },
  );
  assert.deepEqual(
    clampCardDrag({
      origin: { left: 20, top: 20 },
      delta: { x: -100, y: -50 },
      card: { width: 200, height: 100 },
      viewport: { width: 800, height: 600 },
    }),
    { left: 8, top: 8 },
  );
});

test('卡片比视口还大时，拖动钳制与贴选区的边距算法一致', () => {
  // place()：Math.min(Math.max(value, 8), viewport - size - 8)
  // 宽 200、视口宽 100 → 100 - 200 - 8 = -108；高 120、视口高 80 → 80 - 120 - 8 = -48
  assert.deepEqual(
    clampCardDrag({
      origin: { left: 0, top: 0 },
      delta: { x: 0, y: 0 },
      card: { width: 200, height: 120 },
      viewport: { width: 100, height: 80 },
    }),
    { left: -108, top: -48 },
  );
});

test('划线模块的 import 闭包都在 web_accessible_resources 里', () => {
  const war = new Set(manifest.web_accessible_resources[0].resources);
  for (const path of [
    'src/content/selection.js',
    'src/content/selection-overlay.css',
    'src/content/engine-proxy.js',
    'src/core/selection-session.js',
    'src/core/selection-notebook.js',
    'src/core/selection-card.js',
    'src/core/selection-speech.js',
    'src/core/phonetic.js',
    'src/core/settings.js',
    'src/core/word-card.js',
    'src/core/engine.js',
    'src/core/pause.js',
    'src/core/paywall.js',
    'src/core/languages.js',
  ]) {
    assert.ok(war.has(path), path);
  }
});
