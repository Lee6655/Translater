import { DEFAULT_SETTINGS, normalizeSettings, persistableSettings } from './core/settings.js';

// 用 local 而不是 sync：密钥不能随 Chrome 同步到别的电脑（ADR 0001）。
export async function loadSettings() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  const settings = normalizeSettings(stored);
  if (stored.provider !== settings.provider) await saveSettings(persistableSettings(settings));
  return settings;
}

export function saveSettings(values) {
  return chrome.storage.local.set(values);
}
