import type { MetadataRoute } from 'next';
import { buildSitemapEntries } from '@/lib/seo/sitemap';

// Next.js 16.5 在 output: "export" 下要求 metadata 路由具备静态生成标记，
// 而默认构建的 cacheComponents: true 禁止导出 dynamic / revalidate；
// 导出空 generateStaticParams 满足 isStaticGenEnabled 且与两种模式兼容。
export function generateStaticParams() {
  return [];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemapEntries();
}
