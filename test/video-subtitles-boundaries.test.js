import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createPageSession } from '../extension/src/core/page-session.js';
import { createVideoSubtitlesSession } from '../extension/src/core/video-subtitles-session.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WATCH = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const ENDPOINT = { baseUrl: 'https://api.deepseek.com', model: 'deepseek-flash' };

function engine() {
  return {
    async translate(texts) {
      return texts.map((text) => `译:${text}`);
    },
  };
}

function videoSession() {
  return createVideoSubtitlesSession({
    engine: engine(),
    pageUrl: WATCH,
    settings: { ...DEFAULT_SETTINGS, apiKey: 'sk-test', hasKey: true },
  });
}

test('恢复只去掉网页译文，视频字幕仍开着，双语字幕还在', async () => {
  const page = createPageSession({ engine: engine() });
  const video = videoSession();
  const block = { id: 'p', text: 'Hello world', region: 'body' };
  const inserted = await page.translateBody([block], 'zh-Hans', ENDPOINT);
  assert.deepEqual(inserted.insert, [{ blockId: 'p', text: '译:Hello world' }]);
  await video.caption('Hello.');
  await video.press();
  const restored = page.restore();
  assert.deepEqual(restored.remove, ['p']);
  assert.equal(restored.insert.length, 0);
  const view = video.snapshot();
  assert.equal(view.on, true);
  assert.equal(view.translation, '译:Hello.');
});

test('关掉视频字幕不去掉已经插入的网页译文', async () => {
  const page = createPageSession({ engine: engine() });
  const video = videoSession();
  const block = { id: 'p', text: 'Hello world', region: 'body' };
  await page.translateBody([block], 'zh-Hans', ENDPOINT);
  await video.caption('Hello.');
  await video.press();
  const closed = await video.press();
  assert.equal(closed.on, false);
  assert.equal(closed.translation, null);
  const restored = await page.pressAltA([block], 'zh-Hans', ENDPOINT);
  assert.deepEqual(restored.remove, ['p']);
});

test('网页翻译忽略播放器字幕和双语字幕，划线翻译不忽略它们', () => {
  const page = readFileSync(join(root, 'extension/src/content/page.js'), 'utf8');
  const selection = readFileSync(join(root, 'extension/src/content/selection.js'), 'utf8');
  const video = readFileSync(join(root, 'extension/src/content/video-subtitles.js'), 'utf8');
  assert.match(page, /ytp-caption-window-container/);
  assert.match(page, /duizhao-bilingual-subtitle/);
  assert.doesNotMatch(selection, /ytp-caption-window-container|duizhao-bilingual-subtitle/);
  assert.doesNotMatch(video, /复制译文|加入收藏本|朗读/);
});
