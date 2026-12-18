/** 生产环境默认站点域名。 */
export const DEFAULT_SITE_URL = 'https://agentlab.deepen.dev';
const DEV_SITE_URL = 'http://localhost:4000';

/**
 * 返回站点根地址（不含末尾斜杠）。
 * 优先使用 NEXT_PUBLIC_SITE_URL；未配置时，开发环境用 localhost:4000，生产构建默认用正式域名。
 */
export function getSiteUrl(
  env: { NEXT_PUBLIC_SITE_URL?: string; NODE_ENV?: string } = process.env,
): string {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, '');
  return env.NODE_ENV === 'development' ? DEV_SITE_URL : DEFAULT_SITE_URL;
}

/** 将站内路径拼成完整绝对 URL，与 Next.js metadataBase 解析保持一致。 */
export function absoluteUrl(path: string, baseUrl: string = getSiteUrl()): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return normalized === '/' ? `${baseUrl}/` : `${baseUrl}${normalized}`;
}
