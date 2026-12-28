export type Locale = 'zh-CN' | 'zh-TW' | 'en' | 'ja' | 'ko';
export type LocalePreference = 'auto' | Locale;

export const SUPPORTED_LOCALES: readonly Locale[] = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'];

export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  en: 'English',
  ja: '日本語',
  ko: '한국어'
};

export const FALLBACK_LOCALE: Locale = 'en';
export const SOURCE_LOCALE: Locale = 'zh-CN';
