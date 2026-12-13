import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    ".wrangler/**",
    "public/runtime/**",
    "next-env.d.ts",
    // Keep third-party skill scripts outside application linting.
    ".agents/skills/oil-ui/**",
    ".agents/skills/design-taste-frontend/**",
    ".agents/skills/impeccable/**",
    // 展示页的设计套件，从 design-taste-frontend 原样复制，不改动
    "public/assets/**",
    ".taste-skill/**",
    "shots/**",
    ".scratch/**",
    // 各个编码代理自带的技能脚本，不属于应用代码
    ".agent/**",
    ".claude/**",
    ".codex/**",
    ".devin/**",
    ".pi/**",
  ]),
  {
    // 展示页（首页、课程介绍页）的套件脚本只在整页加载时初始化一次，链接一律用 <a> 整页跳转；
    // 用 <Link> 在两个展示页之间客户端跳转，导航、入场动效和大字时刻都不会重新挂上。
    files: ["src/app/**/(site)/**", "src/components/site/**"],
    rules: { "@next/next/no-html-link-for-pages": "off" },
  },
  {
    // 展示页根布局独立于 Tailwind，按设计套件约定直接挂载 public/assets 样式表与 Google Fonts。
    files: ["src/app/**/(site)/layout.tsx"],
    rules: {
      "@next/next/no-css-tags": "off",
      "@next/next/no-page-custom-font": "off",
    },
  },
]);

export default eslintConfig;
