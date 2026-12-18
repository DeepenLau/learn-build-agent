import type { Locale } from '@/i18n/config';
import { localizedPath } from '@/i18n/routing';
import type { CourseId } from '@/lib/lessons/types';
import { absoluteUrl, getSiteUrl } from '@/lib/site-url';
import { SHARE_IMAGE, SITE_NAME } from './metadata';

export type JsonLdObject = Record<string, unknown>;

export const COURSE_EDUCATIONAL_LEVEL: Record<CourseId, string> = {
  'build-agent': 'Beginner',
  'coding-agent': 'Intermediate',
  'agent-harness': 'Advanced',
};

/** 序列化 JSON-LD 并转义 `<`，防止字符串里的 `</script>` 造成脚本注入。 */
export function serializeJsonLd(data: JsonLdObject | JsonLdObject[]): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function organizationRef(baseUrl: string): JsonLdObject {
  return {
    '@type': 'Organization',
    name: SITE_NAME,
    url: absoluteUrl('/', baseUrl),
  };
}

export function buildOrganizationJsonLd(baseUrl: string = getSiteUrl()): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    ...organizationRef(baseUrl),
    logo: absoluteUrl(SHARE_IMAGE, baseUrl),
  };
}

export function buildWebSiteJsonLd({
  locale,
  description,
  baseUrl = getSiteUrl(),
}: {
  locale: Locale;
  description: string;
  baseUrl?: string;
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: absoluteUrl(localizedPath(locale, '/'), baseUrl),
    inLanguage: locale,
    description,
    publisher: organizationRef(baseUrl),
  };
}

export function buildCourseJsonLd({
  locale,
  courseId,
  name,
  description,
  baseUrl = getSiteUrl(),
}: {
  locale: Locale;
  courseId: CourseId;
  name: string;
  description: string;
  baseUrl?: string;
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name,
    description,
    inLanguage: locale,
    url: absoluteUrl(localizedPath(locale, `/courses/${courseId}`), baseUrl),
    isAccessibleForFree: true,
    provider: organizationRef(baseUrl),
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      isAccessibleForFree: true,
      inLanguage: locale,
    },
  };
}

export function buildLearningResourceJsonLd({
  locale,
  courseId,
  courseName,
  lessonId,
  name,
  description,
  educationalLevel = COURSE_EDUCATIONAL_LEVEL[courseId],
  baseUrl = getSiteUrl(),
}: {
  locale: Locale;
  courseId: CourseId;
  courseName: string;
  lessonId: string;
  name: string;
  description: string;
  educationalLevel?: string;
  baseUrl?: string;
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name,
    description,
    inLanguage: locale,
    educationalLevel,
    isAccessibleForFree: true,
    url: absoluteUrl(localizedPath(locale, `/learn/${courseId}/${lessonId}`), baseUrl),
    isPartOf: {
      '@type': 'Course',
      name: courseName,
      url: absoluteUrl(localizedPath(locale, `/courses/${courseId}`), baseUrl),
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
