import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

test('选区译文浮层只把中文译文调成拍板的间距，英文字号不动', () => {
  const css = read('extension/src/content/selection-overlay.css');
  const translation = css.match(/\.translation \{[^}]+\}/)?.[0] ?? '';
  assert.match(translation, /font-size:\s*17px/);
  assert.match(translation, /line-height:\s*1\.85/);
  assert.match(translation, /margin-top:\s*6px/);
  assert.match(translation, /margin-bottom:\s*10px/);
  const source = css.match(/\.source \{[^}]+\}/)?.[0] ?? '';
  assert.match(source, /font-size:\s*13px/);
  assert.match(css, /\.body \{[^}]*padding:\s*8px 14px/);
  assert.match(css, /\.card\.with-copy \.body \{[^}]*padding-bottom:\s*6px/);
});

test('弹出页保留翻译和恢复，并打开扩展自己的收藏本页', () => {
  const popup = read('extension/popup/popup.html');
  const script = read('extension/popup/popup.js');
  assert.match(popup, />翻译</);
  assert.match(popup, />恢复</);
  assert.match(popup, />收藏本</);
  assert.match(script, /notebook\/notebook\.html/);
  assert.match(script, /chrome\.tabs\.create/);
  assert.doesNotMatch(script, /chrome\.storage\.sync/);
});

test('收藏本页列出条目并可删除，不朗读、不重新翻译、不同步', () => {
  const page = read('extension/notebook/notebook.js');
  const css = read('extension/notebook/notebook.css');
  assert.match(page, /chrome\.storage\.local/);
  assert.doesNotMatch(page, /chrome\.storage\.sync/);
  assert.doesNotMatch(page, /speechSynthesis/);
  assert.doesNotMatch(page, /重新翻译/);
  assert.doesNotMatch(page, /\.translate\(/);
  assert.match(page, /删除/);
  const translation = css.match(/\.translation \{[^}]+\}/)?.[0] ?? '';
  assert.match(translation, /font-size:\s*17px/);
  assert.match(translation, /line-height:\s*1\.85/);
  assert.doesNotMatch(translation, /margin-bottom:\s*10px/);
});

test('浮层按设计稿把已在收藏本做成胶囊，音标写在英文旁边', () => {
  const css = read('extension/src/content/selection-overlay.css');
  const saved = css.match(/\.saved \{[^}]+\}/)?.[0] ?? '';
  assert.match(saved, /border-radius:\s*999px/);
  assert.match(saved, /#f2f3f5|#3d4450|var\(--chip\)|var\(--saved\)/);
  const phonetic = css.match(/\.phonetic \{[^}]+\}/)?.[0] ?? '';
  assert.match(phonetic, /font-size:\s*13px/);
  const close = css.match(/\.close \{[^}]+\}/)?.[0] ?? '';
  assert.match(close, /width:\s*44px/);
  assert.match(close, /height:\s*44px/);
});

test('右上角星标是加入入口，收藏本里能列出刚加入的原文', () => {
  const js = read('extension/src/content/selection.js');
  const notebook = read('extension/notebook/notebook.js');
  const barStart = js.indexOf('class="bar"');
  const closeAt = js.indexOf('class="close"', barStart);
  const bar = js.slice(barStart, closeAt);
  assert.match(bar, /class="star"/);
  assert.equal(js.includes('foot.append(add)'), false);
  assert.match(js, /commitPassage/);
  assert.match(js, /selectionStar/);
  assert.match(notebook, /entry\.source/);
  assert.match(notebook, /删除/);
});

test('浮层画出之前单词音标已经到手，查词失败不当成空音标', () => {
  const js = read('extension/src/content/selection.js');
  const manifest = JSON.parse(read('extension/manifest.json'));
  const fn = js.slice(js.indexOf('async function translateFromDot'), js.indexOf('\nfunction paint'));
  const awaited = fn.indexOf('await phoneticTask');
  const paint = fn.indexOf('paint(');
  assert.ok(awaited !== -1 && paint !== -1 && awaited < paint);
  assert.equal(js.includes('音标查询失败'), false);
  assert.match(js, /phonetic-data\.txt/);
  assert.ok(manifest.web_accessible_resources[0].resources.includes('src/core/phonetic-data.txt'));
  assert.ok(manifest.web_accessible_resources[0].resources.includes('src/core/phonetic.js'));
});

test('收藏本页按设计稿用卡片，删除在右侧且是蓝字', () => {
  const css = read('extension/notebook/notebook.css');
  const page = read('extension/notebook/notebook.js');
  assert.match(css, /#f6f7f9/);
  assert.match(css, /border-radius:\s*12px/);
  const title = css.match(/h1 \{[^}]+\}/)?.[0] ?? '';
  assert.match(title, /font-size:\s*28px/);
  const source = css.match(/\.source \{[^}]+\}/)?.[0] ?? '';
  assert.match(source, /font-size:\s*16px/);
  const del = css.match(/\.delete \{[^}]+\}/)?.[0] ?? '';
  assert.match(del, /#1d4ed8/);
  assert.doesNotMatch(del, /#d93025/);
  assert.match(page, /notebookListsThisChange/);
});

test('音标在本地词典里查，不把单词发去同步存储', () => {
  const background = read('extension/src/background.js');
  const selection = read('extension/src/content/selection.js');
  assert.match(background, /phonetic-data\.txt/);
  assert.match(background, /\['phonetic'/);
  assert.match(selection, /chrome\.storage\.local/);
  assert.doesNotMatch(selection, /chrome\.storage\.sync/);
  assert.doesNotMatch(selection, /暂无音标/);
  assert.doesNotMatch(background, /暂无音标/);
  assert.match(selection, /加入收藏本|ADD_LABEL/);
  assert.match(selection, /已在收藏本|SAVED_LABEL/);
});
