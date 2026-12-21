import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { DM_Mono, Figtree } from 'next/font/google';
import { CloudflareWebAnalytics } from '@/components/cloudflare-web-analytics';
import { I18nProvider } from '@/components/i18n-provider';
import { getDirection, LOCALE_META, LOCALES } from '@/i18n/config';
import { getMessages } from '@/i18n/dictionaries';
import { routing } from '@/i18n/routing';
import { SHARE_IMAGE, SITE_NAME } from '@/lib/seo/metadata';
import { getSiteUrl } from '@/lib/site-url';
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
  const ogLocale = LOCALE_META[resolved].ogLocale;
  return {
    metadataBase: new URL(getSiteUrl()),
    title: messages.meta.appTitle,
    description: messages.meta.appDescription,
    icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: ogLocale,
      images: [SHARE_IMAGE],
    },
    twitter: { card: 'summary_large_image' },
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
        <CloudflareWebAnalytics />
      </body>
    </html>
  );
}
