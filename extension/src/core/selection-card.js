export const COPY_LABEL = '复制译文';
export const COPY_SOURCE_LABEL = '复制原文';
export const COPIED_LABEL = '已复制';
export const ADD_LABEL = '加入收藏本';
export const SAVED_LABEL = '已在收藏本';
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

export function notePhonetic(mark, phonetic, samePassage) {
  if (!samePassage) return mark;
  return { ...mark, phonetic: phonetic ?? null };
}

// hidden：失败，不放星。locked：还在翻译，看得见但不能加入。add：空心星。saved：实心星。
export function selectionStar({ kind, saved }) {
  if (kind === 'failure') return 'hidden';
  if (kind !== 'translation') return 'locked';
  return saved ? 'saved' : 'add';
}

// ready：能点。locked：看得见但不能点。hidden：不显示。
// 源文行只要浮层在就是 ready。译文行与星标同一套：翻译中 locked，失败 hidden，成功 ready。
export function selectionToolRow(block, kind) {
  if (block === 'source') return 'ready';
  const mode = selectionStar({ kind, saved: false });
  if (mode === 'hidden') return 'hidden';
  if (mode === 'locked') return 'locked';
  return 'ready';
}

export function textForCopy(block, { source, translation }) {
  return block === 'translation' ? (translation ?? '') : (source ?? '');
}

export function selectionCardParts({ kind, source, phonetic = null, translation = null, saved = false }) {
  const success = kind === 'translation';
  return {
    source,
    phonetic,
    translation: success ? translation : null,
    showCopy: success,
    showAdd: success && !saved,
    showSaved: success && saved,
  };
}

const SELECTABLE_TEXT = new Set(['source', 'translation', 'failure', 'copy-note', 'headword', 'meta', 'en']);

// path 从指针下的节点向外，每项 { tag, classes }。
// drag：标题栏拖动。select：正文可划选。inert：按钮或留白，按下不改页面选区。
export function overlayPointerIntent(path) {
  let titleBar = false;
  let selectableText = false;
  for (const node of path) {
    if (node.tag === 'button') return 'inert';
    for (const name of node.classes ?? []) {
      if (name === 'bar') titleBar = true;
      if (SELECTABLE_TEXT.has(name)) selectableText = true;
    }
  }
  if (titleBar) return 'drag';
  if (selectableText) return 'select';
  return 'inert';
}

// 闭合阴影的 parentNode 到阴影根为止，再经 host 才到浮层宿主。
export function nodeInsideOverlay(node, host) {
  let current = node;
  while (current) {
    if (current === host) return true;
    current = current.parentNode ?? current.host ?? null;
  }
  return false;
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

// 浮层按钮用这一层：没有可读原因时交给调用方当没复制成，不再变成未处理的拒绝。
export async function copyBlock(text, writeText) {
  try {
    return await copyTranslation(text, writeText);
  } catch {
    return null;
  }
}
