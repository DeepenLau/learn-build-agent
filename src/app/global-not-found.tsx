import type { Metadata } from 'next';
import Link from 'next/link';
import { DM_Mono, Figtree } from 'next/font/google';
import { BrandHome } from '@/components/brand-mark';
import { CloudflareWebAnalytics } from '@/components/cloudflare-web-analytics';
import './globals.css';

// 两套根布局（(site) 和 (app)）都匹配不到的地址走这里，样式和课时页一致。
const figtree = Figtree({ variable: '--font-figtree', subsets: ['latin'] });
const dmMono = DM_Mono({ variable: '--font-dm-mono', weight: ['400', '500'], subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Page Not Found · Agent Lab',
  icons: { icon: '/favicon.svg' },
};

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${figtree.variable} ${dmMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-start justify-center px-6 py-16">
          <BrandHome />
          <h1 className="mt-10 text-3xl font-medium tracking-tight">Page not found</h1>
          <p className="mt-3 text-[15px] text-muted-foreground">
            The link may be broken or moved. Return to the home page or browse all courses to continue learning.
          </p>
          <div className="mt-6 flex gap-2">
            <Link href="/#courses" className="inline-flex h-10 items-center rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
              All courses
            </Link>
            <Link href="/" className="inline-flex h-10 items-center rounded-sm border px-4 text-sm font-medium transition-colors hover:bg-muted">
              Back home
            </Link>
          </div>
        </main>
        <CloudflareWebAnalytics />
      </body>
    </html>
  );
}
