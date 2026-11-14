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
