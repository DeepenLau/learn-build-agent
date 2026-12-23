import type { Locale } from '@/i18n/config';
import { localizedPath } from '@/i18n/routing';
import { courseData } from '@/lib/lessons/catalog';
import type { ChapterOutline, CourseId } from '@/lib/lessons/types';
import { absoluteUrl, getSiteUrl } from '@/lib/site-url';
import { SHARE_IMAGE, SITE_NAME } from './metadata';

export type JsonLdObject = Record<string, unknown>;

export const GITHUB_REPO_URL = 'https://github.com/DeepenLau/learn-build-agent';
export const MIT_LICENSE_URL = 'https://opensource.org/licenses/MIT';
export const DEFAULT_ORGANIZATION_DESCRIPTION =
  'Interactive browser-based TypeScript courses for building AI Agents, Coding Agents, and Agent Harnesses from scratch.';

export const COURSE_EDUCATIONAL_LEVEL: Record<CourseId, string> = {
  'build-agent': 'Beginner',
  'coding-agent': 'Intermediate',
  'agent-harness': 'Advanced',
};

/** 序列化 JSON-LD 并转义 `<`，防止字符串里的 `</script>` 造成脚本注入。 */
export function serializeJsonLd(data: JsonLdObject | JsonLdObject[]): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function organizationId(baseUrl: string = getSiteUrl()): string {
  return `${absoluteUrl('/', baseUrl)}#organization`;
}

export function websiteId(locale: Locale, baseUrl: string = getSiteUrl()): string {
  return `${absoluteUrl(localizedPath(locale, '/'), baseUrl)}#website`;
}

export function courseEntityId(locale: Locale, courseId: CourseId, baseUrl: string = getSiteUrl()): string {
  return `${absoluteUrl(localizedPath(locale, `/courses/${courseId}`), baseUrl)}#course`;
}

export function glossaryEntityId(locale: Locale, baseUrl: string = getSiteUrl()): string {
  return `${absoluteUrl(localizedPath(locale, '/glossary'), baseUrl)}#termset`;
}

function organizationRef(baseUrl: string): JsonLdObject {
  return {
    '@type': 'Organization',
    '@id': organizationId(baseUrl),
    name: SITE_NAME,
    url: absoluteUrl('/', baseUrl),
    sameAs: [GITHUB_REPO_URL],
  };
}

export function buildOrganizationJsonLd(
  baseUrl: string = getSiteUrl(),
  description: string = DEFAULT_ORGANIZATION_DESCRIPTION,
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    ...organizationRef(baseUrl),
    description,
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
    '@id': websiteId(locale, baseUrl),
    name: SITE_NAME,
    url: absoluteUrl(localizedPath(locale, '/'), baseUrl),
    inLanguage: locale,
    description,
    publisher: organizationRef(baseUrl),
  };
}

export interface FaqEntry {
  q: string;
  a: string;
}

export function buildFaqPageJsonLd({
  locale,
  items,
  path = '/',
  baseUrl = getSiteUrl(),
}: {
  locale: Locale;
  items: readonly FaqEntry[];
  path?: string;
  baseUrl?: string;
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: locale,
    url: absoluteUrl(localizedPath(locale, path), baseUrl),
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: a,
      },
    })),
  };
}

function buildCourseParts(
  locale: Locale,
  courseId: CourseId,
  chapters: readonly ChapterOutline[],
  baseUrl: string,
): JsonLdObject[] {
  return chapters.map((chapter) => {
    const lessonParts: JsonLdObject[] = [];
    for (const [num, title, id] of chapter.lessons) {
      if (!id) continue;
      lessonParts.push({
        '@type': 'LearningResource',
        name: `${num} ${title}`,
        url: absoluteUrl(localizedPath(locale, `/learn/${courseId}/${id}`), baseUrl),
      });
    }
    return {
      '@type': 'LearningResource',
      name: `${chapter.n}. ${chapter.title}`,
      description: chapter.goal,
      inLanguage: locale,
      ...(lessonParts.length > 0 ? { hasPart: lessonParts } : {}),
    };
  });
}

