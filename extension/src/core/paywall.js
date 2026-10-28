const ALLOWED = new Set(['web-translation', 'input-translation']);

export const LATER_CAPABILITIES = Object.freeze([
  { id: 'pdf', label: 'PDF' },
  { id: 'ebook', label: '电子书' },
  { id: 'video-subtitles', label: '视频字幕' },
  { id: 'comics', label: '漫画' },
  { id: 'images', label: '图片' },
  { id: 'selection', label: '划词' },
  { id: 'hover', label: '悬停' },
  { id: 'multi-device-sync', label: '多设备同步' },
]);

export function isAllowed(capability) {
  return ALLOWED.has(capability);
}
