import { buildLlmsTxt } from '@/lib/seo/llms';

// Next.js 16.5 requires a static-gen marker in output: "export", while cacheComponents: true
// forbids exporting `dynamic` / `revalidate`. Empty `generateStaticParams` works in both modes.
export function generateStaticParams() {
  return [];
}

export async function GET() {
  const body = await buildLlmsTxt();
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