function buildSourceCodeExample(name: string): JsonLdObject {
  return {
    '@type': 'SoftwareSourceCode',
    name,
    programmingLanguage: 'TypeScript',
    codeRepository: GITHUB_REPO_URL,
    license: MIT_LICENSE_URL,
  };
}

export function buildCourseJsonLd({
  locale,
  courseId,
  name,
  description,
  chapters = courseData[courseId].chapters,
  teaches,
  educationalLevel = COURSE_EDUCATIONAL_LEVEL[courseId],
  baseUrl = getSiteUrl(),
}: {
  locale: Locale;
  courseId: CourseId;
  name: string;
  description: string;
  chapters?: readonly ChapterOutline[];
  teaches?: string[];
  educationalLevel?: string;
  baseUrl?: string;
}): JsonLdObject {
  const coreTopicChapters = chapters.filter((ch) => ch.n !== 'E' && ch.lessons.length > 1);
  const resolvedTeaches =
    teaches && teaches.length > 0
      ? teaches
      : (coreTopicChapters.length > 0 ? coreTopicChapters : chapters)
          .map((ch) => ch.title)
          .filter((title) => title.trim().length > 0);

  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    '@id': courseEntityId(locale, courseId, baseUrl),
    name,
    description,
    inLanguage: locale,
    url: absoluteUrl(localizedPath(locale, `/courses/${courseId}`), baseUrl),
    educationalLevel,
    teaches: resolvedTeaches,
    license: MIT_LICENSE_URL,
    isAccessibleForFree: true,
    provider: organizationRef(baseUrl),
    workExample: buildSourceCodeExample(name),
    hasPart: buildCourseParts(locale, courseId, chapters, baseUrl),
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
  teaches,
  educationalLevel = COURSE_EDUCATIONAL_LEVEL[courseId],
  baseUrl = getSiteUrl(),
}: {
  locale: Locale;
  courseId: CourseId;
  courseName: string;
  lessonId: string;
  name: string;
  description: string;
  teaches?: string | string[];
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
    ...(teaches ? { teaches } : {}),
    license: MIT_LICENSE_URL,
    isAccessibleForFree: true,
    url: absoluteUrl(localizedPath(locale, `/learn/${courseId}/${lessonId}`), baseUrl),
    provider: organizationRef(baseUrl),
    workExample: buildSourceCodeExample(name),
    isPartOf: {
      '@type': 'Course',
      '@id': courseEntityId(locale, courseId, baseUrl),
      name: courseName,
      url: absoluteUrl(localizedPath(locale, `/courses/${courseId}`), baseUrl),
    },
  };
}

export interface ItemListEntry {
  name: string;
  url: string;
  description?: string;
}

export function buildItemListJsonLd({
  name,
  description,
  url,
  items,
  about,
}: {
  name: string;
  description?: string;
  url: string;
  items: readonly ItemListEntry[];
  about?: JsonLdObject;
}): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    ...(description ? { description } : {}),
    url,
    ...(about ? { about } : {}),
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: item.url,
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

export interface DefinedTermInput {
  id: string;
  term: string;
  definition: string;
  alternateNames?: readonly string[];
}

export function buildDefinedTermSetJsonLd({
  locale,
  name,
  description,
  terms,
  baseUrl = getSiteUrl(),
}: {
  locale: Locale;
  name: string;
  description: string;
  terms: readonly DefinedTermInput[];
  baseUrl?: string;
}): JsonLdObject {
  const pageUrl = absoluteUrl(localizedPath(locale, '/glossary'), baseUrl);
  const termSetId = glossaryEntityId(locale, baseUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    '@id': termSetId,
    name,
    description,
    inLanguage: locale,
    url: pageUrl,
    publisher: organizationRef(baseUrl),
    hasDefinedTerm: terms.map((entry) => ({
      '@type': 'DefinedTerm',
      '@id': `${pageUrl}#${entry.id}`,
      name: entry.term,
      ...(entry.alternateNames && entry.alternateNames.length > 0
        ? { alternateName: [...entry.alternateNames] }
        : {}),
      description: entry.definition,
      inDefinedTermSet: termSetId,
      url: `${pageUrl}#${entry.id}`,
    })),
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
