import Link from 'next/link';
import type { Locale } from '@/i18n/config';
import { cn } from '@/lib/utils';

/** Agent Lab 的弧形标志，和 public/favicon.svg 同一条路径；颜色跟着主色走。 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-4.5 flex-none fill-primary', className)}>
      <path d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" />
    </svg>
  );
}

/** 应用侧（目录、课时页、404）的站名，点了回首页。首页在另一套根布局里，<Link> 跨过去时 Next 会整页加载。 */
export function BrandHome({ locale, className, compactLabel = false }: { locale?: Locale; className?: string; compactLabel?: boolean }) {
  return (
    <Link href={locale ? `/${locale}` : '/'} className={cn('inline-flex items-center gap-2 text-[15px] font-medium tracking-tight whitespace-nowrap', className)}>
      <BrandMark /><span className={cn(compactLabel && 'max-[380px]:sr-only')}>Agent Lab</span>
    </Link>
  );
}
