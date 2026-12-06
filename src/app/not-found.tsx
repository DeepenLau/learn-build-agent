import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60dvh] w-full max-w-xl flex-col items-start justify-center px-6 py-16 text-sm">
      <p className="font-mono text-xs text-muted-foreground">404 · AGENT LAB</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">未找到这个页面</h1>
      <p className="mt-2 text-muted-foreground">链接可能已经失效。回到课程目录继续学习。</p>
      <Button className="mt-5" render={<Link href="/learn" />} nativeButton={false}>
        返回课程目录
      </Button>
    </main>
  );
}
