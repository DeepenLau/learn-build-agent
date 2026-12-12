/**
 * Supported locales (20 mainstream languages).
 * Source content is written in Simplified Chinese (`zh-CN`).
 */
export const LOCALES = [
  'zh-CN',
  'zh-TW',
  'en',
  'ja',
  'ko',
  'es',
  'fr',
  'de',
  'pt',
  'ru',
  'ar',
  'hi',
  'it',
  'nl',
  'pl',
  'tr',
  'vi',
  'th',
  'id',
  'uk',
] as const;

export type Locale = (typeof LOCALES)[number];

/**
 * Fallback locale used only when the browser's `Accept-Language` header
 * is absent or does not match any of the 20 supported languages.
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
  fr: { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr', ogLocale: 'fr_FR' },
  de: { code: 'de', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr', ogLocale: 'de_DE' },
  pt: { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr', ogLocale: 'pt_BR' },
  ru: { code: 'ru', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr', ogLocale: 'ru_RU' },
  ar: { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl', ogLocale: 'ar_AR', complexScript: true },
  hi: { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr', ogLocale: 'hi_IN', complexScript: true },
  it: { code: 'it', nativeName: 'Italiano', englishName: 'Italian', dir: 'ltr', ogLocale: 'it_IT' },
  nl: { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', dir: 'ltr', ogLocale: 'nl_NL' },
  pl: { code: 'pl', nativeName: 'Polski', englishName: 'Polish', dir: 'ltr', ogLocale: 'pl_PL' },
  tr: { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr', ogLocale: 'tr_TR' },
  vi: { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', dir: 'ltr', ogLocale: 'vi_VN' },
  th: { code: 'th', nativeName: 'ไทย', englishName: 'Thai', dir: 'ltr', ogLocale: 'th_TH', complexScript: true },
  id: { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr', ogLocale: 'id_ID' },
  uk: { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian', dir: 'ltr', ogLocale: 'uk_UA' },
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
