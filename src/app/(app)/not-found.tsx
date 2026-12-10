import Link from 'next/link';
import { BrandHome } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-xl flex-col items-start justify-center px-6 py-16 text-sm">
      <BrandHome />
      <h1 className="mt-10 text-3xl font-medium tracking-tight">没有找到这一页</h1>
      <p className="mt-3 text-[15px] text-muted-foreground">链接可能已经失效。回到课程列表，挑一门课继续学习。</p>
      <Button className="mt-6" render={<Link href="/#courses" />} nativeButton={false}>
        查看全部课程
      </Button>
    </main>
  );
}
