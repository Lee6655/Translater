import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// 没人回应（返回 false，且没有 sendResponse）时，Promise 版 sendMessage resolve 成 undefined。
// 返回 true 后再 sendResponse(value)，resolve 成 value。关掉端口是 reject，属于 04 号票。

export function installChromeMessages() {
  const listeners = [];
  const chrome = globalThis.chrome ??= {};
  const runtime = chrome.runtime ??= {};
  if (!runtime.id) runtime.id = 'extension-under-test';

  runtime.onMessage = {
    addListener(listener) {
      listeners.push(listener);
    },
    removeListener(listener) {
      const index = listeners.indexOf(listener);
      if (index !== -1) listeners.splice(index, 1);
    },
  };

  // sender.id 与 runtime.id 相同，background.js 才会接这条消息。
  runtime.sendMessage = (message) => new Promise((resolve) => {
    let settled = false;
    let keepOpen = false;
    const sendResponse = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const sender = { id: runtime.id };
    for (const listener of [...listeners]) {
      if (listener(message, sender, sendResponse) === true) keepOpen = true;
      if (settled) break;
    }
    if (!settled && !keepOpen) resolve(undefined);
  });
}

// 被 harness import 时不登记测试，避免测试再装一次 chrome、清掉后台监听。
const isThisFile = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;

if (isThisFile) {
  test('监听返回 false 且没有 sendResponse 时，sendMessage resolve 成 undefined', async () => {
    installChromeMessages();
    globalThis.chrome.runtime.onMessage.addListener(() => false);
    const reply = await globalThis.chrome.runtime.sendMessage({ type: 'translate-word' });
    assert.equal(reply, undefined);
  });

  test('监听返回 true 并 sendResponse 时，sendMessage resolve 成那个值', async () => {
    installChromeMessages();
    globalThis.chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      queueMicrotask(() => sendResponse({ ok: true, entry: '银行' }));
      return true;
    });
    const reply = await globalThis.chrome.runtime.sendMessage({ type: 'translate-word' });
    assert.deepEqual(reply, { ok: true, entry: '银行' });
  });
}
