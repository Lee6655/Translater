import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createEngine } from '../extension/src/core/engine.js';
import { normalizeSettings } from '../extension/src/core/settings.js';
import {
  parseWordTranslation,
  wordCardId,
  wordCardView,
  wordTranslationText,
} from '../extension/src/core/word-card.js';

const KEY = 'sk-0123456789abcdef0123456789abcdef';

const bank = {
  concise: '河岸',
  senses: [
    { pos: 'n', mark: 'n.', zh: ['银行', '河岸'], en: ['a business that keeps money', 'the land along a river'] },
    { pos: 'v', mark: 'v.', zh: ['把钱存进银行'], en: ['to put money into a bank'] },
  ],
};

test('没选过或写了不认识的版式时，用大字译文、词典在下', () => {
  assert.equal(wordCardId(undefined), 'concise');
  assert.equal(wordCardId('nope'), 'concise');
  assert.equal(normalizeSettings({}).wordCard, 'concise');
  assert.equal(normalizeSettings({ wordCard: 'gloss' }).wordCard, 'gloss');
  assert.equal(normalizeSettings({ wordCard: 'columns' }).wordCard, 'columns');
  assert.equal(normalizeSettings({ wordCard: 'poster' }).wordCard, 'concise');
});

test('词典对象、围栏、旧的一句译文都能读成单词条目', () => {
  assert.deepEqual(parseWordTranslation(JSON.stringify({
    concise: ' 河岸 ',
    senses: [
      { pos: 'noun', zh: ['银行', '河岸'], en: ['a bank', 'a river bank'] },
      { pos: 'n', zh: ['库存'] },
      { pos: 'verb', en: ['to bank money'], zh: ['把钱存进银行'] },
      { pos: 'prep', zh: ['不收'] },
    ],
  })), {
    concise: '河岸',
    senses: [
      { pos: 'n', mark: 'n.', zh: ['银行', '河岸', '库存'], en: ['a bank', 'a river bank'] },
      { pos: 'v', mark: 'v.', zh: ['把钱存进银行'], en: ['to bank money'] },
    ],
  });
  assert.deepEqual(parseWordTranslation('```json\n{"concise":"短暂的","senses":[]}\n```'), {
    concise: '短暂的',
    senses: [],
  });
  assert.deepEqual(parseWordTranslation('["短暂的"]'), { concise: '短暂的', senses: [] });
  assert.deepEqual(parseWordTranslation('短暂的'), { concise: '短暂的', senses: [] });
  assert.equal(parseWordTranslation('{'), null);
});

test('三种版式放的字不同，中文记号用词性缩写', () => {
  const gloss = wordCardView({ card: 'gloss', entry: bank });
  assert.equal(gloss.showHero, false);
  assert.equal(gloss.wide, false);
  assert.deepEqual(gloss.sections.map((section) => [section.mark, section.zh]), [
    ['n.', '银行；河岸'],
    ['v.', '把钱存进银行'],
  ]);
  assert.equal(wordTranslationText(gloss), '银行；河岸\n把钱存进银行');

  const concise = wordCardView({ card: 'concise', entry: bank });
  assert.equal(concise.showHero, true);
  assert.equal(concise.concise, '河岸');
  assert.equal(wordTranslationText(concise), '河岸');

  const columns = wordCardView({ card: 'columns', entry: bank, activePos: 'v' });
  assert.equal(columns.wide, true);
  assert.equal(columns.showCaption, true);
  assert.equal(columns.activePos, 'v');
  assert.deepEqual(columns.sections[0].pairs, [{ zh: '把钱存进银行', en: 'to put money into a bank' }]);
  assert.equal(wordTranslationText(columns), '把钱存进银行');
});

test('没有义项时，义项版式和对照版式仍画出简洁译文', () => {
  const entry = { concise: '短暂的', senses: [] };
  assert.equal(wordCardView({ card: 'gloss', entry }).sections[0].zh, '短暂的');
  assert.equal(wordCardView({ card: 'concise', entry }).sections.length, 0);
  assert.equal(wordCardView({ card: 'columns', entry }).sections[0].pairs[0].zh, '短暂的');
});

test('一个单词向服务商要词典对象，不走整段译文那条提示', async () => {
  let body;
  const fetch = async (_url, init) => {
    body = JSON.parse(init.body);
    return Response.json({
      choices: [{ message: { content: JSON.stringify({ concise: '河岸', senses: [] }) } }],
    });
  };
  const engine = createEngine({ baseUrl: 'https://api.deepseek.com', apiKey: KEY, model: 'deepseek-flash', provider: 'deepseek', fetch });
  const entry = await engine.translateWord('bank', 'zh-Hans');
  assert.deepEqual(entry, { concise: '河岸', senses: [] });
  assert.match(body.messages[0].content, /bilingual dictionary/);
  assert.equal(body.messages[1].content, JSON.stringify('bank'));
  assert.equal(body.thinking.type, 'disabled');
});
