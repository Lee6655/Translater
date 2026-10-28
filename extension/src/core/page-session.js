import { EngineError } from './engine.js';

const NOTHING_NEW = '没有需要翻译的新内容。';
const COUNT_MISMATCH = '服务商返回的译文条数与原文对不上，这次没有插入译文。';
const NUMBERS_ONLY = /^[\p{Nd}\s.,:/-]+$/u;

function outcome({ insert = [], remove = [], notice = null } = {}) {
  return { insert, remove, notice };
}

// 正文翻译只要 'body'；整页翻译再加上页眉、页脚、导航和侧栏，'skip' 两种范围都不要
function worthSending(block, fullPage) {
  if (block.region === 'skip' || (!fullPage && block.region !== 'body')) return false;
  const text = block.text.trim();
  return [...text].length >= 2 && !NUMBERS_ONLY.test(text);
}

export function createPageSession({ engine }) {
  // 块 id → 'pending'（已发出、未返回）| 'inserted'（已插入译文）| 'unchanged'（服务商原样返回，这一页记为处理过）
  const states = new Map();
  // 每次恢复加一；发出时记下的值对不上，说明这次结果已被恢复作废
  let generation = 0;
  // 这一页按过 Alt+W（整页范围），之后既没恢复、那次整页翻译也没失败
  let fullPageRequested = false;
  // 'bilingual'（双语）| 'translation-only'（只显示译文）
  let displayMode = 'bilingual';

  const hasTranslation = () => [...states.values()].some((state) => state !== 'unchanged');

  async function translateBlocks(blocks, targetLanguage, fullPage) {
    const fresh = blocks.filter((block) => worthSending(block, fullPage) && !states.has(block.id));
    if (fresh.length === 0) return outcome({ notice: NOTHING_NEW });

    const startedIn = generation;
    for (const block of fresh) states.set(block.id, 'pending');
    // 没译成就当没发过；整页这次没补上，Alt+W 下次仍是补译而不是恢复
    const forget = () => {
      fresh.forEach((block) => states.delete(block.id));
      if (fullPage) fullPageRequested = false;
    };

    let translations;
    try {
      translations = await engine.translate(fresh.map((block) => block.text), targetLanguage);
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      if (startedIn !== generation) return outcome();
      forget();
      return outcome({ notice: error.message });
    }
    if (startedIn !== generation) return outcome();
    if (translations.length !== fresh.length) {
      forget();
      return outcome({ notice: COUNT_MISMATCH });
    }

    const insert = [];
    fresh.forEach((block, index) => {
      const text = translations[index];
      if (text.trim() === block.text.trim()) {
        states.set(block.id, 'unchanged');
      } else {
        states.set(block.id, 'inserted');
        insert.push({ blockId: block.id, text });
      }
    });
    return outcome({ insert, notice: insert.length > 0 ? null : NOTHING_NEW });
  }

  function translateBody(blocks, targetLanguage) {
    return translateBlocks(blocks, targetLanguage, false);
  }

  function restore() {
    const remove = [...states].filter(([, state]) => state === 'inserted').map(([id]) => id);
    states.clear();
    generation += 1;
    fullPageRequested = false;
    return outcome({ remove });
  }

  // 还在等译文也算「有译文」，这样按 Alt+A 能作废尚未返回的结果
  async function pressAltA(blocks, targetLanguage) {
    return hasTranslation() ? restore() : translateBody(blocks, targetLanguage);
  }

  // ADR 0004：没有译文时整页翻译；只有正文译文时补上缺的区域；整页已译时恢复
  async function pressAltW(blocks, targetLanguage) {
    if (hasTranslation() && fullPageRequested) return restore();
    fullPageRequested = true;
    return translateBlocks(blocks, targetLanguage, true);
  }

  function setDisplayMode(mode) {
    displayMode = mode;
  }

  // 只显示译文：已插入译文的块藏起原文；原样返回的块没有译文，原文照常显示
  function hiddenOriginals() {
    if (displayMode !== 'translation-only') return [];
    return [...states].filter(([, state]) => state === 'inserted').map(([id]) => id);
  }

  return { translateBody, restore, pressAltA, pressAltW, setDisplayMode, hiddenOriginals };
}
