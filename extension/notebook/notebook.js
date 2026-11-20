import { createNotebookStore, notebookListsThisChange } from '../src/core/selection-notebook.js';

const store = createNotebookStore(chrome.storage.local);
const list = document.getElementById('list');

function render(entries) {
  list.replaceChildren();
  if (entries.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = '收藏本里还没有内容。';
    list.append(empty);
    return;
  }
  for (const entry of entries) {
    const item = document.createElement('li');
    item.className = 'entry';
    const source = document.createElement('p');
    source.className = 'source';
    source.append(document.createTextNode(entry.source));
    if (entry.phonetic) {
      const phonetic = document.createElement('span');
      phonetic.className = 'phonetic';
      phonetic.textContent = entry.phonetic;
      source.append(phonetic);
    }
    const translation = document.createElement('p');
    translation.className = 'translation';
    translation.textContent = entry.translation;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'delete';
    button.textContent = '删除';
    button.addEventListener('click', async () => {
      await store.remove(entry.source);
      render(await store.list());
    });
    const text = document.createElement('div');
    text.className = 'text';
    text.append(source, translation);
    item.append(text, button);
    list.append(item);
  }
}

async function show() {
  try {
    render(await store.list());
  } catch (error) {
    const item = document.createElement('li');
    item.className = 'empty';
    item.textContent = error instanceof Error && error.message ? error.message : '收藏本没有打开。';
    list.replaceChildren(item);
    throw error;
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (notebookListsThisChange(changes, area)) show();
});

await show();
