'use client';

import Link from 'next/link';
import { BrandHome } from '@/components/brand-mark';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  const { locale, messages } = useI18n();
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-xl flex-col items-start justify-center px-6 py-16 text-sm">
      <BrandHome locale={locale} />
      <h1 className="mt-10 text-3xl font-medium tracking-tight">{messages.notFound.heading}</h1>
      <p className="mt-3 text-[15px] text-muted-foreground">{messages.notFound.appBody}</p>
      <Button className="mt-6" render={<Link href={`/${locale}#courses`} />} nativeButton={false}>
        {messages.notFound.allCourses}
      </Button>
    </main>
  );
}
