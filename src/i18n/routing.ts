import { defineRouting } from 'next-intl/routing';
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, LOCALES, type Locale } from './config';

/**
 * Canonical `next-intl` routing config covering all 20 mainstream languages.
 * `localeCookie` is disabled here so passive visits to localized URLs never
 * silently overwrite the user's browser language default; explicit choices
 * made via the language switcher are handled in `src/proxy.ts`.
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'always',
  localeDetection: true,
  localeCookie: false,
});

/**
 * Normalize an arbitrary BCP 47 language tag (e.g. `zh-HK`, `en-US`, `pt-BR`, `in`)
 * into one of the 20 supported locales, or `null` if unsupported.
 */
export function normalizeLocale(raw: string | undefined | null): Locale | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/_/g, '-');
  if (!cleaned) return null;
  if (isLocale(cleaned)) return cleaned;

  const lower = cleaned.toLowerCase();
  for (const loc of LOCALES) {
    if (loc.toLowerCase() === lower) return loc;
  }

  if (lower === 'zh' || lower.startsWith('zh-')) {
    if (
      lower.includes('hant') ||
      lower.includes('-tw') ||
      lower.includes('-hk') ||
      lower.includes('-mo')
    ) {
      return 'zh-TW';
    }
    return 'zh-CN';
  }

  if (lower === 'in' || lower.startsWith('in-')) return 'id';

  const base = lower.split('-')[0];
  if (isLocale(base)) return base;
  return null;
}

/**
 * Parse an HTTP `Accept-Language` header ordered by descending quality value `q`.
 */
export function parseAcceptLanguage(header: string | undefined | null): string[] {
  if (!header) return [];
  return header
    .split(',')
    .map((part, index) => {
      const [tagPart, ...params] = part.trim().split(';');
      const tag = tagPart?.trim() ?? '';
      let q = 1;
      for (const param of params) {
        const [k, v] = param.trim().split('=');
        if (k?.trim().toLowerCase() === 'q' && v != null) {
          const parsed = Number.parseFloat(v.trim());
          if (!Number.isNaN(parsed)) q = parsed;
        }
      }
      return { tag, q, index };
    })
    .filter((entry) => entry.tag && entry.tag !== '*' && entry.q > 0)
    .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.index - b.index))
    .map((entry) => entry.tag);
}

/**
 * Negotiate the best locale from explicit cookie preference and `Accept-Language`.
 */
export function negotiateLocale(cookieValue?: string | null, acceptLanguage?: string | null): Locale {
  const fromCookie = normalizeLocale(cookieValue);
  if (fromCookie) return fromCookie;

  for (const tag of parseAcceptLanguage(acceptLanguage)) {
    const matched = normalizeLocale(tag);
    if (matched) return matched;
  }

  return DEFAULT_LOCALE;
}

/**
 * Extract the leading locale segment from a pathname, if present.
 */
export function getLocaleFromPathname(pathname: string): Locale | null {
  const seg = pathname.split('/')[1];
  return isLocale(seg) ? seg : null;
}

/**
 * Remove a leading locale segment from a pathname (always returns a path starting with `/`).
 */
export function stripLocale(pathname: string): string {
  const locale = getLocaleFromPathname(pathname);
  if (!locale) return pathname.startsWith('/') ? pathname : `/${pathname}`;
  const rest = pathname.slice(locale.length + 1);
  return rest.startsWith('/') ? rest : rest ? `/${rest}` : '/';
}

/**
 * Prefix a relative path (or `#hash`) with the given locale.
 */
export function localizedPath(locale: Locale, path: string): string {
  if (!path || path === '/') return `/${locale}`;
  if (path.startsWith('#')) return `/${locale}${path}`;
  if (/^https?:\/\//i.test(path)) return path;

  const normalized = path.startsWith('/') ? path : `/${path}`;
  const stripped = stripLocale(normalized);
  if (stripped === '/') return `/${locale}`;
  return `/${locale}${stripped}`;
}

/**
 * Build Next.js `metadata.alternates.languages` for hreflang tags across all 20 locales.
 * `x-default` points to the unprefixed route so search engines and new visitors
 * are negotiated automatically by browser `Accept-Language`.
 */
export function localeAlternates(path: string): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const loc of LOCALES) {
    languages[loc] = localizedPath(loc, path);
  }
  const normalized = !path || path === '/' ? '/' : path.startsWith('/') ? stripLocale(path) : `/${stripLocale(path)}`;
  languages['x-default'] = normalized;
  return languages;
}

/** Persist the user's explicit locale choice in the `next-intl` cookie (1 year). */
export function setLocaleCookie(locale: Locale) {
  if (typeof document === 'undefined') return;
  document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(locale)}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
