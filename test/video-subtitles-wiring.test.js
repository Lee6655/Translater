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
  assert.match(block, /text-shadow/);
  const translation = block.match(/\.duizhao-subtitle-translation[^{]*\{([^}]*)\}/);
  const source = block.match(/\.duizhao-subtitle-source[^{]*\{([^}]*)\}/);
  assert.ok(translation, '译文一行要有自己的字号');
  assert.ok(source, '原文一行要有自己的字号');
  // 译文用设置里的像素，原文是译文的 0.8 倍。样式里的默认要和设置默认一样。
  assert.match(block, /--duizhao-subtitle-size:\s*36px/);
  assert.match(translation[1], /font-size:\s*var\(--duizhao-subtitle-size\)/);
  assert.match(source[1], /font-size:\s*calc\(var\(--duizhao-subtitle-size\) \* 0\.8\)/);
  assert.doesNotMatch(block, /font-size:\s*1\.25em/);
  assert.doesNotMatch(block, /font-size:\s*0?\.\d+em/);
});

test('有译文时藏起播放器字幕的文字和黑底，没有译文时不藏', () => {
  const css = readFileSync(join(root, 'extension/src/content/video-subtitles.css'), 'utf8');
  const js = readFileSync(join(root, 'extension/src/content/video-subtitles.js'), 'utf8');
  const windowRule = css.match(/#movie_player \.ytp-caption-window-container \.caption-window:has\(duizhao-bilingual-subtitle\)\s*\{([^}]*)\}/);
  assert.ok(windowRule, '字幕窗口自己的底要被这条规则清掉');
  assert.match(windowRule[1], /background:\s*transparent/);
  assert.doesNotMatch(windowRule[1], /display:\s*none/);
  assert.doesNotMatch(windowRule[1], /visibility:\s*hidden/);
  assert.match(
    css,
    /#movie_player \.ytp-caption-window-container \.caption-window:has\(duizhao-bilingual-subtitle\) \.captions-text[^{]*\{[^}]*display:\s*none/,
  );
  const paint = js.slice(js.indexOf('function paint'));
  assert.match(paint, /duizhao-subtitle-translation/);
  assert.match(paint, /duizhao-subtitle-source/);
  assert.match(paint, /readCaption\(current\)/);
  assert.match(paint, /--duizhao-subtitle-size/);
  assert.match(js, /videoSubtitleFontSize/);
});
