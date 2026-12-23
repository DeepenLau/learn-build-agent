import { LOCALE_COOKIE, type Locale } from '../src/i18n/config';
import { getLocaleFromPathname, negotiateLocale } from '../src/i18n/locale-negotiation';
import { COURSE_IDS } from '../src/lib/lessons/types';

export interface AssetFetcher {
  fetch(input: Request | URL | string): Promise<Response>;
}

export interface Env {
  ASSETS: AssetFetcher;
}

const COURSE_ID_SET: ReadonlySet<string> = new Set(COURSE_IDS);

const LEGACY_COURSES_PATHS = new Set([
  '/lessons',
  '/project',
  '/curriculum',
  '/experience',
  '/knowledge-map',
  '/archive',
]);

const LEGACY_COURSES_PREFIXES = ['/lessons/', '/project/', '/archive/'];

const NON_LOCALIZED_PREFIXES = ['/api/', '/trpc/', '/_next/', '/_vercel/', '/assets/', '/runtime/', '/llms/'];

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

function appendVary(headers: Headers, value: string): void {
  const existing = headers.get('Vary');
  if (!existing) {
    headers.set('Vary', value);
    return;
  }
  const tokens = new Set(existing.split(',').map((t) => t.trim().toLowerCase()));
  for (const token of value.split(',').map((t) => t.trim())) {
    if (!tokens.has(token.toLowerCase())) {
      headers.append('Vary', token);
      tokens.add(token.toLowerCase());
    }
  }
}

/**
 * Determine whether the HTTP `Accept` header explicitly prefers `text/markdown` over HTML.
 * Standard browser headers (e.g. `text/html, *\/*;q=0.8`), wildcard-only headers (`*\/*`),
 * and lower-priority markdown (e.g. `text/markdown;q=0.1, *\/*;q=1`) return false.
 */
export function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;
  let markdownQ = -1;
  let htmlQ = -1;
  let textWildcardQ = -1;
  let anyWildcardQ = -1;

  for (const rawPart of acceptHeader.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    const [rawType, ...params] = part.split(';');
    const mediaType = rawType.trim().toLowerCase();
    let q = 1;
    let validQ = true;
    for (const param of params) {
      const [k, v] = param.split('=');
      if (k?.trim().toLowerCase() === 'q' && v !== undefined) {
        const parsed = Number(v.trim());
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
          q = parsed;
        } else {
          validQ = false;
        }
      }
    }
    if (!validQ) continue;
    if (mediaType === 'text/markdown' || mediaType === 'text/x-markdown') {
      markdownQ = Math.max(markdownQ, q);
    } else if (mediaType === 'text/html' || mediaType === 'application/xhtml+xml') {
      htmlQ = Math.max(htmlQ, q);
    } else if (mediaType === 'text/*') {
      textWildcardQ = Math.max(textWildcardQ, q);
    } else if (mediaType === '*/*') {
      anyWildcardQ = Math.max(anyWildcardQ, q);
    }
  }

  if (markdownQ <= 0) return false;
  const effectiveHtmlQ = htmlQ >= 0 ? htmlQ : Math.max(textWildcardQ, anyWildcardQ);
  if (effectiveHtmlQ < 0) return true;
  return markdownQ >= effectiveHtmlQ;
}

/**
 * Map a locale + canonical route subpath (home, course overview, course catalog, glossary)
 * to its statically generated Markdown asset in `/llms/<locale>/`.
 */
export function resolveMarkdownPath(locale: Locale, subpath: string): string | null {
  const normalized = subpath.length > 1 ? subpath.replace(/\/+$/, '') : subpath || '/';
  if (normalized === '/') return `/llms/${locale}/index.md`;
  if (normalized === '/glossary') return `/llms/${locale}/glossary.md`;

  const courseOverview = normalized.match(/^\/courses\/([^/]+)$/);
  if (courseOverview && COURSE_ID_SET.has(courseOverview[1])) {
    return `/llms/${locale}/${courseOverview[1]}.md`;
  }

  const courseCatalog = normalized.match(/^\/learn\/([^/]+)$/);
  if (courseCatalog && COURSE_ID_SET.has(courseCatalog[1])) {
    return `/llms/${locale}/${courseCatalog[1]}.md`;
  }

  return null;
}

