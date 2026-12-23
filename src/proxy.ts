import createMiddleware from 'next-intl/middleware';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { LOCALE_COOKIE } from '@/i18n/config';
import { getLocaleFromPathname, negotiateLocale, routing } from '@/i18n/routing';

const handleI18nRouting = createMiddleware(routing);

/**
 * Next.js 16 Proxy backed by `next-intl/middleware`.
 *
 * Locale priority for unprefixed paths (e.g. `/`):
 * 1. Explicit user choice cookie (`agent-lab-locale`, only set by the language switcher)
 * 2. Browser `Accept-Language` header (matched against all 20 supported languages)
 * 3. Fallback (`en`) when browser language is unsupported or omitted
 *
 * Passive visits to localized URLs (e.g. `/zh-CN` or `/ja`) never overwrite the cookie.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const pathnameLocale = getLocaleFromPathname(pathname);

  if (pathnameLocale) {
    const rest = pathname.slice(pathnameLocale.length + 1);
    if (rest === '/learn' || rest === '/learn/') {
      const url = request.nextUrl.clone();
      url.pathname = `/${pathnameLocale}`;
      url.hash = 'courses';
      return NextResponse.redirect(url);
    }
    const legacyLesson = rest.match(/^\/learn\/([^/]+)$/);
    if (legacyLesson && legacyLesson[1] !== 'build-agent' && legacyLesson[1] !== 'coding-agent' && legacyLesson[1] !== 'agent-harness') {
      const url = request.nextUrl.clone();
      url.pathname = `/${pathnameLocale}/learn/build-agent/${legacyLesson[1]}`;
      return NextResponse.redirect(url, 308);
    }
    return handleI18nRouting(request);
  }

  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  const acceptLanguage = request.headers.get('accept-language');
  const locale = negotiateLocale(cookieLocale, acceptLanguage);

  const url = request.nextUrl.clone();
  url.pathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    // Exclude Next.js internals, API routes, static public folders, llms docs, and files with extensions
    '/((?!api|trpc|_next|_vercel|assets/|runtime/|llms/|.*\\..*).*)',
  ],
};
