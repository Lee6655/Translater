import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  canSpeak,
  nextSpeech,
  pickLocalEnglishVoice,
  pickRemoteGoogleOrLocalEnglishVoice,
  speakBlock,
  speakButton,
  speechLangFor,
  stopSpeaking,
  voicesReady,
  SPEAK_LABEL,
  SPEAK_SOURCE_LABEL,
  SPEAK_TRANSLATION_LABEL,
  STOP_LABEL,
  NOT_ENGLISH_TITLE,
  UNSPOKEN,
} from '../extension/src/core/selection-speech.js';

test('去掉空白、数字和标点后只剩 A–Z，才能朗读', () => {
  assert.equal(canSpeak("it's fine"), true);
  assert.equal(canSpeak('Hello'), true);
  assert.equal(canSpeak('Bonjour'), true);
  assert.equal(canSpeak('C++'), true);
  assert.equal(canSpeak('你好'), false);
  assert.equal(canSpeak('Hello 世界'), false);
  assert.equal(canSpeak('café'), false);
  assert.equal(canSpeak('Привет'), false);
  assert.equal(canSpeak('こんにちは'), false);
  assert.equal(canSpeak('안녕'), false);
  assert.equal(canSpeak('100%'), false);
  assert.equal(canSpeak('??'), false);
});

test('跳过变声语音，优先正常的本机英语', () => {
  const albert = { name: 'Albert', lang: 'en-US', localService: true, default: false };
  const samantha = { name: 'Samantha', lang: 'en-US', localService: true, default: false };
  const alex = { name: 'Alex', lang: 'en-US', localService: true, default: false };
  const alexDefault = { name: 'Alex', lang: 'en-US', localService: true, default: true };
  const samanthaDefault = { name: 'Samantha', lang: 'en-US', localService: true, default: true };
  const google = { name: 'Google US English', lang: 'en-US', localService: false, default: true };
  const tingting = { name: 'Ting-Ting', lang: 'zh-CN', localService: true, default: true };
  const daniel = { name: 'Daniel', lang: 'en-GB', localService: true, default: true };
  const fred = { name: 'Fred', lang: 'en-US', localService: true, default: false };
  const bahh = { name: 'Bahh', lang: 'en-US', localService: true, default: true };

  assert.equal(pickLocalEnglishVoice([albert, samantha]), samantha);
  assert.equal(pickLocalEnglishVoice([albert, alex]), alex);
  assert.equal(pickLocalEnglishVoice([albert, alex, samantha]), samantha);
  assert.equal(pickLocalEnglishVoice([albert, alexDefault, samantha]), alexDefault);
  assert.equal(pickLocalEnglishVoice([albert, samanthaDefault]), samanthaDefault);
  assert.equal(pickLocalEnglishVoice([tingting, albert, samantha]), samantha);
  assert.equal(pickLocalEnglishVoice([google, samantha]), samantha);
  assert.equal(pickLocalEnglishVoice([google, albert]), albert);
  assert.equal(pickLocalEnglishVoice([google, tingting]), null);
  assert.equal(pickLocalEnglishVoice([]), null);
  assert.equal(pickLocalEnglishVoice([albert, samantha, daniel]), daniel);
  assert.equal(pickLocalEnglishVoice([albert, bahh]), bahh);
  assert.equal(pickLocalEnglishVoice([albert, fred]), fred);

  for (const name of [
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
  ]) {
    const novelty = { name, lang: 'en-US', localService: true, default: true };
    assert.equal(pickLocalEnglishVoice([novelty, samantha]), samantha, name);
  }
});