async function serveMarkdownAsset(
  request: Request,
  env: Env,
  markdownPath: string,
  varyLocale: boolean,
): Promise<Response | null> {
  const mdUrl = new URL(markdownPath, request.url);
  const forwardHeaders = new Headers();
  const ifNoneMatch = request.headers.get('if-none-match');
  const ifModifiedSince = request.headers.get('if-modified-since');
  if (ifNoneMatch) forwardHeaders.set('If-None-Match', ifNoneMatch);
  if (ifModifiedSince) forwardHeaders.set('If-Modified-Since', ifModifiedSince);

  const res = await env.ASSETS.fetch(new Request(mdUrl, { method: request.method, headers: forwardHeaders }));
  if (res.status !== 304 && !res.ok) return null;

  const headers = new Headers(res.headers);
  headers.set('Vary', varyLocale ? 'Accept, Accept-Language, Cookie' : 'Accept');
  headers.set('Cache-Control', varyLocale ? 'private, no-store' : 'public, max-age=0, must-revalidate');
  headers.set('Content-Location', markdownPath);
  headers.set('X-Content-Type-Options', 'nosniff');

  if (res.status === 304) {
    return new Response(null, { status: 304, headers });
  }

  headers.set('Content-Type', 'text/markdown; charset=utf-8');
  return new Response(request.method === 'HEAD' ? null : res.body, {
    status: 200,
    headers,
  });
}

async function notFoundResponse(request: Request, env: Env): Promise<Response> {
  const notFoundUrl = new URL('/404.html', request.url);
  const res = await env.ASSETS.fetch(new Request(notFoundUrl, { method: request.method }));
  const headers = new Headers(res.headers);
  return new Response(request.method === 'HEAD' ? null : res.body, { status: 404, headers });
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
 * Non-HTML static assets (`/_next/*`, `/assets/*`, `/runtime/*`, `/llms/*`, `/llms.txt`, etc.)
 * bypass this Worker directly via Cloudflare's asset layer.
 * For localized pages and unprefixed routes, this handler:
 * 1. Redirects legacy routes (`/<locale>/learn`, `/<locale>/learn/<lessonId>`, `/archive/*`, etc.).
 * 2. Performs HTTP `Accept: text/markdown` content negotiation for home, course overview, catalog,
 *    and glossary pages, returning the corresponding static Markdown corpus with `Vary: Accept`.
 * 3. Serves static HTML/assets via `env.ASSETS` (keeping static assets authoritative) or negotiates
 *    locale for unprefixed paths using `agent-lab-locale` cookie and `Accept-Language`.
 * 4. Serves the statically exported `/404.html` with HTTP 404 for unknown routes.
 */
const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const url = new URL(request.url);
    const { pathname } = url;
    const pathnameLocale = getLocaleFromPathname(pathname);
    const wantsMarkdown = prefersMarkdown(request.headers.get('accept'));

    if (pathnameLocale) {
      const rawRest = pathname.slice(pathnameLocale.length + 1);
      const rest = rawRest || '/';
      const trimmedRest = rest.length > 1 ? rest.replace(/\/+$/, '') : rest;

      if (trimmedRest === '/learn') {
        const target = new URL(url);
        target.pathname = `/${pathnameLocale}`;
        target.hash = 'courses';
        return redirect(target, 307, false);
      }

      const legacyLesson = trimmedRest.match(/^\/learn\/([^/]+)$/);
      if (legacyLesson && !COURSE_ID_SET.has(legacyLesson[1])) {
        const target = new URL(url);
        target.pathname = `/${pathnameLocale}/learn/build-agent/${legacyLesson[1]}`;
        return redirect(target, 308, false);
      }

      const markdownPath = hasFileExtension(pathname)
        ? null
        : resolveMarkdownPath(pathnameLocale, trimmedRest);

      if (wantsMarkdown && markdownPath) {
        const mdResponse = await serveMarkdownAsset(request, env, markdownPath, false);
        if (mdResponse) return mdResponse;
      }

      const assetResponse = await env.ASSETS.fetch(request);
      if (assetResponse.status !== 404) {
        if (markdownPath) {
          const headers = new Headers(assetResponse.headers);
          appendVary(headers, 'Accept');
          return new Response(request.method === 'HEAD' ? null : assetResponse.body, {
            status: assetResponse.status,
            statusText: assetResponse.statusText,
            headers,
          });
        }
        return assetResponse;
      }

      return notFoundResponse(request, env);
    }

    if (isNonLocalizedPath(pathname)) {
      const assetResponse = await env.ASSETS.fetch(request);
      if (assetResponse.status !== 404) return assetResponse;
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
    if (legacyLesson && !COURSE_ID_SET.has(legacyLesson[1])) {
      const target = new URL(url);
      target.pathname = `/${locale}/learn/build-agent/${legacyLesson[1]}`;
      return redirect(target, 308, true);
    }

    const markdownPath = resolveMarkdownPath(locale, pathname);
    if (wantsMarkdown && markdownPath) {
      const mdResponse = await serveMarkdownAsset(request, env, markdownPath, true);
      if (mdResponse) return mdResponse;
    }

    const target = new URL(url);
    target.pathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
    return redirect(target, 307, true);
  },
};

export default worker;
