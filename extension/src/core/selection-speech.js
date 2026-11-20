// 去掉空白、数字、标点和符号之后，还剩至少一个字母，且每个都是 A–Z。
export function canSpeak(text) {
  const rest = [...text].filter((ch) => !/[\s\p{N}\p{P}\p{S}]/u.test(ch));
  return rest.length > 0 && rest.every((ch) => /[A-Za-z]/.test(ch));
}

// macOS 搞笑/变声语音。按名字排除，不靠列表顺序。
const NOVELTY_VOICE_NAMES = new Set([
  'Albert',
  'Bad News',
  'Bahh',
  'Bells',
  'Boing',
  'Bubbles',
  'Cellos',
  'Deranged',
  'Good News',
  'Hysterical',
  'Jester',
  'Junior',
  'Organ',
  'Superstar',
  'Trinoids',
  'Whisper',
  'Zarvox',
  'Wobble',
  'Pipe Organ',
]);

export function pickLocalEnglishVoice(voices) {
  const local = voices.filter((voice) => voice.localService && /^en([_-]|$)/i.test(voice.lang ?? ''));
  const normal = local.filter((voice) => !NOVELTY_VOICE_NAMES.has(voice.name));
  const candidates = normal.length > 0 ? normal : local;
  const marked = voices.find((voice) => voice.default);
  if (marked && candidates.includes(marked)) return marked;
  const samantha = candidates.find((voice) => voice.name === 'Samantha');
  if (samantha) return samantha;
  const alex = candidates.find((voice) => voice.name === 'Alex');
  if (alex) return alex;
  return candidates[0] ?? null;
}

// 优先远程 Google 英语；没有时退回本机英语。
export function pickRemoteGoogleOrLocalEnglishVoice(voices) {
  const remote = voices.filter(
    (voice) =>
      voice.localService === false &&
      /^en([_-]|$)/i.test(voice.lang ?? '') &&
      /^google\b/i.test(voice.name ?? ''),
  );
  const american = remote.filter((voice) => /^en[_-]US$/i.test(voice.lang ?? ''));
  if (american.length > 0) return american.find((voice) => voice.default) ?? american[0];
  if (remote.length > 0) return remote[0];
  return pickLocalEnglishVoice(voices);
}

export const SPEAK_LABEL = '朗读';
export const STOP_LABEL = '停止';
export const NOT_ENGLISH_TITLE = '这段不是英文';
export const UNSPOKEN = '这段读不出来。';

export function speakButton({ source, phase }) {
  const enabled = canSpeak(source);
  const active = phase === 'pending' || phase === 'speaking';
  return {
    label: active ? STOP_LABEL : SPEAK_LABEL,
    enabled,
    title: enabled ? '' : NOT_ENGLISH_TITLE,
  };
}

export const SPEAK_SOURCE_LABEL = '朗读原文';
export const SPEAK_TRANSLATION_LABEL = '朗读译文';
export const SOURCE_SPEECH_LANG = 'en-US';
export const TRANSLATION_SPEECH_LANG = 'zh-CN';

export function speechLangFor(block) {
  return block === 'translation' ? TRANSLATION_SPEECH_LANG : SOURCE_SPEECH_LANG;
}

// 同一块再点一次是停。点另一块就改读那一块。
export function nextSpeech(current, block) {
  return current === block ? null : block;
}

function guardSpeechCallback(fn) {
  if (typeof fn !== 'function') return undefined;
  return (event) => {
    try {
      fn(event);
    } catch {
      // 朗读结束或失败的回调不再向外抛。
    }
  };
}

// 名单经常晚一步才到。已经有就直接用，否则等到 voiceschanged 或超时。
export function voicesReady(synth, timeoutMs = 1200) {
  if (!synth || typeof synth.getVoices !== 'function') return Promise.resolve([]);
  const current = synth.getVoices();
  if (current.length > 0) return Promise.resolve(current);
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.('voiceschanged', finish);
    setTimeout(finish, timeoutMs);
  });
}

// 英文给了名单就必须写上挑中的 voice，不能只设 lang 交给系统默认。中文只设 lang。
// 缺能力、英文名单里没有可用语音、或抛错时返回 ok: false，不抛。
export function speakBlock({ synth, Utterance, text, lang, voices, onend, onerror }) {
  if (!synth || typeof synth.cancel !== 'function' || typeof synth.speak !== 'function' || typeof Utterance !== 'function') {
    return { ok: false };
  }
  try {
    let voice = null;
    if (/^en([_-]|$)/i.test(lang ?? '') && Array.isArray(voices)) {
      voice = pickRemoteGoogleOrLocalEnglishVoice(voices);
      if (!voice) return { ok: false };
    }
    const utter = new Utterance(text);
    utter.lang = voice ? (voice.lang || lang) : lang;
    if (voice) utter.voice = voice;
    utter.onend = guardSpeechCallback(onend);
    utter.onerror = guardSpeechCallback(onerror);
    synth.cancel();
    synth.speak(utter);
    return { ok: true, utterance: utter };
  } catch {
    return { ok: false };
  }
}

export function stopSpeaking(synth) {
  try {
    synth?.cancel?.();
  } catch {
    // 停不掉也不抛。
  }
}
