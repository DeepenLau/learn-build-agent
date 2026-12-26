import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LOCALE, LOCALES, LOCALE_META } from '../src/i18n/config';
import { getMessages } from '../src/i18n/dictionaries';
import { getLocalizedGlossary } from '../src/i18n/glossary';
import { getLocalizedCourses, getLocalizedLesson } from '../src/i18n/lessons';
import { courses } from '../src/lib/courses';
import { GLOSSARY_CATEGORIES, GLOSSARY_ENTRIES } from '../src/lib/glossary';
import { courseData } from '../src/lib/lessons/catalog';
import type { CourseId } from '../src/lib/lessons/types';
import {
  buildBreadcrumbJsonLd,
  buildCourseJsonLd,
  buildDefinedTermSetJsonLd,
  buildFaqPageJsonLd,
  buildItemListJsonLd,
  buildLearningResourceJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  GITHUB_REPO_URL,
  MIT_LICENSE_URL,
  serializeJsonLd,
} from '../src/lib/seo/json-ld';
import {
  buildCourseMarkdown,
  buildGlossaryMarkdown,
  buildLlmsDocument,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildLocaleIndexMarkdown,
  getLlmsDocSlugs,
  htmlFragmentToMarkdown,
  llmsDocPath,
} from '../src/lib/seo/llms';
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

test('sitemap 覆盖首页、术语表、全部课程介绍页、目录页和课时（×6 语言）且带完整 hreflang', () => {
  const entries = buildSitemapEntries(DEFAULT_SITE_URL);
  const totalLessons = Object.values(courseData).reduce((sum, c) => sum + c.order.length, 0);
  const expectedRouteCount = 2 + courses.length * 2 + totalLessons; // `/` + `/glossary` + courses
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
    assert.equal(
      languages['x-default'],
      languages[DEFAULT_LOCALE],
      `${entry.url} 的 x-default 应指向默认语言 (${DEFAULT_LOCALE}) URL`,
    );
    assert.ok(Object.values(languages).includes(entry.url), `${entry.url} 应包含在自身的 alternates 中`);
  }

  // 抽检关键路径：首页、术语表、全部课程介绍页与目录页、首末课时
  assert.ok(urls.has(`${DEFAULT_SITE_URL}/en`));
  assert.ok(urls.has(`${DEFAULT_SITE_URL}/zh-CN`));
  for (const locale of LOCALES) {
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/${locale}/glossary`));
  }
  for (const course of courses) {
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/en${course.href}`));
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/ja${course.catalogHref}`));
    const order = courseData[course.id].order;
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/en/learn/${course.id}/${order[0]}`));
    assert.ok(urls.has(`${DEFAULT_SITE_URL}/es/learn/${course.id}/${order[order.length - 1]}`));
  }
});

test('robots 允许抓取（对检索型 AI 爬虫友好）并指向绝对路径的 sitemap.xml', () => {
  const config = buildRobots(DEFAULT_SITE_URL);
  assert.deepEqual(config.rules, { userAgent: '*', allow: '/' });
  assert.equal(config.sitemap, `${DEFAULT_SITE_URL}/sitemap.xml`);
});

