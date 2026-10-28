import { EngineError } from './engine.js';

const NOTHING_NEW = '没有需要翻译的新内容。';
const COUNT_MISMATCH = '服务商返回的译文条数与原文对不上，这一批没有插入译文。';
const NUMBERS_ONLY = /^[\p{Nd}\s.,:/-]+$/u;
const MAX_BATCH_BLOCKS = 20;
const MAX_BATCH_CHARS = 4000;
const MAX_IN_FLIGHT = 3;
// 后来出现的块先等这么久，把这段时间里陆续出现的块合成一次请求
const MERGE_MS = 300;

function outcome({ insert = [], remove = [], notice = null } = {}) {
  return { insert, remove, notice };
}

function worthSending(block) {
  if (block.region !== 'body') return false;
  const text = block.text.trim();
  return [...text].length >= 2 && !NUMBERS_ONLY.test(text);
}

// entries 是 [键, 原文]。每批最多 20 段或合计约 4000 个字符，先到哪个用哪个；一段本身超长时单独成一批。
function batchesOf(entries) {
  const batches = [];
  let batch = [];
  let chars = 0;
  for (const entry of entries) {
    const [, text] = entry;
    const full = batch.length === MAX_BATCH_BLOCKS || (batch.length > 0 && chars + text.length > MAX_BATCH_CHARS);
    if (full) {
      batches.push(batch);
      batch = [];
      chars = 0;
    }
    batch.push(entry);
    chars += text.length;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createPageSession({ engine, wait = sleep }) {
  // 块 id → 'pending'（已发出、未返回）| 'inserted'（已插入译文）| 'unchanged'（服务商原样返回，这一页记为处理过）
  const states = new Map();
  // 每次恢复加一；发出时记下的值对不上，说明这次结果已被恢复作废
  let generation = 0;
  // 原文、目标语言、根地址、模型名 → 译文的 Promise（在途的也复用）。只在这次页面的内存里，恢复也不清。
  const memory = new Map();
  // 「开着」时记下 { targetLanguage, provider }；关着是 null。只在这个会话里，刷新后的新会话从关着开始。
  let live = null;
  // 正在等待合并的后来块；没有在等时是 null
  let arriving = null;

  // 这一页所有动作共用的在途上限；有空位时当场发出，否则排队
  let inFlight = 0;
  const queued = [];

  const hasTranslation = () => [...states.values()].some((state) => state !== 'unchanged');

  function dispatch(batch) {
    inFlight += 1;
    const done = () => {
      inFlight -= 1;
      if (queued.length > 0) dispatch(queued.shift());
    };
    batch.send().then(done, done);
  }

  // entries 是 [记忆的键, 原文]；每段原文的译文 Promise 记进 memory，失败的从 memory 去掉，以后手动再译时还能重发。
  // 恢复时还在排队的批被丢弃：不发出，译文为 undefined，等它的调用已因恢复作废、不会读到。
  function request(entries, targetLanguage) {
    const texts = entries.map(([, text]) => text);
    const reply = new Promise((resolve, reject) => {
      const batch = {
        send() {
          const sent = engine.translate(texts, targetLanguage).then((translations) => {
            if (translations.length !== texts.length) throw new EngineError('bad-response', COUNT_MISMATCH);
            return translations;
          });
          sent.then(resolve, reject);
          return sent;
        },
        drop() {
          for (const [key] of entries) memory.delete(key);
          resolve(null);
        },
      };
      if (inFlight < MAX_IN_FLIGHT) dispatch(batch);
      else queued.push(batch);
    });
    entries.forEach(([key], index) => {
      const translation = reply.then((translations) => translations?.[index]);
      memory.set(key, translation);
      translation.catch(() => memory.delete(key));
    });
  }

  const unseen = (blocks) => blocks.filter((block) => worthSending(block) && !states.has(block.id));

  // 结果已被恢复作废时返回 null
  async function translateBlocks(fresh, { targetLanguage, provider }) {
    const startedIn = generation;
    const keyOf = (text) => JSON.stringify([text, targetLanguage, provider?.baseUrl, provider?.model]);
    const unsent = new Map();
    for (const block of fresh) {
      states.set(block.id, 'pending');
      const key = keyOf(block.text);
      if (!memory.has(key)) unsent.set(key, block.text);
    }
    for (const batch of batchesOf([...unsent])) request(batch, targetLanguage);

    const replies = await Promise.allSettled(fresh.map((block) => memory.get(keyOf(block.text))));
    const unexpected = replies.find((reply) => reply.status === 'rejected' && !(reply.reason instanceof EngineError));
    if (unexpected) throw unexpected.reason;
    if (startedIn !== generation) return null;

    const insert = [];
    let notice = null;
    fresh.forEach((block, index) => {
      const reply = replies[index];
      if (reply.status === 'rejected') {
        notice ??= reply.reason.message;
        states.delete(block.id);
      } else if (reply.value.trim() === block.text.trim()) {
        states.set(block.id, 'unchanged');
      } else {
        states.set(block.id, 'inserted');
        insert.push({ blockId: block.id, text: reply.value });
      }
    });
    // 有一批失败就停住：不再自动请求后来的块（否则失败的块会被当成新块重发），等使用者自己再点翻译
    if (notice) live = null;
    return { insert, notice };
  }

  async function translateBody(blocks, targetLanguage, provider) {
    live = { targetLanguage, provider };
    const fresh = unseen(blocks);
    if (fresh.length === 0) return outcome({ notice: NOTHING_NEW });
    const result = await translateBlocks(fresh, live);
    if (!result) return outcome();
    const { insert, notice } = result;
    return outcome({ insert, notice: notice ?? (insert.length > 0 ? null : NOTHING_NEW) });
  }

  // 页面上后来出现的块：只在「开着」时译，用开着时的目标语言、根地址和模型名
  // 等待期间再出现的块并进同一次请求，那些调用直接返回空结果。
  async function blocksAdded(blocks) {
    if (!live || unseen(blocks).length === 0) return outcome();
    if (arriving) {
      arriving.push(...blocks);
      return outcome();
    }
    const merged = [...blocks];
    arriving = merged;
    const startedIn = generation;
    await wait(MERGE_MS);
    if (arriving === merged) arriving = null;
    if (startedIn !== generation || !live) return outcome();
    const fresh = unseen([...new Map(merged.map((block) => [block.id, block])).values()]);
    if (fresh.length === 0) return outcome();
    return outcome((await translateBlocks(fresh, live)) ?? {});
  }

  function restore() {
    const remove = [...states].filter(([, state]) => state === 'inserted').map(([id]) => id);
    states.clear();
    generation += 1;
    live = null;
    arriving = null;
    for (const batch of queued.splice(0)) batch.drop();
    return outcome({ remove });
  }

  // 还在等译文也算「有译文」，这样按 Alt+A 能作废尚未返回的结果
  async function pressAltA(blocks, targetLanguage, provider) {
    return hasTranslation() ? restore() : translateBody(blocks, targetLanguage, provider);
  }

  return { translateBody, blocksAdded, restore, pressAltA };
}
