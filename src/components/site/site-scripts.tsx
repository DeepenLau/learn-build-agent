'use client';

import { useEffect } from 'react';

const SCRIPTS = ['/assets/system.js', '/assets/motion/motion.js', '/assets/layout/layout.js'];

/**
 * 加载 design-taste-frontend 套件的页面脚本。它们会改导航和页面的 DOM（插入展开按钮、加 data 属性），
 * 必须等 React 接管这些 DOM 之后再跑，否则 hydration 对不上。next/script 的 afterInteractive
 * 不保证 hydration 已经完成，所以放在 effect 里插入：effect 只在这一次 hydration 提交之后才执行。
 * 放在 SiteNav 里，和导航、页面正文在同一次提交里。
 */
export function SiteScripts() {
  useEffect(() => {
    for (const src of SCRIPTS) {
      if (document.querySelector(`script[src="${src}"]`)) continue;
      const script = document.createElement('script');
      script.type = 'module';
      script.src = src;
      document.body.append(script);
    }
  }, []);
  return null;
}
