import type { MetadataRoute } from 'next';
import { DEFAULT_LOCALE, LOCALES } from '@/i18n/config';
import { localizedPath } from '@/i18n/routing';
import { courses } from '@/lib/courses';
import { courseData } from '@/lib/lessons/catalog';
import { absoluteUrl, getSiteUrl } from '@/lib/site-url';

function canonicalRoutePaths(): string[] {
  const paths: string[] = ['/', '/glossary'];
  for (const course of courses) {
    paths.push(course.href, course.catalogHref);
    for (const lessonId of courseData[course.id].order) {
      paths.push(`/learn/${course.id}/${lessonId}`);
    }
  }
  return paths;
}

/** 生成覆盖首页、课程介绍页、课程目录页和全部课时（×6 语言）的 sitemap 列表。 */
export function buildSitemapEntries(baseUrl: string = getSiteUrl()): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  for (const routePath of canonicalRoutePaths()) {
    const languages: Record<string, string> = {};
    for (const locale of LOCALES) {
      languages[locale] = absoluteUrl(localizedPath(locale, routePath), baseUrl);
    }
    languages['x-default'] = languages[DEFAULT_LOCALE];

    for (const locale of LOCALES) {
      entries.push({
        url: languages[locale],
        alternates: { languages },
      });
    }
  }
  return entries;
}

/** 生成允许全站抓取并指向 sitemap.xml 的 robots 配置。 */
export function buildRobots(baseUrl: string = getSiteUrl()): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
    },
    sitemap: absoluteUrl('/sitemap.xml', baseUrl),
  };
}
