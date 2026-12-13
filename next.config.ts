import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
const isStaticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  ...(isStaticExport
    ? {
        output: "export" as const,
      }
    : {
        cacheComponents: true,
        partialPrefetching: true,
        async redirects() {
          return [
            // 拆分课程之前，第一门课的目录是 /learn，课时是 /learn/<课时 id>；现在 /learn 回到首页的课程列表
            { source: '/learn', destination: '/#courses', permanent: false },
            { source: '/learn/:lessonId((?!build-agent$|coding-agent$|agent-harness$)[^/]+)', destination: '/learn/build-agent/:lessonId', permanent: true },
            { source: '/lessons', destination: '/learn', permanent: true },
            { source: '/lessons/:path*', destination: '/learn', permanent: true },
            { source: '/project', destination: '/learn', permanent: true },
            { source: '/project/:path*', destination: '/learn', permanent: true },
            { source: '/curriculum', destination: '/learn', permanent: true },
            { source: '/experience', destination: '/learn', permanent: true },
            { source: '/knowledge-map', destination: '/learn', permanent: true },
            { source: '/archive', destination: '/learn', permanent: true },
            { source: '/archive/:path*', destination: '/learn', permanent: true },
          ];
        },
      }),
  experimental: {
    agentUpgrade: "security",
    // 首页和课时页是两套根布局，没有匹配的路由时用 app/global-not-found.tsx
    globalNotFound: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
