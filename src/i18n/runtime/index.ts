import type { CourseId } from '@/lib/lessons/types';
import type { Locale } from '../config';
import type { CourseRuntimeLocale, RuntimeLocalePack } from './types';

const loaders: Record<Exclude<Locale, 'zh-CN'>, () => Promise<RuntimeLocalePack>> = {
  'zh-TW': () => import('./zh-TW.json').then((m) => m.default as unknown as RuntimeLocalePack),
  en: () => import('./en.json').then((m) => m.default as unknown as RuntimeLocalePack),
  ja: () => import('./ja.json').then((m) => m.default as unknown as RuntimeLocalePack),
  ko: () => import('./ko.json').then((m) => m.default as unknown as RuntimeLocalePack),
  es: () => import('./es.json').then((m) => m.default as unknown as RuntimeLocalePack),
};

export async function getRuntimeLocalePack(locale: Locale): Promise<RuntimeLocalePack | null> {
  if (locale === 'zh-CN') return null;
  const loader = loaders[locale];
  return loader ? loader() : null;
}

export function pickCourseRuntime(pack: RuntimeLocalePack | null, courseId: CourseId): CourseRuntimeLocale | null {
  if (!pack) return null;
  if (courseId === 'coding-agent') {
    return { build: pack.build, coding: pack.coding };
  }
  if (courseId === 'agent-harness') {
    return { build: pack.build, coding: pack.coding, harness: pack.harness };
  }
  return { build: pack.build };
}
