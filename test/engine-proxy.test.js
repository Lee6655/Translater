import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineError } from '../extension/src/core/engine.js';
import { createSelectionSession } from '../extension/src/core/selection-session.js';
import { DEFAULT_SETTINGS } from '../extension/src/core/settings.js';
import { createEngineProxy } from '../extension/src/content/engine-proxy.js';

// 后台没有登记这种消息、没人回应时，Chrome 的 Promise 版 sendMessage 交回 undefined，不是拒绝。
function backgroundWithoutReply() {
  const sent = [];
  globalThis.chrome = {
    runtime: {
      async sendMessage(message) {
        sent.push(message.type);
        return undefined;
      },
    },
  };
  return sent;
}

function selectionSession() {
  return createSelectionSession({
    engine: createEngineProxy(),
    pageUrl: 'https://www.example.com/article',
    settings: { ...DEFAULT_SETTINGS },
  });
}

const NO_REPLY_FAILURE = {
  kind: 'failure',
  text: '扩展后台没有回应，请在扩展管理页重新加载扩展并刷新本页后再试。',
};

function assertOneSentenceAskingToRefresh(text) {
  assert.match(text, /^[^\n。！？]+。$/);
  assert.match(text, /刷新本页/);
}

test('后台没回应时，单词的选区译文浮层显示一句失败，不停在翻译中', async () => {
  const sent = backgroundWithoutReply();
  const session = selectionSession();
  session.release({ text: 'building', inEditable: false, discontinuous: false });
  const view = await session.translate();
  assert.deepEqual(sent, ['translate-word']);
  assert.deepEqual(view.overlay, NO_REPLY_FAILURE);
  assertOneSentenceAskingToRefresh(view.overlay.text);
});

test('后台没回应时，句子的选区译文浮层同样显示一句失败', async () => {
  const sent = backgroundWithoutReply();
  const session = selectionSession();
  session.release({ text: 'Start building for free.', inEditable: false, discontinuous: false });
  const view = await session.translate();
  assert.deepEqual(sent, ['translate']);
  assert.deepEqual(view.overlay, NO_REPLY_FAILURE);
  assertOneSentenceAskingToRefresh(view.overlay.text);
});

test('后台没回应时，代理把整段和单词两种请求都还原成 no-reply 引擎错误', async () => {
  backgroundWithoutReply();
  const proxy = createEngineProxy();
  const noReply = (error) => error instanceof EngineError && error.kind === 'no-reply';
  await assert.rejects(proxy.translate(['Hello'], 'zh-Hans'), noReply);
  await assert.rejects(proxy.translateWord('Hello', 'zh-Hans'), noReply);
});
