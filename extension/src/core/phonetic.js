import { isSingleWord, passageKey } from './selection-notebook.js';

const PHONE = {
  AA: 'ɑ',
  AE: 'æ',
  AH: 'ʌ',
  AO: 'ɔ',
  AW: 'aʊ',
  AY: 'aɪ',
  B: 'b',
  CH: 'tʃ',
  D: 'd',
  DH: 'ð',
  EH: 'ɛ',
  ER: 'ɝ',
  EY: 'eɪ',
  F: 'f',
  G: 'ɡ',
  HH: 'h',
  IH: 'ɪ',
  IY: 'i',
  JH: 'dʒ',
  K: 'k',
  L: 'l',
  M: 'm',
  N: 'n',
  NG: 'ŋ',
  OW: 'oʊ',
  OY: 'ɔɪ',
  P: 'p',
  R: 'ɹ',
  S: 's',
  SH: 'ʃ',
  T: 't',
  TH: 'θ',
  UH: 'ʊ',
  UW: 'u',
  V: 'v',
  W: 'w',
  Y: 'j',
  Z: 'z',
  ZH: 'ʒ',
};

const VOWEL = new Set(['AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW']);

const ONSETS = new Set([
  'p', 'b', 't', 'd', 'k', 'ɡ', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h', 'tʃ', 'dʒ', 'm', 'n', 'l', 'ɹ', 'w', 'j',
  'pl', 'pɹ', 'bl', 'bɹ', 'tɹ', 'tw', 'dɹ', 'dw', 'kl', 'kɹ', 'kw', 'ɡl', 'ɡɹ', 'fl', 'fɹ',
  'θɹ', 'ʃɹ', 'sp', 'st', 'sk', 'sm', 'sn', 'sl', 'sw',
  'spɹ', 'stɹ', 'skɹ', 'spl', 'skw',
]);

function onsetStart(consonants) {
  for (let index = 0; index < consonants.length; index += 1) {
    if (ONSETS.has(consonants.slice(index).join(''))) return index;
  }
  return consonants.length;
}

export function arpabetToIpa(pronunciation) {
  const phones = String(pronunciation).trim().split(/\s+/);
  const tokens = [];
  let consonants = [];

  function flush(stress) {
    if (stress) {
      const start = onsetStart(consonants);
      tokens.push(...consonants.slice(0, start), stress, ...consonants.slice(start));
    } else {
      tokens.push(...consonants);
    }
    consonants = [];
  }

  for (const raw of phones) {
    if (!raw) throw new Error('不认识的音素');
    const marked = raw.match(/^([A-Z]+)([012])$/);
    const name = marked ? marked[1] : raw;
    if (!PHONE[name]) throw new Error(`不认识的音素 ${raw}`);
    if (VOWEL.has(name)) {
      if (!marked) throw new Error(`元音缺少重音 ${raw}`);
      const stressDigit = marked[2];
      let ipa = PHONE[name];
      if (name === 'AH' && stressDigit === '0') ipa = 'ə';
      if (name === 'ER' && stressDigit === '0') ipa = 'ɚ';
      const stress = stressDigit === '1' ? 'ˈ' : stressDigit === '2' ? 'ˌ' : '';
      flush(stress);
      tokens.push(ipa);
    } else {
      if (marked) throw new Error(`辅音不该有重音 ${raw}`);
      consonants.push(PHONE[name]);
    }
  }
  tokens.push(...consonants);
  return `/${tokens.join('')}/`;
}

export function parsePhoneticDictionary(text) {
  const dictionary = new Map();
  const lines = String(text).split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.startsWith('#')) continue;
    const tab = line.indexOf('\t');
    if (tab <= 0 || tab === line.length - 1) throw new Error(`音标词典第 ${index + 1} 行无法读取。`);
    dictionary.set(line.slice(0, tab), line.slice(tab + 1));
  }
  return dictionary;
}

function dictionaryKey(text) {
  const key = passageKey(text);
  if (!isSingleWord(key)) return null;
  const stripped = key.replace(/^[^\p{L}\p{N}'-]+/u, '').replace(/[^\p{L}\p{N}'-]+$/u, '').toLowerCase();
  if (!stripped || /\s/u.test(stripped)) return null;
  return stripped;
}

export function phoneticFor(text, dictionary) {
  const key = dictionaryKey(text);
  if (!key) return null;
  return dictionary.get(key) ?? null;
}

// 句子直接是 null，不读词典。词典没有这个词也是 null。词典本身读失败要抛出去，不能变成 null。
export async function phoneticAtOverlayOpen(source, readDictionary) {
  if (!isSingleWord(passageKey(source))) return null;
  return phoneticFor(source, await readDictionary());
}
