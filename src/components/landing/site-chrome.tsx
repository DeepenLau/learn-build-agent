import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

// 首页和课程介绍页共用的顶栏、页脚和区块标题。

export function SiteHeader({ action }: { action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <nav className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 text-sm sm:px-6">
        <Link href="/" className="font-semibold tracking-tight">Agent Lab</Link>
        <div className="hidden items-center gap-5 text-muted-foreground md:flex">
          <Link href="/#courses" className="transition-colors hover:text-foreground">课程</Link>
          <Link href="/#how" className="transition-colors hover:text-foreground">怎么学</Link>
          <Link href="/#faq" className="transition-colors hover:text-foreground">常见问题</Link>
        </div>
        <span className="flex-1" />
        {action ?? <Button variant="outline" render={<Link href="/#courses" />} nativeButton={false}>全部课程</Button>}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-[13px] text-muted-foreground sm:px-6">
        <span className="font-medium text-foreground">Agent Lab</span>
        <span>中文 Agent 开发课程</span>
        <span className="flex-1" />
        <Link href="/#courses" className="transition-colors hover:text-foreground">全部课程</Link>
      </div>
    </footer>
  );
}

export function SectionHead({ kicker, title, body }: { kicker: string; title: ReactNode; body?: ReactNode }) {
  return (
    <div className="max-w-xl">
      <p className="text-[13px] font-medium text-primary">{kicker}</p>
      <h2 className="mt-2 text-2xl leading-snug font-semibold tracking-tight sm:text-[28px]">{title}</h2>
      {body && <div className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{body}</div>}
    </div>
  );
}

export const inlineCode = 'font-mono text-[0.9em] text-foreground';
