import { EngineError } from './engine.js';
import { PAUSED_NOTICE, isPausedAt } from './pause.js';

const NOTHING_NEW = '没有需要翻译的新内容。';
const COUNT_MISMATCH = '服务商返回的译文条数与原文对不上，这次没有插入译文。';
const NUMBERS_ONLY = /^[\p{Nd}\s.,:/-]+$/u;

function outcome({ insert = [], remove = [], notice = null } = {}) {
  return { insert, remove, notice };
}

function worthSending(block) {
  if (block.region !== 'body') return false;
  const text = block.text.trim();
  return [...text].length >= 2 && !NUMBERS_ONLY.test(text);
}

// readPausedHosts 必须是同步的：发出前若先等一拍，连按 Alt+A 时第二下看不到「还在等译文」。
export function createPageSession({ engine, pageUrl, readPausedHosts = () => [] }) {
  // 块 id → 'pending'（已发出、未返回）| 'inserted'（已插入译文）| 'unchanged'（服务商原样返回，这一页记为处理过）
  const states = new Map();
  // 每次恢复加一；发出时记下的值对不上，说明这次结果已被恢复作废
  let generation = 0;

  const hasTranslation = () => [...states.values()].some((state) => state !== 'unchanged');

  // 凡是要向引擎要译文的动作都先过这一关
  const paused = () => isPausedAt(pageUrl, readPausedHosts());

  async function translateBody(blocks, targetLanguage) {
    if (paused()) return outcome({ notice: PAUSED_NOTICE });
    const fresh = blocks.filter((block) => worthSending(block) && !states.has(block.id));
    if (fresh.length === 0) return outcome({ notice: NOTHING_NEW });

    const startedIn = generation;
    for (const block of fresh) states.set(block.id, 'pending');
    const forget = () => fresh.forEach((block) => states.delete(block.id));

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

  function restore() {
    const remove = [...states].filter(([, state]) => state === 'inserted').map(([id]) => id);
    states.clear();
    generation += 1;
    return outcome({ remove });
  }

  // 还在等译文也算「有译文」，这样按 Alt+A 能作废尚未返回的结果
  async function pressAltA(blocks, targetLanguage) {
    return hasTranslation() ? restore() : translateBody(blocks, targetLanguage);
  }

  return { translateBody, restore, pressAltA };
}
