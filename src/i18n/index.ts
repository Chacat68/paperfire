import { en } from './locales/en';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { zhCN, type UiKey, type UiMessages } from './locales/zh-CN';
import { zhTW } from './locales/zh-TW';
import {
  FALLBACK_LOCALE,
  LOCALE_NATIVE_NAMES,
  SOURCE_LOCALE,
  SUPPORTED_LOCALES,
  type Locale,
  type LocalePreference
} from './types';

export {
  FALLBACK_LOCALE,
  LOCALE_NATIVE_NAMES,
  SOURCE_LOCALE,
  SUPPORTED_LOCALES,
  type Locale,
  type LocalePreference,
  type UiKey,
  type UiMessages
};

const STORAGE_KEY = 'paperfire_locale_v1';

const MESSAGES: Record<Locale, UiMessages> = {
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  en,
  ja,
  ko
};

const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];

function matchLanguageTag(tag: string): Locale | null {
  const norm = tag.trim().toLowerCase().replace(/_/g, '-');
  if (!norm) return null;
  if (
    norm === 'zh-tw' ||
    norm === 'zh-hk' ||
    norm === 'zh-mo' ||
    norm.startsWith('zh-hant')
  ) {
    return 'zh-TW';
  }
  if (norm === 'zh' || norm.startsWith('zh-')) {
    return 'zh-CN';
  }
  if (norm === 'en' || norm.startsWith('en-')) return 'en';
  if (norm === 'ja' || norm.startsWith('ja-')) return 'ja';
  if (norm === 'ko' || norm.startsWith('ko-')) return 'ko';
  return null;
}

/**
 * Pure system language detector.
 * Inspects an ordered list of BCP 47 tags (defaults to `navigator.languages` / `navigator.language`).
 * Falls back to English (`'en'`) when no tag matches a supported locale.
 */
export function detectSystemLocale(candidates?: readonly string[]): Locale {
  const list =
    candidates ??
    (typeof navigator !== 'undefined'
      ? navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : []);

  for (const tag of list) {
    const matched = matchLanguageTag(tag);
    if (matched) return matched;
  }
  return FALLBACK_LOCALE;
}

export function getSystemDetectedLocale(): Locale {
  return detectSystemLocale();
}

function isSupportedLocale(val: unknown): val is Locale {
  return typeof val === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(val);
}

export function loadLocalePreference(): LocalePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'auto' || isSupportedLocale(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

function saveLocalePreference(pref: LocalePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

let preference: LocalePreference = typeof window === 'undefined' ? SOURCE_LOCALE : loadLocalePreference();
let activeLocale: Locale =
  typeof window === 'undefined'
    ? SOURCE_LOCALE
    : preference === 'auto'
      ? detectSystemLocale()
      : preference;

const listeners = new Set<(locale: Locale, pref: LocalePreference) => void>();

function notifyListeners() {
  for (const cb of listeners) {
    cb(activeLocale, preference);
  }
}

export function getLocalePreference(): LocalePreference {
  return preference;
}

export function getLocale(): Locale {
  return activeLocale;
}

export function setLocalePreference(next: LocalePreference, persist = true): Locale {
  preference = next;
  activeLocale = next === 'auto' ? detectSystemLocale() : next;
  if (persist) saveLocalePreference(next);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = activeLocale;
  }
  notifyListeners();
  return activeLocale;
}

export function resetLocaleForTest(locale: Locale = SOURCE_LOCALE): void {
  preference = locale;
  activeLocale = locale;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = activeLocale;
  }
}

export function onLocaleChange(cb: (locale: Locale, pref: LocalePreference) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  document.documentElement.lang = activeLocale;
  window.addEventListener('languagechange', () => {
    if (preference === 'auto') {
      const next = detectSystemLocale();
      if (next !== activeLocale) {
        activeLocale = next;
        document.documentElement.lang = activeLocale;
        notifyListeners();
      }
    }
  });
}

export function t(key: UiKey, params?: Record<string, string | number>): string {
  const dict = MESSAGES[activeLocale] ?? MESSAGES[FALLBACK_LOCALE];
  const raw = dict[key] ?? MESSAGES[SOURCE_LOCALE][key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const val = params[name];
    return val !== undefined ? String(val) : match;
  });
}

export function formatDayNumber(day: number): string {
  const loc = getLocale();
  if (loc === 'zh-CN' || loc === 'zh-TW') {
    return CN_NUM[day] ?? String(day);
  }
  return String(day);
}

export function formatVolumeLabel(day: number): string {
  return t('ledger.volFmt', { num: formatDayNumber(day) });
}

export function applyDomI18n(root: ParentNode = document): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = activeLocale;
  document.title = t('app.title');
  const descMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (descMeta) descMeta.content = t('app.description');

  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n as UiKey | undefined;
    if (key) el.textContent = t(key);
  });

  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    const key = el.dataset.i18nAria as UiKey | undefined;
    if (key) el.setAttribute('aria-label', t(key));
  });

  root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder as UiKey | undefined;
    if (key) el.placeholder = t(key);
  });
}
