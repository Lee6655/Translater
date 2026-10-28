export const PAUSED_NOTICE = '这个网站已暂停翻译，可以在工具栏菜单里取消暂停。';

// 地址栏里的主机部分：子域名各算各的，带端口时连端口（URL.host 只省略协议默认端口，地址栏也不显示它）。
export function siteHost(url) {
  return new URL(url).host;
}

export function isPausedAt(url, pausedHosts) {
  return pausedHosts.some((host) => host === siteHost(url));
}
