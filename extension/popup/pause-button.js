import { isPausedAt, siteHost } from '../src/core/pause.js';

export const PAUSE_UNAVAILABLE_TEXT = '当前页面不能暂停（仅普通网页可用）';

// 弹窗里「暂停」按钮的文案与可用状态。取不到主机（chrome:// 页、新标签页、扩展页等）时置灰并写明原因，文案永不为空。
export function pauseButtonView(url, pausedHosts) {
  if (!/^https?:\/\//.test(url ?? '') || !URL.canParse(url)) {
    return { text: PAUSE_UNAVAILABLE_TEXT, disabled: true };
  }
  const host = siteHost(url);
  return { text: isPausedAt(url, pausedHosts) ? `取消暂停 ${host}` : `暂停 ${host}`, disabled: false };
}
