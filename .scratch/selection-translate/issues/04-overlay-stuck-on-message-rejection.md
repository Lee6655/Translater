# 04: 发往后台的消息被拒绝时，浮层不再永远停在骨架屏

**What to build:** 使用者点跟随点后，如果内容脚本发往后台的消息被 Chrome 拒绝（`The message port closed before a response was received.`、`Extension context invalidated.`、`Could not establish connection. Receiving end does not exist.`），选区译文浮层从 loading 变成一句失败说明，不再一直显示三条灰色骨架。单词和整句一样。原始异常仍要看得见（页面控制台里能找到），不能被吞掉。

**Blocked by:** None（可以马上开始）

**Status:** ready-for-agent

## 症状

浮层停在 loading：原文行和音标在，下面是骨架条，译文那排图标一直是灰的。等多久都不变成失败。页面控制台有一条 `Uncaught (in promise) Error: <上面三句之一>`。只有关掉浮层或改划才能走出来。

## 复现要点

在测试缝上即可复现，不需要 Chrome：

1. 用 `test/selection-overlay-phonetic.test.js` 里那套假 DOM 加载 `extension/src/content/selection.js`。
2. 把 `chrome.runtime.sendMessage` 换成对 `translate-word`（划 `bank`）或 `translate`（划一句话）返回 `Promise.reject(new Error('The message port closed before a response was received.'))`。
3. 触发 `mouseup` → 点 `duizhao-selection-dot`，等 1 秒。
4. 看到的：浮层 shadow root 里仍有 `.skeleton`，没有 `.failure`；进程收到一次 unhandledRejection。

## 根因

- `extension/src/core/selection-session.js` 的 `translate()` 第 104–108 行：只有 `EngineError` 变成 `overlay = { kind: 'failure' }`，其它异常原样 `throw`，会话的 `overlay` 留在 `loading`。
- `extension/src/content/selection.js` 的 `translateFromDot` 第 436–443 行：`await pending` 抛出后在第 443 行 `throw translateError`，之后的 `paint(view)` 不会执行，页面上那张 loading 浮层没人再画。

`chrome.runtime.sendMessage` 被拒绝时抛的是普通 `Error`，不是 `EngineError`，所以走的是这条路。后台中途被停、扩展重新加载后旧标签页没刷新，都会这样。空回复（`undefined`）已由 `extension/src/content/engine-proxy.js` 变成 `EngineError('no-reply')`，不在本票范围。

## 验收

- [ ] `sendMessage` 被拒绝时，单词和整句的浮层都从 loading 变成一句失败说明，句末是「。」，不含密钥
- [ ] 原始异常仍然报出来（继续抛出，或交给 `console.error`），不吞掉
- [ ] 失败态和引擎失败一样：没有星标、译文那排图标不显示、原文那排仍可用
- [ ] 引擎错误（未填密钥、限流、超时）的现有行为和文案不变
- [ ] 回归测试先红后绿；`npm test` 全过

## 建议的回归测试缝

- 首选：`test/selection-overlay-phonetic.test.js` 那套假 DOM + 真 `selection.js`，按上面的复现要点断言 `.skeleton` 消失、出现 `.failure`。这是唯一能看到第 443 行之后是否重画的缝。
- 若修在会话里（让非 `EngineError` 也落到 `failure` 再交出原异常），可在 `test/selection-session.test.js` 补一条：假引擎的 `translateWord` 抛 `new Error('The message port closed before a response was received.')`，断言 `snapshot().overlay.kind === 'failure'`。仍要配上面的 DOM 级测试，单测会话锁不住 `translateFromDot`。

## Comments

- 2026-11-20：单词「一直翻译中」排查时发现。后台没登记 `translate-word`、Chrome 交回 `undefined` 的那一种已经修在 `engine-proxy.js`；被拒绝的这一种仍会卡住。诊断时用的一次性脚本已删，复现要点见上。
