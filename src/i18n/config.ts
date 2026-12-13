/**
 * Supported locales (6 languages).
 * Source content is written in Simplified Chinese (`zh-CN`).
 */
export const LOCALES = [
  'zh-CN',
  'zh-TW',
  'en',
  'ja',
  'ko',
  'es',
] as const;

export type Locale = (typeof LOCALES)[number];

/**
 * Fallback locale used only when the browser's `Accept-Language` header
 * is absent or does not match any of the 6 supported languages.
 */
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'agent-lab-locale';

export interface LocaleMeta {
  code: Locale;
  nativeName: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
  ogLocale: string;
  /** Complex shaping scripts where per-character splitting breaks ligatures. */
  complexScript?: boolean;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  'zh-CN': { code: 'zh-CN', nativeName: '简体中文', englishName: 'Chinese (Simplified)', dir: 'ltr', ogLocale: 'zh_CN' },
  'zh-TW': { code: 'zh-TW', nativeName: '繁體中文', englishName: 'Chinese (Traditional)', dir: 'ltr', ogLocale: 'zh_TW' },
  en: { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr', ogLocale: 'en_US' },
  ja: { code: 'ja', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr', ogLocale: 'ja_JP' },
  ko: { code: 'ko', nativeName: '한국어', englishName: 'Korean', dir: 'ltr', ogLocale: 'ko_KR' },
  es: { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr', ogLocale: 'es_ES' },
};

const LOCALE_SET: ReadonlySet<string> = new Set(LOCALES);

export function isLocale(value: string | undefined | null): value is Locale {
  return typeof value === 'string' && LOCALE_SET.has(value);
}

export function getDirection(locale: Locale): 'ltr' | 'rtl' {
  return LOCALE_META[locale].dir;
}

export function isComplexScript(locale: Locale): boolean {
  return Boolean(LOCALE_META[locale].complexScript);
}
