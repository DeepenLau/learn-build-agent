import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Script from 'next/script';

// 首页和课程介绍页的根布局：页面用 design-taste-frontend 套件（public/assets，原样复制，不改动）的类名和脚本，
// 不加载 Tailwind。课程目录和课时页在 (app) 里，用另一套根布局，两边之间跳转是整页加载。
//
// 发牌结果（.taste-skill/ 里有记录）：类型 software；首屏 centred（原来是 collage）；配色 white-link-blue，深色模式用同一套的
// blue-black-cornflower；字体 Figtree + DM Mono；直角；按钮 arrow；标志 arc；导航 nav-centre；收尾 close-type；
// 页脚 footer-statement；节奏 dark-band；光照底 sky（原来的 sand 是暖沙色，和蓝黑配色不搭，改成同色系的天空色）；效果：不用（gradient-mesh 在首屏画框里会画出纯黑的斑块，贴着深色课时页窗口很难看，画框改用 CSS 的天空色渐变）；时刻 letters-assemble。

export const metadata: Metadata = {
  icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
  openGraph: { type: 'website', images: ['/share.jpg'] },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0d14' },
  ],
};

// 首屏入场（m-enter）和时刻的保护类要在第一次绘制前加上，所以写成内联脚本
const BOOT = "document.documentElement.classList.add('m-enter','mo-js');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700);setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500)";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" data-type="software" data-radius="sharp" data-ground="sky" data-buttons="arrow" data-motion="" suppressHydrationWarning>
      <head>
        <meta name="site-kind" content="software" />
        <meta name="page-type" content="software" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400..700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/ui/cards.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/assets/backgrounds/backgrounds.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        <link rel="stylesheet" href="/assets/icons/icon.css" />
        <link rel="stylesheet" href="/assets/ui/base.css" />
        <link rel="stylesheet" href="/assets/ui/window/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/code/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/terminal-run/fragment.css" />
        <link rel="stylesheet" href="/site.css" />
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <Script src="/assets/backgrounds/backgrounds.js" strategy="beforeInteractive" />
        <link rel="modulepreload" href="/assets/moments/moments.js" />
        <link rel="modulepreload" href="/assets/moments/lib.js" />
        <link rel="modulepreload" href="/assets/moments/letters-assemble/moment.js" />
      </head>
      <body>
        {children}
        {/* 导航、片段、效果、时刻：system.js；悬停、按下、计数：motion.js；首屏的小动效：layout.js。都在 React 水合之后加载 */}
        <Script type="module" src="/assets/system.js" strategy="afterInteractive" />
        <Script type="module" src="/assets/motion/motion.js" strategy="afterInteractive" />
        <Script type="module" src="/assets/layout/layout.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