test('优先远程 Google 英语，没有时退回本机英语', () => {
  const googleUs = { name: 'Google US English', lang: 'en-US', localService: false, default: false };
  const googleUsDefault = { name: 'Google US English', lang: 'en-US', localService: false, default: true };
  const listedFirst = { name: 'Google Zebra', lang: 'en-US', localService: false, default: false };
  const listedSecond = { name: 'Google US English', lang: 'en-US', localService: false, default: false };
  const googleUsUnderscore = { name: 'Google US English', lang: 'en_US', localService: false, default: false };
  const googleGb = { name: 'Google UK English Female', lang: 'en-GB', localService: false, default: true };
  const googleGbFirst = { name: 'Google UK English Male', lang: 'en-GB', localService: false, default: false };
  const googleZh = { name: 'Google 普通话', lang: 'zh-CN', localService: false, default: true };
  const googleDe = { name: 'Google Deutsch', lang: 'de-DE', localService: false, default: true };
  const remoteOther = { name: 'Microsoft Aria', lang: 'en-US', localService: false, default: true };
  const samantha = { name: 'Samantha', lang: 'en-US', localService: true, default: true };
  const albert = { name: 'Albert', lang: 'en-US', localService: true, default: true };

  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([samantha, googleUs]), googleUs);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleGb, googleUs]), googleUs);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleUs, googleUsDefault]), googleUsDefault);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([listedFirst, listedSecond]), listedFirst);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleGb, googleUsUnderscore]), googleUsUnderscore);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleGbFirst, googleGb, samantha]), googleGbFirst);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([albert, samantha]), samantha);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleZh, samantha]), samantha);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleDe, albert, samantha]), samantha);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleZh, remoteOther, samantha]), samantha);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([googleZh, googleDe]), null);
  assert.equal(pickRemoteGoogleOrLocalEnglishVoice([]), null);
});

test('能朗读时按钮是朗读或停止，不能朗读时变灰', () => {
  assert.equal(SPEAK_LABEL, '朗读');
  assert.equal(STOP_LABEL, '停止');
  assert.equal(NOT_ENGLISH_TITLE, '这段不是英文');
  assert.equal(UNSPOKEN, '这段读不出来。');
  assert.deepEqual(speakButton({ source: 'Hello', phase: 'idle' }), {
    label: '朗读',
    enabled: true,
    title: '',
  });
  assert.deepEqual(speakButton({ source: 'Hello', phase: 'pending' }), {
    label: '停止',
    enabled: true,
    title: '',
  });
  assert.deepEqual(speakButton({ source: 'Hello', phase: 'speaking' }), {
    label: '停止',
    enabled: true,
    title: '',
  });
  assert.deepEqual(speakButton({ source: '你好', phase: 'idle' }), {
    label: '朗读',
    enabled: false,
    title: '这段不是英文',
  });
});

test('朗读把这一块的文本和语言交给 speechSynthesis，再点一次停止', () => {
  assert.equal(SPEAK_SOURCE_LABEL, '朗读原文');
  assert.equal(SPEAK_TRANSLATION_LABEL, '朗读译文');
  assert.equal(speechLangFor('source'), 'en-US');
  assert.equal(speechLangFor('translation'), 'zh-CN');
  assert.equal(nextSpeech(null, 'source'), 'source');
  assert.equal(nextSpeech('source', 'source'), null);
  assert.equal(nextSpeech('source', 'translation'), 'translation');

  const spoken = [];
  const order = [];
  class FakeUtterance {
    constructor(text) {
      this.text = text;
      this.lang = '';
    }
  }
  const synth = {
    cancel() {
      order.push('cancel');
    },
    speak(utter) {
      order.push('speak');
      spoken.push({ text: utter.text, lang: utter.lang });
    },
  };
  const source = speakBlock({
    synth,
    Utterance: FakeUtterance,
    text: 'Deep Seek',
    lang: speechLangFor('source'),
  });
  const translation = speakBlock({
    synth,
    Utterance: FakeUtterance,
    text: '深度求索',
    lang: speechLangFor('translation'),
  });
  assert.equal(source.ok, true);
  assert.equal(translation.ok, true);
  assert.deepEqual(spoken, [
    { text: 'Deep Seek', lang: 'en-US' },
    { text: '深度求索', lang: 'zh-CN' },
  ]);
  assert.deepEqual(order, ['cancel', 'speak', 'cancel', 'speak']);

  assert.equal(speakBlock({ synth: undefined, Utterance: FakeUtterance, text: 'Deep Seek', lang: 'en-US' }).ok, false);
  assert.equal(speakBlock({
    synth: { cancel() { throw new Error('不能停'); }, speak() {} },
    Utterance: FakeUtterance,
    text: 'Deep Seek',
    lang: 'en-US',
  }).ok, false);
  assert.equal(speakBlock({
    synth,
    Utterance: class {
      constructor() {
        throw new Error('没有朗读');
      }
    },
    text: 'Deep Seek',
    lang: 'en-US',
  }).ok, false);
  assert.doesNotThrow(() => stopSpeaking(undefined));
  assert.doesNotThrow(() => stopSpeaking({ cancel() { throw new Error('不能停'); } }));

  let utter;
  const quiet = speakBlock({
    synth: {
      cancel() {},
      speak(value) {
        utter = value;
      },
    },
    Utterance: FakeUtterance,
    text: 'Deep Seek',
    lang: 'en-US',
    onend() {
      throw new Error('结束回调');
    },
    onerror() {
      throw new Error('失败回调');
    },
  });
  assert.equal(quiet.ok, true);
  assert.doesNotThrow(() => utter.onend());
  assert.doesNotThrow(() => utter.onerror());
});

