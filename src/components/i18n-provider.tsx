'use client';

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';
import type { ReactNode } from 'react';
import { getDirection, type Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';

/**
 * Wraps `next-intl`'s `NextIntlClientProvider` for `(app)` client components.
 */
export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}

/**
 * Typed hook over `next-intl`'s `useLocale()` and `useMessages()`,
 * providing `{ locale, dir, messages, t }` for client components.
 */
export function useI18n() {
  const locale = useLocale() as Locale;
  const messages = useMessages() as unknown as Messages;
  return {
    locale,
    dir: getDirection(locale),
    messages,
    t: formatMessage,
  };
}
