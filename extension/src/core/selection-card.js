export const COPY_LABEL = '复制译文';
export const COPIED_LABEL = '已复制';
// 与 content/selection.js place() 四边留白相同。
export const VIEWPORT_MARGIN = 8;

// 左上角 = 起点 + 指针位移，再按 place() 的边距钳进视口。
// 卡片比视口还大时，与 place() 一样取 viewport - size - margin（可能小于 margin）。
export function clampCardDrag({ origin, delta, card, viewport, margin = VIEWPORT_MARGIN }) {
  return {
    left: clampAxis(origin.left + delta.x, card.width, viewport.width, margin),
    top: clampAxis(origin.top + delta.y, card.height, viewport.height, margin),
  };
}

function clampAxis(value, size, viewportSize, margin) {
  return Math.min(Math.max(value, margin), viewportSize - size - margin);
}

export function selectionCardParts({ kind, source }) {
  return {
    source,
    showCopy: kind === 'translation',
  };
}

// 有原因就交回浮层显示；没有可读原因的异常原样抛出，不吞掉。
export async function copyTranslation(text, writeText) {
  try {
    await writeText(text);
  } catch (error) {
    const message = error instanceof Error ? error.message.trim() : '';
    if (!message) throw error;
    return message;
  }
  return COPIED_LABEL;
}
