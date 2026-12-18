import type { Metadata } from 'next';
import { LOCALE_META, type Locale } from '@/i18n/config';
import { localizedPath } from '@/i18n/routing';

export const SITE_NAME = 'Agent Lab';
export const SHARE_IMAGE = '/share.jpg';

/** 将课时目标或课程简介规范化并裁剪到适合 meta description 的长度。 */
export function trimDescription(text: string, maxLength = 160): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  const slice = normalized.slice(0, maxLength - 1);
  // 英文、西语等按空格分词的语言尽量在词边界截断，避免把单词劈开
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > maxLength * 0.6) {
    return `${slice.slice(0, lastSpace).replace(/[,:;.\-–—]+$/, '')}…`;
  }
  return `${slice.replace(/[，。、；：,:;.\-–—]+$/, '')}…`;
}

/**
 * 组装完整的 OpenGraph 字段。
 * Next.js 对 metadata.openGraph 做浅合并，子页面设置 openGraph 会覆盖 layout 里的默认值，
 * 因此各页面统一带上 type、siteName、locale、url 和 images。
 */
export function buildOpenGraph({
  locale,
  path,
  title,
  description,
}: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
}): NonNullable<Metadata['openGraph']> {
  return {
    type: 'website',
    siteName: SITE_NAME,
    locale: LOCALE_META[locale].ogLocale,
    url: localizedPath(locale, path),
    title,
    description,
    images: [SHARE_IMAGE],
  };
}
