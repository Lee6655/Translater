import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isAllowed, LATER_CAPABILITIES } from '../extension/src/core/paywall.js';

test('付费壁放行划线翻译', () => {
  assert.equal(isAllowed('selection-translation'), true);
});

test('「以后」名单不含划词或划线，仍列出其余未做能力', () => {
  assert.equal(
    LATER_CAPABILITIES.some((item) => item.id === 'selection' || /划词|划线/.test(item.label)),
    false,
  );
  assert.deepEqual(
    LATER_CAPABILITIES.map((item) => item.id),
    ['pdf', 'ebook', 'video-subtitles', 'comics', 'images', 'hover', 'multi-device-sync'],
  );
  for (const item of LATER_CAPABILITIES) {
    assert.deepEqual(Object.keys(item).sort(), ['id', 'label']);
  }
});
