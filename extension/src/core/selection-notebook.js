const STORAGE_KEY = 'selectionNotebook';

export function passageKey(text) {
  return String(text ?? '').trim();
}

export function isSingleWord(text) {
  const key = passageKey(text);
  return key.length > 0 && !/\s/u.test(key);
}

function phoneticOf(value) {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function readEntry(entry) {
  if (!entry || typeof entry.source !== 'string' || typeof entry.translation !== 'string') {
    throw new Error('收藏本里有一条无法读取。');
  }
  return {
    source: entry.source,
    translation: entry.translation,
    phonetic: phoneticOf(entry.phonetic),
  };
}

// 已经打开的收藏本页用它决定要不要重读。只有这把钥匙在本地变了才重读。
export function notebookListsThisChange(changes, area) {
  return area === 'local' && Object.prototype.hasOwnProperty.call(changes ?? {}, 'selectionNotebook');
}

// 音标查失败也要把译文留下，并把失败交回来，不能当成「没有音标」悄悄写完。
export async function commitPassage({ notebook, source, translation, phoneticTask, stillThere }) {
  let phonetic = null;
  let phoneticError = null;
  try {
    phonetic = await phoneticTask;
  } catch (error) {
    const message = error instanceof Error ? error.message.trim() : '';
    phoneticError = message ? error : new Error('音标查询失败。');
  }
  if (!stillThere()) return { saved: false, phoneticError };
  const result = await notebook.add({ source, translation, phonetic });
  return { saved: true, result, phoneticError };
}

// 与密钥一样只放在这台浏览器的 local，不随 Chrome 账号同步（ADR 0001）。
export function createNotebookStore(storage) {
  async function read() {
    const stored = await storage.get(STORAGE_KEY);
    const value = stored[STORAGE_KEY];
    if (value == null) return [];
    if (!Array.isArray(value)) throw new Error('收藏本的存储不是清单。');
    return value.map(readEntry);
  }

  return {
    async list() {
      return (await read()).map((entry) => ({ ...entry }));
    },

    async find(source) {
      const key = passageKey(source);
      const found = (await read()).find((entry) => entry.source === key);
      return found ? { ...found } : null;
    },

    async add({ source, translation, phonetic = null }) {
      const key = passageKey(source);
      if (!key) throw new Error('没有可收藏的选区。');
      if (typeof translation !== 'string' || translation.length === 0) {
        throw new Error('没有译文，不能加入收藏本。');
      }
      const entries = await read();
      const existing = entries.find((entry) => entry.source === key);
      if (existing) return { added: false, entry: { ...existing } };
      const entry = { source: key, translation, phonetic: phoneticOf(phonetic) };
      await storage.set({ [STORAGE_KEY]: [entry, ...entries] });
      return { added: true, entry: { ...entry } };
    },

    async remove(source) {
      const key = passageKey(source);
      const entries = await read();
      const next = entries.filter((entry) => entry.source !== key);
      if (next.length === entries.length) return { removed: false };
      await storage.set({ [STORAGE_KEY]: next });
      return { removed: true };
    },
  };
}
