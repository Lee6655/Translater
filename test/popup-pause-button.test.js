import { test } from 'node:test';
import assert from 'node:assert/strict';

import { pauseButtonView, PAUSE_UNAVAILABLE_TEXT } from '../extension/popup/pause-button.js';

test('当前主机没暂停时，按钮写「暂停 主机」且可点', () => {
  assert.deepEqual(pauseButtonView('https://www.example.com/a?b=1', ['news.example.com']), {
    text: '暂停 www.example.com',
    disabled: false,
  });
});

test('当前主机已暂停时，按钮写「取消暂停 主机」且可点，带端口时连端口一起写', () => {
  assert.deepEqual(pauseButtonView('http://localhost:3000/', ['localhost:3000']), {
    text: '取消暂停 localhost:3000',
    disabled: false,
  });
});

test('取不到主机时（缺地址、chrome:// 页、新标签页、坏地址），按钮置灰并写明原因，文案不为空', () => {
  for (const url of [undefined, '', 'chrome://extensions/', 'chrome://newtab/', 'about:blank', 'file:///tmp/a.html', 'https://']) {
    assert.deepEqual(pauseButtonView(url, []), { text: PAUSE_UNAVAILABLE_TEXT, disabled: true }, String(url));
  }
  assert.notEqual(PAUSE_UNAVAILABLE_TEXT.trim(), '');
});
