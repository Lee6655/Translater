import { DEFAULT_SETTINGS } from './core/settings.js';

// 用 local 而不是 sync：密钥不能随 Chrome 同步到别的电脑（ADR 0001）。
export async function loadSettings() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(values) {
  return chrome.storage.local.set(values);
}