test('JSON-LD 构造器输出增强实体图谱并转义 script 注入字符', async () => {
  const org = buildOrganizationJsonLd(DEFAULT_SITE_URL);
  assert.equal(org['@context'], 'https://schema.org');
  assert.equal(org['@type'], 'Organization');
  assert.equal(org['@id'], `${DEFAULT_SITE_URL}/#organization`);
  assert.equal(org.name, 'Agent Lab');
  assert.equal(org.url, `${DEFAULT_SITE_URL}/`);
  assert.deepEqual(org.sameAs, [GITHUB_REPO_URL]);
  assert.equal(typeof org.description, 'string');
  assert.ok((org.description as string).length > 10);
  assert.equal(org.logo, `${DEFAULT_SITE_URL}/share.jpg`);

  const site = buildWebSiteJsonLd({ locale: 'en', description: 'Learn Agents', baseUrl: DEFAULT_SITE_URL });
  assert.equal(site['@type'], 'WebSite');
  assert.equal(site['@id'], `${DEFAULT_SITE_URL}/en#website`);
  assert.equal(site.url, `${DEFAULT_SITE_URL}/en`);
  assert.equal(site.inLanguage, 'en');
  assert.equal((site.publisher as Record<string, unknown>)['@id'], `${DEFAULT_SITE_URL}/#organization`);

  // FAQPage 覆盖 6 语言首页问答
  for (const locale of LOCALES) {
    const messages = await getMessages(locale);
    const faq = buildFaqPageJsonLd({
      locale,
      items: messages.site.home.faqItems,
      baseUrl: DEFAULT_SITE_URL,
    });
    assert.equal(faq['@type'], 'FAQPage');
    assert.equal(faq.inLanguage, locale);
    const entities = faq.mainEntity as Array<Record<string, unknown>>;
    assert.equal(entities.length, messages.site.home.faqItems.length);
    assert.ok(entities.length >= 5);
    assert.equal(entities[0]['@type'], 'Question');
    assert.equal((entities[0].acceptedAnswer as Record<string, unknown>)['@type'], 'Answer');
  }

  // Course 增强字段：educationalLevel / teaches / hasPart / workExample(SoftwareSourceCode) / license
  const localizedHarness = (await getLocalizedCourses('zh-CN')).find((c) => c.id === 'agent-harness')!;
  const course = buildCourseJsonLd({
    locale: 'zh-CN',
    courseId: 'agent-harness',
    name: localizedHarness.title,
    description: localizedHarness.summary,
    chapters: localizedHarness.chapters,
    baseUrl: DEFAULT_SITE_URL,
  });
  assert.equal(course['@type'], 'Course');
  assert.equal(course['@id'], `${DEFAULT_SITE_URL}/zh-CN/courses/agent-harness#course`);
  assert.equal(course.url, `${DEFAULT_SITE_URL}/zh-CN/courses/agent-harness`);
  assert.equal(course.educationalLevel, 'Advanced');
  assert.equal(course.license, MIT_LICENSE_URL);
  assert.equal(course.isAccessibleForFree, true);
  assert.deepEqual(course.workExample, {
    '@type': 'SoftwareSourceCode',
    name: localizedHarness.title,
    programmingLanguage: 'TypeScript',
    codeRepository: GITHUB_REPO_URL,
    license: MIT_LICENSE_URL,
  });
  // teaches 仅包含核心主题章节，排除结业与选修标题
  const teaches = course.teaches as string[];
  assert.ok(Array.isArray(teaches) && teaches.length > 0 && teaches.length < localizedHarness.chapters.length);
  assert.ok(!teaches.includes('结业'));
  const parts = course.hasPart as Array<Record<string, unknown>>;
  assert.equal(parts.length, localizedHarness.chapters.length);
  assert.ok(Array.isArray(parts[0].hasPart) && (parts[0].hasPart as unknown[]).length > 0);
  assert.equal((course.provider as Record<string, unknown>)['@id'], `${DEFAULT_SITE_URL}/#organization`);
  assert.deepEqual(course.hasCourseInstance, {
    '@type': 'CourseInstance',
    courseMode: 'online',
    isAccessibleForFree: true,
    inLanguage: 'zh-CN',
  });

  // LearningResource 增强字段
  const lesson = buildLearningResourceJsonLd({
    locale: 'en',
    courseId: 'build-agent',
    courseName: 'Build an Agent from Scratch',
    lessonId: 'tool-result',
    name: '1.3 Tool Result',
    description: 'Return tool results to the model.',
    teaches: 'Return tool results to the model.',
    baseUrl: DEFAULT_SITE_URL,
  });
  assert.equal(lesson['@type'], 'LearningResource');
  assert.equal(lesson.inLanguage, 'en');
  assert.equal(lesson.educationalLevel, 'Beginner');
  assert.equal(lesson.teaches, 'Return tool results to the model.');
  assert.equal(lesson.license, MIT_LICENSE_URL);
  assert.equal(lesson.isAccessibleForFree, true);
  assert.deepEqual(lesson.workExample, {
    '@type': 'SoftwareSourceCode',
    name: '1.3 Tool Result',
    programmingLanguage: 'TypeScript',
    codeRepository: GITHUB_REPO_URL,
    license: MIT_LICENSE_URL,
  });
  assert.equal(lesson.url, `${DEFAULT_SITE_URL}/en/learn/build-agent/tool-result`);
  assert.deepEqual(lesson.isPartOf, {
    '@type': 'Course',
    '@id': `${DEFAULT_SITE_URL}/en/courses/build-agent#course`,
    name: 'Build an Agent from Scratch',
    url: `${DEFAULT_SITE_URL}/en/courses/build-agent`,
  });

  // 目录页 ItemList（关联 Course @id）
  const itemList = buildItemListJsonLd({
    name: 'Build an Agent · Catalog',
    description: 'Course catalog',
    url: `${DEFAULT_SITE_URL}/en/learn/build-agent`,
    about: {
      '@type': 'Course',
      '@id': `${DEFAULT_SITE_URL}/en/courses/build-agent#course`,
      name: 'Build an Agent from Scratch',
      url: `${DEFAULT_SITE_URL}/en/courses/build-agent`,
    },
    items: [
      { name: '0.1 First Call', url: `${DEFAULT_SITE_URL}/en/learn/build-agent/first-call` },
      { name: '0.2 Instructions', url: `${DEFAULT_SITE_URL}/en/learn/build-agent/instructions` },
    ],
  });
  assert.equal(itemList['@type'], 'ItemList');
  assert.equal((itemList.about as Record<string, unknown>)['@id'], `${DEFAULT_SITE_URL}/en/courses/build-agent#course`);
  assert.equal(itemList.numberOfItems, 2);
  const listEls = itemList.itemListElement as Array<Record<string, unknown>>;
  assert.equal(listEls[0].position, 1);
  assert.equal(listEls[1].url, `${DEFAULT_SITE_URL}/en/learn/build-agent/instructions`);

  // 术语表 DefinedTermSet / DefinedTerm
  const enGlossary = await getLocalizedGlossary('en');
  const termSet = buildDefinedTermSetJsonLd({
    locale: 'en',
    name: enGlossary.title,
    description: enGlossary.lead,
    terms: enGlossary.entries,
    baseUrl: DEFAULT_SITE_URL,
  });
  assert.equal(termSet['@type'], 'DefinedTermSet');
  assert.equal(termSet['@id'], `${DEFAULT_SITE_URL}/en/glossary#termset`);
  const terms = termSet.hasDefinedTerm as Array<Record<string, unknown>>;
  assert.equal(terms.length, GLOSSARY_ENTRIES.length);
  assert.equal(terms[0]['@type'], 'DefinedTerm');
  assert.equal(terms[0].inDefinedTermSet, `${DEFAULT_SITE_URL}/en/glossary#termset`);
  assert.ok((terms[0].url as string).startsWith(`${DEFAULT_SITE_URL}/en/glossary#`));

  // BreadcrumbList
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

  // XSS / script escape
  const payload = { '@type': 'Thing', name: '</script><script>alert(1)</script>' };
  const serialized = serializeJsonLd(payload);
  assert.ok(!serialized.includes('<'), 'serializeJsonLd 必须转义所有 < 字符');
  assert.deepEqual(JSON.parse(serialized), payload);
});

