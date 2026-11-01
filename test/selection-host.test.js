import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

test('划线模块的 import 闭包都在 web_accessible_resources 里', () => {
  const war = new Set(manifest.web_accessible_resources[0].resources);
  for (const path of [
    'src/content/selection.js',
    'src/content/engine-proxy.js',
    'src/core/selection-session.js',
    'src/core/settings.js',
    'src/core/engine.js',
    'src/core/pause.js',
    'src/core/paywall.js',
    'src/core/languages.js',
  ]) {
    assert.ok(war.has(path), path);
  }
});
