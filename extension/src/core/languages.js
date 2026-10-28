export const LANGUAGES = Object.freeze([
  { code: 'zh-Hans', label: '简体中文', englishName: 'Simplified Chinese' },
  { code: 'zh-Hant', label: '繁体中文', englishName: 'Traditional Chinese' },
  { code: 'en', label: '英语', englishName: 'English' },
  { code: 'ja', label: '日语', englishName: 'Japanese' },
  { code: 'ko', label: '韩语', englishName: 'Korean' },
  { code: 'ru', label: '俄语', englishName: 'Russian' },
  { code: 'fr', label: '法语', englishName: 'French' },
  { code: 'es', label: '西班牙语', englishName: 'Spanish' },
]);

export function languageByCode(code) {
  const language = LANGUAGES.find((candidate) => candidate.code === code);
  if (!language) throw new RangeError(`未知的目标语言：${code}`);
  return language;
}