test('htmlFragmentToMarkdown 清洗 HTML 标签、列表、换行与实体为干净 Markdown', () => {
  assert.equal(
    htmlFragmentToMarkdown('调用 <code>createHarness({ extensions })</code> 并在 <code>a &lt; b &amp;&amp; b &gt; 0</code> 时返回。'),
    '调用 `createHarness({ extensions })` 并在 `a < b && b > 0` 时返回。',
  );
  assert.equal(
    htmlFragmentToMarkdown('Use <strong>Plan Mode</strong> with <code>`backtick`</code> safely.'),
    'Use **Plan Mode** with `` `backtick` `` safely.',
  );
  assert.equal(
    htmlFragmentToMarkdown('Mock model:<ul><li>No API key required.</li><li>Deterministic replies.</li></ul>'),
    'Mock model:\n\n- No API key required.\n- Deterministic replies.',
  );
  assert.equal(
    htmlFragmentToMarkdown('Steps:<ol><li>Read <code>src/a.ts</code></li><li>Run tests</li></ol>'),
    'Steps:\n\n1. Read `src/a.ts`\n2. Run tests',
  );
  assert.equal(
    htmlFragmentToMarkdown('Line one<br/>Line two'),
    'Line one\nLine two',
  );
  // Preserve non-HTML angle-bracket tokens (TypeScript generics & XML prompt tags)
  assert.equal(
    htmlFragmentToMarkdown('Returns Promise<boolean> inside <system-reminder> and <project_context>.'),
    'Returns Promise<boolean> inside <system-reminder> and <project_context>.',
  );
});

