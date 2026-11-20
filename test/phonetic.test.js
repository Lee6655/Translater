import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { arpabetToIpa, parsePhoneticDictionary, phoneticAtOverlayOpen, phoneticFor } from '../extension/src/core/phonetic.js';

const dict = new Map([
  ['summarize', '/ˈsʌmɚˌaɪz/'],
  ['ephemeral', '/ɪˈfɛmɚəl/'],
  ['well-known', '/ˈwɛlˈnoʊn/'],
]);

test('句子没有音标，即使里面有能查到的词', () => {
  assert.equal(phoneticFor('Please summarize the quarterly report before Friday.', dict), null);
  assert.equal(phoneticFor('ephemeral files', dict), null);
  assert.equal(phoneticFor('a\nb', dict), null);
  assert.equal(phoneticFor('a\tb', dict), null);
});

test('单词按去掉首尾空白和词缘标点后查询，不区分大小写', () => {
  assert.equal(phoneticFor('ephemeral', dict), '/ɪˈfɛmɚəl/');
  assert.equal(phoneticFor('  Ephemeral  ', dict), '/ɪˈfɛmɚəl/');
  assert.equal(phoneticFor('Summarize.', dict), '/ˈsʌmɚˌaɪz/');
  assert.equal(phoneticFor('well-known', dict), '/ˈwɛlˈnoʊn/');
});

test('词典里没有的单词没有音标', () => {
  assert.equal(phoneticFor('zzzzqqq', dict), null);
  assert.equal(phoneticFor('...', dict), null);
  assert.equal(phoneticFor('   ', dict), null);
});

test('美式音素转成音标时，重音标在音节起首', () => {
  assert.equal(arpabetToIpa('S AH1 M ER0 AY2 Z'), '/ˈsʌmɚˌaɪz/');
  assert.equal(arpabetToIpa('IH0 F EH1 M ER0 AH0 L'), '/ɪˈfɛmɚəl/');
  assert.equal(arpabetToIpa('W EH1 L N OW1 N'), '/ˈwɛlˈnoʊn/');
  assert.equal(arpabetToIpa('S K UW1 L'), '/ˈskul/');
  assert.equal(arpabetToIpa('B ER1 D'), '/ˈbɝd/');
  assert.throws(() => arpabetToIpa('QQ1'), /不认识的音素/);
});

const packagedDictionary = parsePhoneticDictionary(readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../extension/src/core/phonetic-data.txt'),
  'utf8',
));

test('ephemeral 从打包词典得到音标', () => {
  assert.equal(phoneticFor('ephemeral', packagedDictionary), '/ɪˈfɛmɚəl/');
});

test('Summarize 从打包词典得到音标，词尾句号不影响', () => {
  assert.equal(phoneticFor('Summarize', packagedDictionary), '/ˈsʌmɚˌaɪz/');
  assert.equal(phoneticFor('  Summarize.  ', packagedDictionary), '/ˈsʌmɚˌaɪz/');
});

test('widget 从打包词典得到音标', () => {
  assert.equal(phoneticFor('widget', packagedDictionary), '/ˈwɪdʒɪt/');
});

test('打包的词典给普通词音标，句子和没有的词不写，也不写暂无音标', () => {
  const dictionaryText = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../extension/src/core/phonetic-data.txt'),
    'utf8',
  );
  assert.equal(phoneticFor('well-known', packagedDictionary), '/ˈwɛlˈnoʊn/');
  assert.equal(phoneticFor('Please summarize the quarterly report before Friday.', packagedDictionary), null);
  assert.equal(phoneticFor('zzzzqqq', packagedDictionary), null);
  assert.equal(dictionaryText.includes('暂无音标'), false);
});

test('浮层一打开，单词已有音标；句子和词典没有的词不是查询失败', async () => {
  assert.equal(await phoneticAtOverlayOpen('ephemeral', async () => packagedDictionary), '/ɪˈfɛmɚəl/');
  assert.equal(await phoneticAtOverlayOpen('Summarize.', async () => packagedDictionary), '/ˈsʌmɚˌaɪz/');
  assert.equal(await phoneticAtOverlayOpen('zzzzqqq', async () => packagedDictionary), null);
  let asked = false;
  assert.equal(await phoneticAtOverlayOpen('Keep going.', async () => {
    asked = true;
    return packagedDictionary;
  }), null);
  assert.equal(asked, false);
});

test('词典没载入不能当成这个词没有音标', async () => {
  await assert.rejects(
    () => phoneticAtOverlayOpen('ephemeral', async () => {
      throw new Error('音标词典没有载入。');
    }),
    /音标词典没有载入/,
  );
});

test('音标词典文本按词读取，坏行要报出来', () => {
  const dictionary = parsePhoneticDictionary('# 注释\n\nephemeral\t/ɪˈfɛmɚəl/\n');
  assert.equal(phoneticFor('Ephemeral', dictionary), '/ɪˈfɛmɚəl/');
  assert.throws(() => parsePhoneticDictionary('ephemeral /ɪˈfɛmɚəl/'), /无法读取/);
});
