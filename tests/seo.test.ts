import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALES, LOCALE_META } from '../src/i18n/config';
import { getMessages } from '../src/i18n/dictionaries';
import { getLocalizedCourses, getLocalizedLesson } from '../src/i18n/lessons';
import { courses } from '../src/lib/courses';
import { courseData } from '../src/lib/lessons/catalog';
import type { CourseId } from '../src/lib/lessons/types';
import {
  buildBreadcrumbJsonLd,
  buildCourseJsonLd,
  buildLearningResourceJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  serializeJsonLd,
} from '../src/lib/seo/json-ld';
import { buildOpenGraph, trimDescription } from '../src/lib/seo/metadata';
import { buildRobots, buildSitemapEntries } from '../src/lib/seo/sitemap';
import { absoluteUrl, DEFAULT_SITE_URL, getSiteUrl } from '../src/lib/site-url';

test('getSiteUrl 与 absoluteUrl 按环境回退并规范化域名', () => {
  assert.equal(getSiteUrl({ NEXT_PUBLIC_SITE_URL: 'https://example.com///', NODE_ENV: 'development' }), 'https://example.com');
  assert.equal(getSiteUrl({ NODE_ENV: 'development' }), 'http://localhost:4000');
  assert.equal(getSiteUrl({ NODE_ENV: 'production' }), DEFAULT_SITE_URL);
  assert.equal(getSiteUrl({}), DEFAULT_SITE_URL);

  assert.equal(absoluteUrl('/', 'https://agentlab.deepen.dev'), 'https://agentlab.deepen.dev/');
  assert.equal(absoluteUrl('/en', 'https://agentlab.deepen.dev'), 'https://agentlab.deepen.dev/en');
  assert.equal(absoluteUrl('sitemap.xml', 'https://agentlab.deepen.dev'), 'https://agentlab.deepen.dev/sitemap.xml');
});

test('trimDescription 规整空白并在合适边界截断超长描述', () => {
  assert.equal(trimDescription('  Hello   world  '), 'Hello world');

  const longEn =
    'Assemble all extensions and tools from chapters 0 through 6 into mini-harness and add your own policy to finish a multi-module refactor with plan approval and full tests.';
  const trimmedEn = trimDescription(longEn, 160);
  assert.ok(trimmedEn.length <= 160);
  assert.ok(trimmedEn.endsWith('…'));
  assert.ok(!trimmedEn.endsWith(' …'));

  const longZh = '从调用一次模型开始，依次写工具调用、循环、上下文管理、结构化输出、重试、安全边界和评测，最后组装成完整的最小工程系统。'.repeat(4);
  const trimmedZh = trimDescription(longZh, 80);
  assert.ok(trimmedZh.length <= 80);
  assert.ok(trimmedZh.endsWith('…'));
});

test('sitemap 覆盖首页、全部课程介绍页、目录页和课时（×6 语言）且带完整 hreflang', () => {
  const entries = buildSitemapEntries(DEFAULT_SITE_URL);
  const totalLessons = Object.values(courseData).reduce((sum, c) => sum + c.order.length, 0);
  const expectedRouteCount = 1 + courses.length * 2 + totalLessons;
  assert.equal(entries.length, expectedRouteCount * LOCALES.length);

  const urls = new Set(entries.map((entry) => entry.url));
  assert.equal(urls.size, entries.length, 'sitemap 不应包含重复 URL');

  for (const entry of entries) {
    assert.ok(entry.url.startsWith(`${DEFAULT_SITE_URL}/`), `应为绝对 URL: ${entry.url}`);
    const languages = entry.alternates?.languages as Record<string, string> | undefined;
    assert.ok(languages, `${entry.url} 缺少 alternates.languages`);
    assert.deepEqual(
      Object.keys(languages).sort(),
      [...LOCALES, 'x-default'].sort(),
      `${entry.url} 的 hreflang 语言集合不完整`,
    );
    for (const href of Object.values(languages)) {
      assert.ok(href.startsWith(`${DEFAULT_SITE_URL}/`), `hreflang 应为绝对 URL: ${href}`);
    }
    assert.ok(Object.values(languages).includes(entry.url), `${entry.url} 应包含在自身的 alternates 中`);
  }

  // 抽检关键路径：首页、3 门课介绍页、3 个目录页、每门课首末课时
  assert.ok(urls.has(`${DEFAULT_SITE_URL}/en`));
  assert.ok(urls.has(`${DEFAULT_SITE_URL}/zh-CN`));
  for (const course of courses) {
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/en${course.href}`));
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/ja${course.catalogHref}`));
    const order = courseData[course.id].order;
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/en/learn/${course.id}/${order[0]}`));
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/es/learn/${course.id}/${order[order.length - 1]}`));
  }
});

test('robots 允许抓取并指向绝对路径的 sitemap.xml', () => {
  const config = buildRobots(DEFAULT_SITE_URL);
  assert.deepEqual(config.rules, { userAgent: '*', allow: '/' });
  assert.equal(config.sitemap, `${DEFAULT_SITE_URL}/sitemap.xml`);
});

