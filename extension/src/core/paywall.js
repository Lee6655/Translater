const ALLOWED = new Set(['web-translation', 'input-translation', 'selection-translation', 'video-subtitles']);

export const LATER_CAPABILITIES = Object.freeze([
  { id: 'pdf', label: 'PDF' },
  { id: 'ebook', label: '电子书' },
  { id: 'comics', label: '漫画' },
  { id: 'images', label: '图片' },
  { id: 'hover', label: '悬停' },
  { id: 'multi-device-sync', label: '多设备同步' },
]);

export function isAllowed(capability) {
  return ALLOWED.has(capability);
}
