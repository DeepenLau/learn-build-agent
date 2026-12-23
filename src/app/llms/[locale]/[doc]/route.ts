import { isLocale, LOCALES } from '@/i18n/config';
import { buildLlmsDocument, getLlmsDocSlugs } from '@/lib/seo/llms';

export function generateStaticParams() {
  const docs = getLlmsDocSlugs();
  return LOCALES.flatMap((locale) => docs.map((doc) => ({ locale, doc })));
}

export async function GET(
  _request: Request,
  context: RouteContext<'/llms/[locale]/[doc]'>,
) {
  const { locale, doc } = await context.params;
  if (!isLocale(locale)) {
    return new Response('Not Found', { status: 404 });
  }
  const body = await buildLlmsDocument(locale, doc);
  if (body === null) {
    return new Response('Not Found', { status: 404 });
  }
  return new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
