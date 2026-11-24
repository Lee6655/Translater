import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'extension/manifest.json'), 'utf8'));
const popup = readFileSync(join(root, 'extension/popup/popup.html'), 'utf8');
const popupJs = readFileSync(join(root, 'extension/popup/popup.js'), 'utf8');
const background = readFileSync(join(root, 'extension/src/background.js'), 'utf8');

test('弹出页没有视频字幕入口，也没有新的快捷键', () => {
  assert.doesNotMatch(popup, /视频字幕/);
  assert.doesNotMatch(popupJs, /视频字幕/);
  assert.deepEqual(Object.keys(manifest.commands).sort(), [
    'body-translation',
    'full-page-translation',
    'translate-input',
  ]);
  assert.doesNotMatch(background, /视频字幕/);
  assert.doesNotMatch(background, /id: 'video-subtitles'/);
});

test('只在桌面版 YouTube 注入视频字幕脚本，并把会话模块露给页面', () => {
  const entry = manifest.content_scripts.find((item) => (item.js ?? []).includes('src/content/video-subtitles-loader.js'));
  assert.ok(entry);
  assert.deepEqual(entry.matches.sort(), [
    'http://www.youtube.com/*',
    'http://youtube.com/*',
    'https://www.youtube.com/*',
    'https://youtube.com/*',
  ]);
  assert.ok(entry.css.includes('src/content/video-subtitles.css'));
  const resources = manifest.web_accessible_resources[0].resources;
  assert.ok(resources.includes('src/content/video-subtitles.js'));
  assert.ok(resources.includes('src/core/video-subtitles-session.js'));
});

test('双语字幕没有背景条，也没有网页翻译左侧那条色条', () => {
  const css = readFileSync(join(root, 'extension/src/content/video-subtitles.css'), 'utf8');
  const block = css.slice(css.indexOf('duizhao-bilingual-subtitle'));
  assert.ok(block.startsWith('duizhao-bilingual-subtitle'));
  assert.match(block, /background:\s*none/);
  assert.match(block, /border:\s*0/);
  assert.doesNotMatch(block, /border-left/);
  assert.match(block, /font-size:\s*0\.\d+em/);
  assert.match(block, /text-shadow/);
});
