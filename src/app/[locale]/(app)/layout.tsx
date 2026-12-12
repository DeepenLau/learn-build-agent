import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { DM_Mono, Figtree } from 'next/font/google';
import { I18nProvider } from '@/components/i18n-provider';
import { getDirection, LOCALES } from '@/i18n/config';
import { getMessages } from '@/i18n/dictionaries';
import { routing } from '@/i18n/routing';
import '../../globals.css';

// 课程目录和课时页的根布局：Tailwind + shadcn 组件。首页和课程介绍页在 (site) 里，用另一套根布局。
const figtree = Figtree({
  variable: '--font-figtree',
  subsets: ['latin'],
});

const dmMono = DM_Mono({
  variable: '--font-dm-mono',
  weight: ['400', '500'],
  subsets: ['latin'],
});

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  const resolved = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const messages = await getMessages(resolved);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:4000';
  return {
    metadataBase: new URL(siteUrl),
    title: messages.meta.appTitle,
    description: messages.meta.appDescription,
    icons: { icon: '/favicon.svg' },
  };
}

export default async function AppLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages(locale);

  return (
    <html
      lang={locale}
      dir={getDirection(locale)}
      className={`${figtree.variable} ${dmMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <I18nProvider locale={locale} messages={messages}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
