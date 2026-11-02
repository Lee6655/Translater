import { EngineError } from './engine.js';
import { PAUSED_NOTICE, isPausedAt } from './pause.js';
import { isAllowed } from './paywall.js';

const LANGUAGE_COMMANDS = new Map([
  ['zh', 'zh-Hans'],
  ['zht', 'zh-Hant'],
  ['en', 'en'],
  ['ja', 'ja'],
  ['ko', 'ko'],
  ['ru', 'ru'],
  ['fr', 'fr'],
  ['es', 'es'],
]);

const COMMAND_PATTERN = /^\/([a-z]+)(?:\s+|$)/i;
const SEGMENT_MARKER = ' //';
const TRIPLE_SPACE_MS = 400;

export function isInputShortcut(event) {
  return event.code === 'KeyI'
    && event.altKey
    && !event.shiftKey
    && !event.ctrlKey
    && !event.metaKey
    && !event.repeat
    && !event.isComposing;
}

export function createTripleSpace() {
  let times = [];
  return {
    press(key, time) {
      if (key == null) return false;
      if (key !== ' ') {
        times = [];
        return false;
      }
      const last = times.at(-1);
      if (last === undefined || time - last > TRIPLE_SPACE_MS) times = [time];
      else times = [...times, time];
      if (times.length < 3) return false;
      times = [];
      return true;
    },
  };
}

function readCommand(text, defaultLanguage) {
  const match = COMMAND_PATTERN.exec(text);
  const language = match && LANGUAGE_COMMANDS.get(match[1].toLowerCase());
  if (!language) return { targetLanguage: defaultLanguage, body: text };
  return { targetLanguage: language, body: text.slice(match[0].length) };
}

function splitAtMarker(body) {
  const index = body.indexOf(SEGMENT_MARKER);
  if (index === -1) return { kept: '', source: body };
  const end = index + SEGMENT_MARKER.length;
  return { kept: body.slice(0, end), source: body.slice(end) };
}

export async function translateInput({ readText, settings, engine, pageUrl }) {
  if (isPausedAt(pageUrl, settings.pausedHosts)) return { replacement: null, message: PAUSED_NOTICE };
  if (!isAllowed('input-translation')) return { replacement: null, message: '输入框翻译暂未开放。' };
  const original = readText();
  const { targetLanguage, body } = readCommand(original, settings.inputTargetLanguage);
  const { kept, source } = splitAtMarker(body);
  const sourceText = source.trim();
  if (!sourceText) return { replacement: null, message: '没有可翻译的文字。' };
  const leadingSpace = source.slice(0, source.indexOf(sourceText));
  let translation;
  try {
    [translation] = await engine.translate([sourceText], targetLanguage);
  } catch (error) {
    if (error instanceof EngineError) return { replacement: null, message: error.message };
    throw error;
  }
  if (readText() !== original) return { replacement: null, message: null };
  return { replacement: kept + leadingSpace + translation, message: null };
}
