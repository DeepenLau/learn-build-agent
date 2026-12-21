const BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';

/**
 * Cloudflare Web Analytics 的统计脚本，放在每套根布局的 body 末尾。
 * 只有构建时环境变量 NEXT_PUBLIC_CF_BEACON_TOKEN 有值才输出，仓库里不存 token。
 * 本机部署把它写在不入库的 .env.production.local 里：生产构建会读取，next dev 不读，所以本地开发不上报。
 * 站内的客户端路由切换由脚本自己监听并记为一次浏览，不需要额外代码。
 */
export function CloudflareWebAnalytics() {
  const token = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim();
  if (!token) return null;
  return <script defer src={BEACON_SRC} data-cf-beacon={JSON.stringify({ token })} />;
}
