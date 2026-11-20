# Chrome extension: content scripts

How to load and verify this unpacked extension so page-side behaviour (网页翻译、输入框翻译、划线翻译) matches the code on disk.

## Reload then refresh

After you change files under `extension/` or click **重新加载** on `chrome://extensions`:

1. Confirm the extension points at this repo's `extension/` directory.
2. **Refresh every tab** you will test (`http` / `https` pages, including `test/manual/article.html`).

Chrome keeps the previous content-script world on already-open tabs. Reloading the extension alone does not reinject. A missing 跟随点, stale shortcut handler, or old CSS almost always means the tab was not refreshed after reload.

New tabs opened after reload get the new scripts; that is not a substitute for refreshing tabs that were already open.

## Stale service worker

Reload can leave the background service worker on old code while refreshed tabs run new content scripts. Symptom: a message type the content script just started sending gets an `undefined` reply, so the overlay shows「扩展后台没有回应，请在扩展管理页重新加载扩展并刷新本页后再试。」while older message types still work.

用户说已经点过 chrome://extensions 的「重新加载」并刷新页面，不等于正在跑的 Service Worker 已经是磁盘代码。页内探针里新消息类型不再是 `undefined`，或者删除扩展再加载后症状消失，才算排除。

只有一种消息坏、浮层停在骨架时，下一份证据是扩展卡片的红色「错误」页。堆栈在 `engine-proxy` 读 `ok`，就是 `sendMessage` resolve 成 `undefined`（没人回应），不是服务商回复格式或音标竞态。

Confirm from the page console, with the context switched from `top` to「对照翻译」:

```js
for (const type of ['translate-word', 'no-such-type']) console.log(type, await chrome.runtime.sendMessage({ type }));
```

Both printing `undefined` means the running worker has no handler for the new type. Fix in this order:

1. Quit Chrome fully (Cmd+Q), reopen, refresh the tab. Try this first; not yet confirmed to clear it.
2. Remove the extension and load `extension/` again. Confirmed fix, but it wipes `chrome.storage.local`: 密钥、设置和收藏本. Last resort only.

## Manual check loop

Load `extension/` via「加载已解压的扩展」, open `test/manual/article.html` (or any `http`/`https` page), then exercise the checklist on the open feature ticket under `.scratch/<feature>/issues/`. Ticket comments record known Chrome-only quirks (for example reload-then-refresh).

`npm test` covers session seams with a fake engine. It does not load Chrome or reinject content scripts.

接 `background.js` 的 harness 用 `test/chrome-message.js` 的 `installChromeMessages`。没人回应时 `sendMessage` resolve 成 `undefined`，不要自己写「没人回应就 closePort」。

## Pre-commit tests

`.githooks/pre-commit` runs `npm test`. Enable once per clone (you run this; agents must not change git config):

```sh
git config core.hooksPath .githooks
```
