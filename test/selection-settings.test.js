import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('划线翻译开关默认开启', () => {
  assert.equal(DEFAULT_SETTINGS.selectionTranslate, true);
});

test('关掉划线翻译不影响密钥与其它默认设置', () => {
  const next = { ...DEFAULT_SETTINGS, selectionTranslate: false };
  assert.equal(next.selectionTranslate, false);
  assert.equal(next.apiKey, DEFAULT_SETTINGS.apiKey);
  assert.equal(next.webTargetLanguage, DEFAULT_SETTINGS.webTargetLanguage);
  assert.equal(next.inputTargetLanguage, DEFAULT_SETTINGS.inputTargetLanguage);
  assert.equal(next.tripleSpace, DEFAULT_SETTINGS.tripleSpace);
});

test('设置页有划线翻译开关且无单独划线语言项', () => {
  const html = readFileSync(join(root, 'extension/options/options.html'), 'utf8');
  const js = readFileSync(join(root, 'extension/options/options.js'), 'utf8');
  assert.match(html, /id="selectionTranslate"/);
  assert.match(html, /划线翻译/);
  assert.doesNotMatch(html, /划线翻译的目标语言|划线.*源语言/);
  assert.match(js, /CHECKBOXES\s*=\s*\[[^\]]*selectionTranslate/);
  assert.match(html, /id="wordCard"/);
  assert.match(html, /单词版式/);
  assert.match(js, /wordCard/);
});
