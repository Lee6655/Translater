# Chrome extension: content scripts

How to load and verify this unpacked extension so page-side behaviour (网页翻译、输入框翻译、划线翻译) matches the code on disk.

## Reload then refresh

After you change files under `extension/` or click **重新加载** on `chrome://extensions`:

1. Confirm the extension points at this repo's `extension/` directory.
2. **Refresh every tab** you will test (`http` / `https` pages, including `test/manual/article.html`).

Chrome keeps the previous content-script world on already-open tabs. Reloading the extension alone does not reinject. A missing 跟随点, stale shortcut handler, or old CSS almost always means the tab was not refreshed after reload.

New tabs opened after reload get the new scripts; that is not a substitute for refreshing tabs that were already open.

## Stale service worker

Reload can leave the background service worker on old code while refreshed tabs run new content scripts. Symptom: a message type the content script just started sending gets an `undefined` reply, so the overlay shows「扩展后台没有回应，请在扩展管理页重新加载扩展并刷新本页后再试。」while older message types still work. Confirm from the page console, with the context switched from `top` to「对照翻译」:

```js
for (const type of ['translate-word', 'no-such-type']) console.log(type, await chrome.runtime.sendMessage({ type }));
```

Both printing `undefined` means the running worker has no handler for the new type. Fix in this order:

1. Quit Chrome fully (Cmd+Q), reopen, refresh the tab. Try this first; not yet confirmed to clear it.
2. Remove the extension and load `extension/` again. Confirmed fix, but it wipes `chrome.storage.local`: 密钥、设置和收藏本. Last resort only.

## Manual check loop

Load `extension/` via「加载已解压的扩展」, open `test/manual/article.html` (or any `http`/`https` page), then exercise the checklist on the open feature ticket under `.scratch/<feature>/issues/`. Ticket comments record known Chrome-only quirks (for example reload-then-refresh).

`npm test` covers session seams with a fake engine. It does not load Chrome or reinject content scripts.

## Pre-commit tests

`.githooks/pre-commit` runs `npm test`. Enable once per clone (you run this; agents must not change git config):

```sh
git config core.hooksPath .githooks
```
