import { buildLlmsFullTxt } from '@/lib/seo/llms';

// Compatible with both `cacheComponents: true` and `output: "export"`.
export function generateStaticParams() {
  return [];
}

export async function GET() {
  const body = await buildLlmsFullTxt();
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
