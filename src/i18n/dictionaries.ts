import type { Locale } from './config';
import type zhCN from './messages/zh-CN.json';

export type Messages = typeof zhCN;

const loaders: Record<Locale, () => Promise<Messages>> = {
  'zh-CN': () => import('./messages/zh-CN.json').then((m) => m.default),
  'zh-TW': () => import('./messages/zh-TW.json').then((m) => m.default),
  en: () => import('./messages/en.json').then((m) => m.default),
  ja: () => import('./messages/ja.json').then((m) => m.default),
  ko: () => import('./messages/ko.json').then((m) => m.default),
  es: () => import('./messages/es.json').then((m) => m.default),
  fr: () => import('./messages/fr.json').then((m) => m.default),
  de: () => import('./messages/de.json').then((m) => m.default),
  pt: () => import('./messages/pt.json').then((m) => m.default),
  ru: () => import('./messages/ru.json').then((m) => m.default),
  ar: () => import('./messages/ar.json').then((m) => m.default),
  hi: () => import('./messages/hi.json').then((m) => m.default),
  it: () => import('./messages/it.json').then((m) => m.default),
  nl: () => import('./messages/nl.json').then((m) => m.default),
  pl: () => import('./messages/pl.json').then((m) => m.default),
  tr: () => import('./messages/tr.json').then((m) => m.default),
  vi: () => import('./messages/vi.json').then((m) => m.default),
  th: () => import('./messages/th.json').then((m) => m.default),
  id: () => import('./messages/id.json').then((m) => m.default),
  uk: () => import('./messages/uk.json').then((m) => m.default),
};

export async function getMessages(locale: Locale): Promise<Messages> {
  return loaders[locale]();
}