test('/llms.txt 与 /llms-full.txt 遵循规范并动态包含全部已注册课程、术语表与 6 语言链接', async () => {
  const llmsTxt = await buildLlmsTxt(DEFAULT_SITE_URL);
  assert.ok(llmsTxt.startsWith('# Agent Lab\n'), '/llms.txt 应以 H1 站点标题开头');
  assert.match(llmsTxt, /^> .*MIT.*QuickJS/m, '/llms.txt 摘要应说明 MIT 开源与 QuickJS 沙箱');
  assert.ok(llmsTxt.includes('## Courses'));
  assert.ok(llmsTxt.includes('## Glossary'));
  assert.ok(llmsTxt.includes('## Localized Documentation'));
  assert.ok(llmsTxt.includes('## Optional'));
  assert.ok(llmsTxt.includes(`${DEFAULT_SITE_URL}/llms-full.txt`));

  for (const course of courses) {
    assert.ok(
      llmsTxt.includes(`${DEFAULT_SITE_URL}${llmsDocPath('en', course.id)}`),
      `/llms.txt 缺少课程 ${course.id} 的 Markdown 链接`,
    );
  }
  for (const locale of LOCALES) {
    assert.ok(
      llmsTxt.includes(`${DEFAULT_SITE_URL}${llmsDocPath(locale, 'index')}`),
      `/llms.txt 缺少 ${locale} index.md 链接`,
    );
    assert.ok(
      llmsTxt.includes(`${DEFAULT_SITE_URL}${llmsDocPath(locale, 'glossary')}`),
      `/llms.txt 缺少 ${locale} glossary.md 链接`,
    );
  }

  const llmsFull = await buildLlmsFullTxt(DEFAULT_SITE_URL);
  assert.ok(llmsFull.length > 50_000, '/llms-full.txt 应包含完整语料');
  assert.ok(!llmsFull.includes('<code>'), '/llms-full.txt 不应残留原始 <code> 标签');
  const h1Count = llmsFull.split('\n').filter((line) => /^# /.test(line)).length;
  assert.equal(h1Count, 1, '/llms-full.txt 应仅有单个顶层 H1 标题');
  assert.ok(!llmsFull.includes('model:No key'), '/llms-full.txt 列表项不应粘连到前文');
  for (const course of courses) {
    const order = courseData[course.id].order;
    assert.ok(
      llmsFull.includes(`${DEFAULT_SITE_URL}/en/learn/${course.id}/${order[0]}`),
      `/llms-full.txt 缺少 ${course.id} 首课链接`,
    );
    assert.ok(
      llmsFull.includes(`${DEFAULT_SITE_URL}/en/learn/${course.id}/${order[order.length - 1]}`),
      `/llms-full.txt 缺少 ${course.id} 末课链接`,
    );
  }
});

test('按语言和课程生成的 Markdown 语料高信噪比、无原始 HTML 残留且非中日语言无中文及全角标点泄漏', async () => {
  const expectedSlugs = ['index.md', 'glossary.md', ...courses.map((c) => `${c.id}.md`)];
  assert.deepEqual(getLlmsDocSlugs(), expectedSlugs);
  assert.equal(await buildLlmsDocument('en', 'unknown.md', DEFAULT_SITE_URL), null);
  assert.equal(await buildLlmsDocument('en', 'index', DEFAULT_SITE_URL), null);

  // Match CJK ideographs + Chinese punctuation/fullwidth forms (Korean legitimately uses 「」/《》 quotes)
  const STRICT_NO_CJK_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;
  const KO_NO_CJK_RE = /[\u4e00-\u9fff、。，；！？]/;

  for (const locale of LOCALES) {
    const [indexMd, glossaryMd] = await Promise.all([
      buildLocaleIndexMarkdown(locale, DEFAULT_SITE_URL),
      buildGlossaryMarkdown(locale, DEFAULT_SITE_URL),
    ]);
    assert.ok(indexMd.startsWith('# '), `${locale}/index.md 缺少 H1`);
    assert.ok(glossaryMd.startsWith('# '), `${locale}/glossary.md 缺少 H1`);
    assert.ok(!indexMd.includes('<code>'), `${locale}/index.md 不应残留 HTML`);
    assert.ok(!glossaryMd.includes('<code>'), `${locale}/glossary.md 不应残留 HTML`);

    const cjkGuard = locale === 'ko' ? KO_NO_CJK_RE : (locale === 'en' || locale === 'es') ? STRICT_NO_CJK_RE : null;

    for (const course of courses) {
      const md = await buildCourseMarkdown(locale, course.id, DEFAULT_SITE_URL);
      assert.ok(md.startsWith('# '), `${locale}/${course.id}.md 缺少 H1`);
      assert.ok(!/<(?:code|ul|ol|li)\b/i.test(md), `${locale}/${course.id}.md 不应残留原始 HTML 标签`);
      if (locale !== 'en') {
        assert.doesNotMatch(md, /:\s*(Beginner|Intermediate|Advanced)\n/, `${locale}/${course.id}.md 难度标签未本地化`);
      }
      const order = courseData[course.id].order;
      assert.ok(
        md.includes(`${DEFAULT_SITE_URL}/${locale}/learn/${course.id}/${order[0]}`),
        `${locale}/${course.id}.md 缺少首课绝对链接`,
      );
      if (locale === 'zh-CN' && course.id === 'build-agent') {
        assert.ok(md.includes('**常见错误**'), 'zh-CN 课程 Markdown 应包含常见错误');
      }
      if (locale === 'en' && course.id === 'build-agent') {
        assert.ok(md.includes('Array<{ id, title, done }>'), 'en/build-agent.md 不应吞掉泛型尖括号');
        assert.ok(md.includes('Promise<boolean>'), 'en/build-agent.md 不应吞掉 Promise<boolean>');
        assert.match(md, /^\d+\. .*\n\n {3}- /m, 'en/build-agent.md 任务里的嵌套列表应缩进 3 空格');
      }
      if (locale === 'en' && course.id === 'coding-agent') {
        assert.ok(md.includes('<project_context>'), 'en/coding-agent.md 不应吞掉 <project_context>');
      }
      if (locale === 'en' && course.id === 'agent-harness') {
        assert.ok(md.includes('<system-reminder>'), 'en/agent-harness.md 不应吞掉 <system-reminder>');
        assert.ok(md.includes('<working-state>'), 'en/agent-harness.md 不应吞掉 <working-state>');
      }
      if (cjkGuard) {
        assert.doesNotMatch(md, cjkGuard, `${locale}/${course.id}.md 泄漏了 CJK 或中文标点`);
      }
    }

    if (cjkGuard) {
      assert.doesNotMatch(indexMd, cjkGuard, `${locale}/index.md 泄漏了 CJK 或中文标点`);
      assert.doesNotMatch(glossaryMd, cjkGuard, `${locale}/glossary.md 泄漏了 CJK 或中文标点`);
    }
  }
});

test('多语言术语表在 6 种语言下完整、链接有效且非中日语言无中文残留', async () => {
  for (const entry of GLOSSARY_ENTRIES) {
    assert.ok(entry.lessons.length > 0, `术语 ${entry.id} 必须关联至少一节实战课时`);
    for (const ref of entry.lessons) {
      assert.ok(
        courseData[ref.courseId]?.lessons[ref.lessonId],
        `术语 ${entry.id} 引用了不存在的课时 ${ref.courseId}/${ref.lessonId}`,
      );
    }
  }

  for (const locale of LOCALES) {
    const glossary = await getLocalizedGlossary(locale);
    assert.equal(glossary.categories.length, GLOSSARY_CATEGORIES.length);
    assert.equal(glossary.entries.length, GLOSSARY_ENTRIES.length);
    for (const entry of glossary.entries) {
      assert.ok(entry.term.trim().length > 0, `${locale}/${entry.id} term 为空`);
      assert.ok(entry.definition.trim().length > 20, `${locale}/${entry.id} definition 过短`);
      assert.ok(entry.engineeringNote.trim().length > 20, `${locale}/${entry.id} engineeringNote 过短`);
      for (const lesson of entry.lessons) {
        assert.ok(lesson.href.startsWith(`/${locale}/learn/`), `${locale}/${entry.id} 课时链接未本地化: ${lesson.href}`);
      }
    }
    if (locale !== 'zh-CN' && locale !== 'zh-TW' && locale !== 'ja') {
      assert.doesNotMatch(JSON.stringify(glossary), /[\u4e00-\u9fff]/, `${locale} glossary 泄漏了 CJK 字符`);
    }
  }
});

test('全站 6 种语言 × 3 门课 × 全部课时的标题、描述与 OpenGraph 均非空', async () => {
  for (const locale of LOCALES) {
    const [messages, localizedCourses] = await Promise.all([
      getMessages(locale),
      getLocalizedCourses(locale),
    ]);
    assert.ok(messages.meta.homeTitle.trim().length > 0, `${locale} homeTitle 为空`);
    assert.ok(messages.meta.homeDescription.trim().length > 0, `${locale} homeDescription 为空`);
    assert.ok(messages.meta.glossaryTitle.trim().length > 0, `${locale} glossaryTitle 为空`);
    assert.ok(messages.meta.glossaryDescription.trim().length > 0, `${locale} glossaryDescription 为空`);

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