test('JSON-LD 构造器输出合法 Schema.org 结构并转义 script 注入字符', () => {
  const org = buildOrganizationJsonLd(DEFAULT_SITE_URL);
  assert.equal(org['@context'], 'https://schema.org');
  assert.equal(org['@type'], 'Organization');
  assert.equal(org.name, 'Agent Lab');
  assert.equal(org.url, `${DEFAULT_SITE_URL}/`);
  assert.equal(org.logo, `${DEFAULT_SITE_URL}/share.jpg`);

  const site = buildWebSiteJsonLd({ locale: 'en', description: 'Learn Agents', baseUrl: DEFAULT_SITE_URL });
  assert.equal(site['@type'], 'WebSite');
  assert.equal(site.url, `${DEFAULT_SITE_URL}/en`);
  assert.equal(site.inLanguage, 'en');

  const course = buildCourseJsonLd({
    locale: 'zh-CN',
    courseId: 'agent-harness',
    name: '从零写一个 Agent Harness',
    description: '课程简介',
    baseUrl: DEFAULT_SITE_URL,
  });
  assert.equal(course['@type'], 'Course');
  assert.equal(course.url, `${DEFAULT_SITE_URL}/zh-CN/courses/agent-harness`);
  assert.equal(course.isAccessibleForFree, true);
  assert.deepEqual(course.provider, {
    '@type': 'Organization',
    name: 'Agent Lab',
    url: `${DEFAULT_SITE_URL}/`,
  });
  assert.deepEqual(course.hasCourseInstance, {
    '@type': 'CourseInstance',
    courseMode: 'online',
    isAccessibleForFree: true,
    inLanguage: 'zh-CN',
  });

  const lesson = buildLearningResourceJsonLd({
    locale: 'en',
    courseId: 'build-agent',
    courseName: 'Build an Agent from Scratch',
    lessonId: 'tool-result',
    name: '1.3 Tool Result',
    description: 'Return tool results to the model.',
    baseUrl: DEFAULT_SITE_URL,
  });
  assert.equal(lesson['@type'], 'LearningResource');
  assert.equal(lesson.inLanguage, 'en');
  assert.equal(lesson.educationalLevel, 'Beginner');
  assert.equal(lesson.isAccessibleForFree, true);
  assert.equal(lesson.url, `${DEFAULT_SITE_URL}/en/learn/build-agent/tool-result`);
  assert.deepEqual(lesson.isPartOf, {
    '@type': 'Course',
    name: 'Build an Agent from Scratch',
    url: `${DEFAULT_SITE_URL}/en/courses/build-agent`,
  });

  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Agent Lab', url: `${DEFAULT_SITE_URL}/en` },
    { name: 'Build an Agent', url: `${DEFAULT_SITE_URL}/en/courses/build-agent` },
    { name: '1.3 Tool Result', url: `${DEFAULT_SITE_URL}/en/learn/build-agent/tool-result` },
  ]);
  assert.equal(breadcrumb['@type'], 'BreadcrumbList');
  const items = breadcrumb.itemListElement as Array<Record<string, unknown>>;
  assert.equal(items.length, 3);
  assert.equal(items[0].position, 1);
  assert.equal(items[2].position, 3);
  assert.equal(items[2].item, `${DEFAULT_SITE_URL}/en/learn/build-agent/tool-result`);

  const payload = { '@type': 'Thing', name: '</script><script>alert(1)</script>' };
  const serialized = serializeJsonLd(payload);
  assert.ok(!serialized.includes('<'), 'serializeJsonLd 必须转义所有 < 字符');
  assert.deepEqual(JSON.parse(serialized), payload);
});

test('全站 6 种语言 × 3 门课 × 全部课时的标题、描述与 OpenGraph 均非空', async () => {
  for (const locale of LOCALES) {
    const [messages, localizedCourses] = await Promise.all([
      getMessages(locale),
      getLocalizedCourses(locale),
    ]);
    assert.ok(messages.meta.homeTitle.trim().length > 0, `${locale} homeTitle 为空`);
    assert.ok(messages.meta.homeDescription.trim().length > 0, `${locale} homeDescription 为空`);

    for (const course of localizedCourses) {
      assert.ok(course.title.trim().length > 0, `${locale}/${course.id} title 为空`);
      const summaryDesc = trimDescription(course.summary);
      assert.ok(summaryDesc.length > 0 && summaryDesc.length <= 160, `${locale}/${course.id} summary 异常`);

      const catalogOg = buildOpenGraph({
        locale,
        path: `/learn/${course.id}`,
        title: course.title,
        description: summaryDesc,
      });
      assert.equal(catalogOg.locale, LOCALE_META[locale].ogLocale);
      assert.equal(catalogOg.url, `/${locale}/learn/${course.id}`);

      const order = courseData[course.id as CourseId].order;
      for (const lessonId of order) {
        const lesson = await getLocalizedLesson(locale, course.id as CourseId, lessonId);
        assert.ok(lesson, `${locale}/${course.id}/${lessonId} 缺失`);
        assert.ok(lesson.title.trim().length > 0, `${locale}/${course.id}/${lessonId} title 为空`);
        const lessonDesc = trimDescription(lesson.goal);
        assert.ok(lessonDesc.length > 0 && lessonDesc.length <= 160, `${locale}/${course.id}/${lessonId} goal 异常`);
      }
    }
  }
});
