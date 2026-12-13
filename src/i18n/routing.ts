import { defineRouting } from 'next-intl/routing';
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALES, type Locale } from './config';
import {
  getLocaleFromPathname,
  negotiateLocale,
  normalizeLocale,
  parseAcceptLanguage,
} from './locale-negotiation';

export {
  getLocaleFromPathname,
  negotiateLocale,
  normalizeLocale,
  parseAcceptLanguage,
};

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
