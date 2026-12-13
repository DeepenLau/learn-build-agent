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
};

export async function getMessages(locale: Locale): Promise<Messages> {
  return loaders[locale]();
}
