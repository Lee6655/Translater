import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'extension/manifest.json'), 'utf8'));
const background = readFileSync(join(root, 'extension/src/background.js'), 'utf8');

test('manifest 注册划线内容脚本，并露出会话模块', () => {
  const loaders = manifest.content_scripts.flatMap((entry) => entry.js ?? []);
  assert.ok(loaders.includes('src/content/selection-loader.js'));
  assert.ok(manifest.web_accessible_resources[0].resources.includes('src/content/selection.js'));
  assert.ok(manifest.web_accessible_resources[0].resources.includes('src/core/selection-session.js'));
});

test('本期没有新的划线快捷键或右键菜单项', () => {
  assert.deepEqual(Object.keys(manifest.commands).sort(), [
    'body-translation',
    'full-page-translation',
    'translate-input',
  ]);
  assert.doesNotMatch(background, /划线翻译/);
  assert.match(background, /PAGE_MENU = \[\s*\{ id: 'translate'/);
  assert.doesNotMatch(background, /id: 'selection-translate'|id: 'selection-translation'/);
});