test('英文朗读必须用挑中的语音，不能只设 lang 交给系统默认', () => {
  const albert = { name: 'Albert', lang: 'en-US', localService: true, default: true };
  const googleUs = { name: 'Google US English', lang: 'en-US', localService: false, default: false };
  const googleUsUnderscore = { name: 'Google US English', lang: 'en_US', localService: false, default: false };
  const samantha = { name: 'Samantha', lang: 'en-US', localService: true, default: false };
  const spoken = [];
  class FakeUtterance {
    constructor(text) {
      this.text = text;
    }
  }
  const synth = {
    cancel() {},
    speak(utter) {
      spoken.push(utter);
    },
  };
  const english = speakBlock({
    synth,
    Utterance: FakeUtterance,
    text: 'Deep Seek',
    lang: speechLangFor('source'),
    voices: [albert, googleUs],
  });
  assert.equal(english.ok, true);
  assert.equal(spoken[0].voice, googleUs);
  assert.equal(spoken[0].lang, googleUs.lang);
  assert.notEqual(spoken[0].voice, albert);

  spoken.length = 0;
  const underscore = speakBlock({
    synth,
    Utterance: FakeUtterance,
    text: 'Deep Seek',
    lang: 'en-US',
    voices: [albert, googleUsUnderscore],
  });
  assert.equal(underscore.ok, true);
  assert.equal(spoken[0].voice, googleUsUnderscore);
  assert.equal(spoken[0].lang, 'en_US');

  spoken.length = 0;
  const local = speakBlock({
    synth,
    Utterance: FakeUtterance,
    text: 'Deep Seek',
    lang: 'en-US',
    voices: [albert, samantha],
  });
  assert.equal(local.ok, true);
  assert.equal(spoken[0].voice, samantha);

  let speaks = 0;
  assert.equal(speakBlock({
    synth: {
      cancel() {},
      speak() {
        speaks += 1;
      },
    },
    Utterance: FakeUtterance,
    text: 'Deep Seek',
    lang: 'en-US',
    voices: [],
  }).ok, false);
  assert.equal(speaks, 0);

  spoken.length = 0;
  const chinese = speakBlock({
    synth,
    Utterance: FakeUtterance,
    text: '深度求索',
    lang: speechLangFor('translation'),
    voices: [albert, googleUs],
  });
  assert.equal(chinese.ok, true);
  assert.equal(spoken[0].text, '深度求索');
  assert.equal(spoken[0].lang, 'zh-CN');
  assert.equal(spoken[0].voice, undefined);
});

test('语音名单空着就等 voiceschanged，已经有名单就直接用', async () => {
  const ready = [{ name: 'Google US English', lang: 'en-US', localService: false, default: false }];
  assert.deepEqual(await voicesReady({ getVoices: () => ready }), ready);
  assert.deepEqual(await voicesReady(undefined), []);

  let list = [];
  let listener = null;
  const pending = voicesReady({
    getVoices: () => list,
    addEventListener(_type, fn) {
      listener = fn;
    },
    removeEventListener() {
      listener = null;
    },
  }, 1000);
  list = ready;
  listener();
  assert.deepEqual(await pending, ready);
  assert.equal(listener, null);

  assert.deepEqual(await voicesReady({
    getVoices: () => [],
    addEventListener() {},
    removeEventListener() {},
  }, 0), []);
});
