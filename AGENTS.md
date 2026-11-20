## Agent skills

### Issue tracker

Issues and specs live as markdown files in `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five roles, label string equal to the role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Chrome content scripts

Reload then refresh: after reloading the unpacked extension, refresh the tab under test so content scripts reinject. Diagnosis and the manual check loop: `docs/agents/chrome-extension-dev.md`.

### Stale service worker

Stale service worker: 点过「重新加载」后新消息仍是 `undefined`，或扩展卡片出现红色「错误」，见 `docs/agents/chrome-extension-dev.md`。
