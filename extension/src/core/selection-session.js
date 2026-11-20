import { EngineError } from './engine.js';
import { PAUSED_NOTICE, isPausedAt } from './pause.js';
import { isAllowed } from './paywall.js';
import { isSingleWord } from './selection-notebook.js';

const NUMBERS_ONLY = /^[\p{Nd}\s.,:/-]+$/u;
const MAX_CHARS = 2000;
const TOO_LONG_NOTICE = '选区太长，请缩短后再划线翻译。';
const NOT_ALLOWED = '划线翻译暂未开放。';

function view({ showDot = false, notice = null, overlay = null } = {}) {
  return { showDot, notice, overlay };
}

function worthTranslating(text) {
  return [...text].length >= 2 && !NUMBERS_ONLY.test(text);
}

export function createSelectionSession({ engine, pageUrl, settings }) {
  let showDot = false;
  let notice = null;
  let overlay = null;
  let selectedText = null;
  let requestId = 0;

  const snapshot = () => view({ showDot, notice, overlay });

  function clearDot() {
    showDot = false;
    selectedText = null;
  }

  function closeOverlay() {
    overlay = null;
    requestId += 1;
  }

  function release(selection) {
    notice = null;
    closeOverlay();
    clearDot();

    if (!settings.selectionTranslate) return snapshot();
    if (!selection || selection.inEditable || selection.discontinuous) return snapshot();

    const text = selection.text.trim();
    if (!text || !worthTranslating(text)) return snapshot();

    if ([...text].length > MAX_CHARS) {
      notice = TOO_LONG_NOTICE;
      return snapshot();
    }

    if (isPausedAt(pageUrl, settings.pausedHosts ?? [])) {
      notice = PAUSED_NOTICE;
      return snapshot();
    }

    if (!isAllowed('selection-translation')) {
      notice = NOT_ALLOWED;
      return snapshot();
    }

    showDot = true;
    selectedText = text;
    return snapshot();
  }

  async function translate() {
    if (!showDot || selectedText == null) return snapshot();
    if (overlay?.kind === 'loading') return snapshot();

    if (isPausedAt(pageUrl, settings.pausedHosts ?? [])) {
      notice = PAUSED_NOTICE;
      clearDot();
      return snapshot();
    }

    if (!isAllowed('selection-translation')) {
      notice = NOT_ALLOWED;
      clearDot();
      return snapshot();
    }

    const myId = ++requestId;
    const source = selectedText;
    showDot = false;
    notice = null;
    overlay = { kind: 'loading', text: null };

    try {
      if (isSingleWord(source)) {
        const entry = await engine.translateWord(source, settings.webTargetLanguage);
        if (myId !== requestId) return snapshot();
        overlay = { kind: 'translation', text: entry.concise, entry };
        return snapshot();
      }
      const [translation] = await engine.translate([source], settings.webTargetLanguage);
      if (myId !== requestId) return snapshot();
      overlay = { kind: 'translation', text: translation };
      return snapshot();
    } catch (error) {
      if (myId !== requestId) return snapshot();
      if (error instanceof EngineError) {
        overlay = { kind: 'failure', text: error.message };
        return snapshot();
      }
      throw error;
    }
  }

  function dismiss() {
    closeOverlay();
    notice = null;
    return snapshot();
  }

  function selectionChanged(selection) {
    if (selection) return release(selection);
    notice = null;
    closeOverlay();
    clearDot();
    return snapshot();
  }

  function scrolledOut() {
    if (overlay) return snapshot();
    notice = null;
    clearDot();
    return snapshot();
  }

  function pageGone() {
    notice = null;
    closeOverlay();
    clearDot();
    return snapshot();
  }

  return { release, translate, dismiss, selectionChanged, scrolledOut, pageGone, snapshot };
}
