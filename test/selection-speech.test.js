import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  canSpeak,
  pickLocalEnglishVoice,
  pickRemoteGoogleOrLocalEnglishVoice,
  speakButton,
  SPEAK_LABEL,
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
