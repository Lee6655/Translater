import { test } from 'node:test';
import assert from 'node:assert/strict';

import { selectionStar } from '../extension/src/core/selection-card.js';
import { createNotebookStore } from '../extension/src/core/selection-notebook.js';

async function loadNotebookModule() {
  return import('../extension/src/core/selection-notebook.js');
}

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    async get(key) {
      return { [key]: data[key] };
    },
    async set(values) {
      Object.assign(data, values);
    },
  };
}

test('翻译成功后加入的一段出现在收藏本最上面，译文是加入那一刻的', async () => {
  const store = createNotebookStore(memoryStorage());
  await store.add({ source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' });
  await store.add({ source: 'Please summarize the quarterly report before Friday.', translation: '请在周五前总结这份季度报告。', phonetic: null });

  assert.deepEqual(await store.list(), [
    {
      source: 'Please summarize the quarterly report before Friday.',
      translation: '请在周五前总结这份季度报告。',
      phonetic: null,
    },
    {
      source: 'ephemeral',
      translation: '短暂的',
      phonetic: '/ɪˈfɛmɚəl/',
    },
  ]);
});

test('同一段不收第二次，也不覆盖收藏那一刻的译文和音标', async () => {
  const store = createNotebookStore(memoryStorage());
  await store.add({ source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' });
  const again = await store.add({
    source: '  ephemeral  ',
    translation: '转瞬即逝的',
    phonetic: '/其他/',
  });

  assert.equal(again.added, false);
  assert.equal(again.entry.translation, '短暂的');
  assert.equal(again.entry.phonetic, '/ɪˈfɛmɚəl/');
  assert.deepEqual(await store.list(), [
    { source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' },
  ]);
});

test('大小写不同，以及包着已收藏词的整句，是另外的条目', async () => {
  const store = createNotebookStore(memoryStorage());
  await store.add({ source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' });
  await store.add({ source: 'Ephemeral', translation: '大写的短暂', phonetic: '/ɪˈfɛmɚəl/' });
  await store.add({
    source: 'Ephemeral files disappear after a restart.',
    translation: '临时文件会在重启后消失。',
    phonetic: null,
  });

  assert.deepEqual(
    (await store.list()).map((entry) => entry.source),
    ['Ephemeral files disappear after a restart.', 'Ephemeral', 'ephemeral'],
  );
  assert.equal((await store.find('ephemeral')).translation, '短暂的');
  assert.deepEqual(Object.keys(await store.find('ephemeral')).sort(), ['phonetic', 'source', 'translation']);
});

test('删掉之后可以再加入，用的是新的译文', async () => {
  const store = createNotebookStore(memoryStorage());
  await store.add({ source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' });
  assert.deepEqual(await store.remove(' ephemeral '), { removed: true });
  assert.equal(await store.find('ephemeral'), null);
  await store.add({ source: 'ephemeral', translation: '转瞬即逝的', phonetic: '/ɪˈfɛmɚəl/' });
  assert.equal((await store.find('ephemeral')).translation, '转瞬即逝的');
});

test('收藏本里没有的一段，删除不会改动其余条目', async () => {
  const store = createNotebookStore(memoryStorage());
  await store.add({ source: 'ephemeral', translation: '短暂的', phonetic: null });
  assert.deepEqual(await store.remove('widget'), { removed: false });
  assert.equal((await store.list()).length, 1);
});

test('没有译文，或去掉空白后没有文字，不能加入', async () => {
  const store = createNotebookStore(memoryStorage());
  await assert.rejects(store.add({ source: 'ephemeral', translation: '', phonetic: null }), /译文/);
  await assert.rejects(store.add({ source: '   ', translation: '译文', phonetic: null }), /选区/);
  assert.deepEqual(await store.list(), []);
});

test('句子记下的空音标就是没有音标', async () => {
  const store = createNotebookStore(memoryStorage());
  await store.add({ source: 'Please summarize.', translation: '请总结。', phonetic: '' });
  assert.equal((await store.find('Please summarize.')).phonetic, null);
});

test('写入之后，打开的另一份收藏本读到同一条和当时的音标', async () => {
  const storage = memoryStorage();
  const overlay = createNotebookStore(storage);
  const opened = createNotebookStore(storage);
  await overlay.add({ source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' });

  assert.deepEqual(await opened.list(), [
    { source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' },
  ]);
});

test('右上角星标加入后，收藏本看得到刚加入的那一条', async () => {
  const { commitPassage } = await loadNotebookModule();
  assert.equal(selectionStar({ kind: 'translation', saved: false }), 'add');
  const storage = memoryStorage();
  const notebook = createNotebookStore(storage);
  const outcome = await commitPassage({
    notebook,
    source: 'ephemeral',
    translation: '短暂的',
    phoneticTask: Promise.resolve('/ɪˈfɛmɚəl/'),
    stillThere: () => true,
  });

  assert.equal(outcome.saved, true);
  assert.equal(outcome.phoneticError, null);
  assert.equal(selectionStar({ kind: 'translation', saved: true }), 'saved');
  assert.deepEqual(await notebook.list(), [
    { source: 'ephemeral', translation: '短暂的', phonetic: '/ɪˈfɛmɚəl/' },
  ]);
});

test('音标查到后写入，打开收藏本读到 Summarize 的音标', async () => {
  const { commitPassage } = await loadNotebookModule();
  const storage = memoryStorage();
  const opened = createNotebookStore(storage);
  const outcome = await commitPassage({
    notebook: createNotebookStore(storage),
    source: 'Summarize',
    translation: '总结',
    phoneticTask: Promise.resolve('/ˈsʌmɚˌaɪz/'),
    stillThere: () => true,
  });

  assert.equal(outcome.saved, true);
  assert.equal(outcome.phoneticError, null);
  assert.equal((await opened.find('Summarize')).phonetic, '/ˈsʌmɚˌaɪz/');
});

test('音标查询失败时，打开收藏本仍看得到 widget 的译文，失败要带出来', async () => {
  const { commitPassage } = await loadNotebookModule();
  const storage = memoryStorage();
  const opened = createNotebookStore(storage);
  const outcome = await commitPassage({
    notebook: createNotebookStore(storage),
    source: 'widget',
    translation: '小组件',
    phoneticTask: Promise.reject(new Error('音标词典没有载入。')),
    stillThere: () => true,
  });

  assert.equal(outcome.saved, true);
  assert.match(outcome.phoneticError.message, /音标词典没有载入/);
  assert.deepEqual(await opened.list(), [
    { source: 'widget', translation: '小组件', phonetic: null },
  ]);
});

test('浮层已经不在，就不要把这段写进收藏本', async () => {
  const { commitPassage } = await loadNotebookModule();
  const storage = memoryStorage();
  const outcome = await commitPassage({
    notebook: createNotebookStore(storage),
    source: 'ephemeral',
    translation: '短暂的',
    phoneticTask: Promise.resolve('/ɪˈfɛmɚəl/'),
    stillThere: () => false,
  });

  assert.equal(outcome.saved, false);
  assert.deepEqual(await createNotebookStore(storage).list(), []);
});

test('已经打开的收藏本只在本地清单变化时重读', async () => {
  const { notebookListsThisChange } = await loadNotebookModule();
  assert.equal(notebookListsThisChange({ selectionNotebook: { newValue: [] } }, 'local'), true);
  assert.equal(notebookListsThisChange({ apiKey: { newValue: 'x' } }, 'local'), false);
  assert.equal(notebookListsThisChange({ selectionNotebook: { newValue: [] } }, 'sync'), false);
});

test('收藏本存坏了就报出来，不当成空的', async () => {
  const broken = createNotebookStore(memoryStorage({ selectionNotebook: { source: 'ephemeral' } }));
  await assert.rejects(broken.list(), /清单/);
  const unreadable = createNotebookStore(memoryStorage({ selectionNotebook: [{ source: 'ephemeral' }] }));
  await assert.rejects(unreadable.list(), /无法读取/);
});
