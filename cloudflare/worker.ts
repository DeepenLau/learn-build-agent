import { LOCALE_COOKIE } from '../src/i18n/config';
import { getLocaleFromPathname, negotiateLocale } from '../src/i18n/locale-negotiation';

export interface AssetFetcher {
  fetch(input: Request | URL | string): Promise<Response>;
}

export interface Env {
  ASSETS: AssetFetcher;
}

const LEGACY_COURSES_PATHS = new Set([
  '/lessons',
  '/project',
  '/curriculum',
  '/experience',
  '/knowledge-map',
  '/archive',
]);

const LEGACY_COURSES_PREFIXES = ['/lessons/', '/project/', '/archive/'];

const NON_LOCALIZED_PREFIXES = ['/api/', '/trpc/', '/_next/', '/_vercel/', '/assets/', '/runtime/'];

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      const value = part.slice(eq + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

function redirect(location: URL, status: 307 | 308, varyLocale: boolean): Response {
  const headers = new Headers({ Location: location.toString() });
  if (varyLocale) {
    headers.set('Vary', 'Accept-Language, Cookie');
    headers.set('Cache-Control', 'private, no-store');
  }
  return new Response(null, { status, headers });
}

async function notFoundResponse(request: Request, env: Env): Promise<Response> {
  const notFoundUrl = new URL('/404.html', request.url);
  const res = await env.ASSETS.fetch(new Request(notFoundUrl, { method: request.method }));
  const headers = new Headers(res.headers);
  return new Response(res.body, { status: 404, headers });
}

function isLegacyCoursesPath(pathname: string): boolean {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (LEGACY_COURSES_PATHS.has(trimmed)) return true;
  return LEGACY_COURSES_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function hasFileExtension(pathname: string): boolean {
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  return lastSegment.includes('.');
}

function isNonLocalizedPath(pathname: string): boolean {
  if (pathname === '/api' || pathname === '/trpc') return true;
  if (NON_LOCALIZED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  return hasFileExtension(pathname);
}

/**
 * Edge router for Cloudflare Workers Static Assets.
 *
 * Static files in `out/` (all 20 localized pages, JS/CSS chunks, and runtime WASM/Worker assets)
 * are served directly by Cloudflare's static asset layer without invoking this Worker.
 * This handler only runs when no static asset matches:
 * 1. Redirects localized legacy routes (`/<locale>/learn`, `/<locale>/learn/<lessonId>`).
 * 2. Negotiates locale for `/` and unprefixed paths using `agent-lab-locale` cookie and `Accept-Language`.
 * 3. Serves the statically exported `/404.html` with HTTP 404 for unknown routes.
 */
const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const url = new URL(request.url);
    const { pathname } = url;
    const pathnameLocale = getLocaleFromPathname(pathname);

    if (pathnameLocale) {
      const rest = pathname.slice(pathnameLocale.length + 1);
      if (rest === '/learn' || rest === '/learn/') {
        const target = new URL(url);
        target.pathname = `/${pathnameLocale}`;
        target.hash = 'courses';
        return redirect(target, 307, false);
      }

      const legacyLesson = rest.match(/^\/learn\/([^/]+)\/?$/);
      if (legacyLesson && legacyLesson[1] !== 'build-agent' && legacyLesson[1] !== 'coding-agent' && legacyLesson[1] !== 'agent-harness') {
        const target = new URL(url);
        target.pathname = `/${pathnameLocale}/learn/build-agent/${legacyLesson[1]}`;
        return redirect(target, 308, false);
      }

      return notFoundResponse(request, env);
    }

    if (isNonLocalizedPath(pathname)) {
      return notFoundResponse(request, env);
    }

    const cookieLocale = readCookie(request.headers.get('cookie'), LOCALE_COOKIE);
    const acceptLanguage = request.headers.get('accept-language');
    const locale = negotiateLocale(cookieLocale, acceptLanguage);

    if (pathname === '/learn' || pathname === '/learn/') {
      const target = new URL(url);
      target.pathname = `/${locale}`;
      target.hash = 'courses';
      return redirect(target, 307, true);
    }

    if (isLegacyCoursesPath(pathname)) {
      const target = new URL(url);
      target.pathname = `/${locale}`;
      target.hash = 'courses';
      return redirect(target, 308, true);
    }

    const legacyLesson = pathname.match(/^\/learn\/([^/]+)\/?$/);
    if (legacyLesson && legacyLesson[1] !== 'build-agent' && legacyLesson[1] !== 'coding-agent' && legacyLesson[1] !== 'agent-harness') {
      const target = new URL(url);
      target.pathname = `/${locale}/learn/build-agent/${legacyLesson[1]}`;
      return redirect(target, 308, true);
    }

    const target = new URL(url);
    target.pathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
    return redirect(target, 307, true);
  },
};

export default worker;
