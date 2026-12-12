import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { findLineCommentIndex, translateCodeComments } from '../src/i18n/code-comments';
import { DEFAULT_LOCALE, getDirection, isComplexScript, isLocale, LOCALE_META, LOCALES } from '../src/i18n/config';
import { getMessages } from '../src/i18n/dictionaries';
import { formatMessage } from '../src/i18n/format';
import { getLessonOverlay, getLocalizedCourses, getLocalizedLesson } from '../src/i18n/lessons';
import type { LessonTranslation } from '../src/i18n/types';
import {
  getLocaleFromPathname,
  localeAlternates,
  localizedPath,
  negotiateLocale,
  normalizeLocale,
  routing,
  stripLocale,
} from '../src/i18n/routing';
import { proxy } from '../src/proxy';
import { courses } from '../src/lib/courses';
import { courseData } from '../src/lib/lessons/catalog';
import { codingProvided } from '../src/lib/lessons/coding/provided';
import { parsePractice } from '../src/lib/lessons/practice';
import type { CourseId } from '../src/lib/lessons/types';

const PLACEHOLDER_RE = /\{(\w+)\}/g;

function extractPlaceholders(s: string): string[] {
  return [...new Set([...s.matchAll(PLACEHOLDER_RE)].map((m) => m[1]))].sort();
}

function assertMessageParity(src: unknown, dst: unknown, path: string) {
  assert.equal(typeof dst, typeof src, `${path}: type mismatch`);
  if (Array.isArray(src)) {
    assert.ok(Array.isArray(dst), `${path}: expected array`);
    assert.equal(dst.length, src.length, `${path}: array length mismatch`);
    for (let i = 0; i < src.length; i++) {
      assertMessageParity(src[i], dst[i], `${path}[${i}]`);
    }
    return;
  }
  if (src && typeof src === 'object') {
    assert.ok(dst && typeof dst === 'object' && !Array.isArray(dst), `${path}: expected object`);
    const sObj = src as Record<string, unknown>;
    const dObj = dst as Record<string, unknown>;
    assert.deepEqual(Object.keys(dObj).sort(), Object.keys(sObj).sort(), `${path}: keys mismatch`);
    for (const k of Object.keys(sObj)) {
      assertMessageParity(sObj[k], dObj[k], path ? `${path}.${k}` : k);
    }
    return;
  }
  if (typeof src === 'string') {
    const s = dst as string;
    assert.ok(s.trim().length > 0, `${path}: empty string`);
    assert.deepEqual(extractPlaceholders(s), extractPlaceholders(src), `${path}: placeholder mismatch`);
    // Ensure balanced curly braces for ICU MessageFormat
    let depth = 0;
    for (const ch of s) {
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      assert.ok(depth >= 0, `${path}: unmatched closing brace in "${s}"`);
    }
    assert.equal(depth, 0, `${path}: unclosed brace in "${s}"`);
  }
}

test('支持 20 种主流语言，且路由配置与元信息一致', () => {
  assert.equal(LOCALES.length, 20);
  assert.equal(routing.locales.length, 20);
  assert.equal(routing.defaultLocale, DEFAULT_LOCALE);
  assert.equal(DEFAULT_LOCALE, 'en');
  for (const locale of LOCALES) {
    assert.ok(isLocale(locale));
    assert.ok(LOCALE_META[locale].nativeName.length > 0);
    assert.ok(LOCALE_META[locale].englishName.length > 0);
    assert.ok(LOCALE_META[locale].ogLocale.length > 0);
  }
  assert.equal(getDirection('ar'), 'rtl');
  assert.equal(getDirection('en'), 'ltr');
  assert.equal(getDirection('zh-CN'), 'ltr');
  assert.equal(isComplexScript('ar'), true);
  assert.equal(isComplexScript('hi'), true);
  assert.equal(isComplexScript('th'), true);
  assert.equal(isComplexScript('en'), false);
});

test('语言标签规范化与协商（Cookie 优先、Accept-Language 权重排序、中文简繁区分）', () => {
  assert.equal(normalizeLocale('zh-HK'), 'zh-TW');
  assert.equal(normalizeLocale('zh-Hant-TW'), 'zh-TW');
  assert.equal(normalizeLocale('zh-SG'), 'zh-CN');
  assert.equal(normalizeLocale('zh'), 'zh-CN');
  assert.equal(normalizeLocale('en-US'), 'en');
  assert.equal(normalizeLocale('pt-BR'), 'pt');
  assert.equal(normalizeLocale('es-419'), 'es');
  assert.equal(normalizeLocale('in-ID'), 'id');
  assert.equal(normalizeLocale('xx-YY'), null);

  assert.equal(negotiateLocale('ja', 'en-US,en;q=0.9'), 'ja');
  assert.equal(negotiateLocale(null, 'fr-CA;q=0.7, de-DE;q=0.9, en;q=0.5'), 'de');
  assert.equal(negotiateLocale(null, 'zh-Hant,zh;q=0.8,en;q=0.5'), 'zh-TW');
  assert.equal(negotiateLocale(null, 'zh-CN,zh;q=0.9'), 'zh-CN');
  assert.equal(negotiateLocale(null, 'xx-YY'), 'en');
  assert.equal(negotiateLocale(null, null), 'en');
});

test('proxy 默认按浏览器 Accept-Language 跳转，且访问带语言前缀的链接不静默改写 Cookie', () => {
  const cases: [string, string][] = [
    ['zh-CN,zh;q=0.9', '/zh-CN'],
    ['zh', '/zh-CN'],
    ['zh-HK,zh;q=0.9', '/zh-TW'],
    ['en-US,en;q=0.9', '/en'],
    ['ja,en;q=0.5', '/ja'],
    ['ar-SA', '/ar'],
    ['sv-SE,sv;q=0.9', '/en'],
    ['', '/en'],
  ];
  for (const [acceptLanguage, expectedPath] of cases) {
    const req = new NextRequest('http://localhost:4000/', {
      headers: acceptLanguage ? { 'accept-language': acceptLanguage } : {},
    });
    const res = proxy(req);
    assert.equal(new URL(res.headers.get('location')!).pathname, expectedPath, `Accept-Language: ${acceptLanguage}`);
    assert.equal(res.headers.get('set-cookie'), null);
  }

  // Visiting /zh-CN directly with an English browser must NOT overwrite the user's browser-language default via cookie
  const directVisit = new NextRequest('http://localhost:4000/zh-CN', {
    headers: { 'accept-language': 'en-US,en;q=0.9' },
  });
  const directRes = proxy(directVisit);
  assert.equal(directRes.headers.get('set-cookie'), null);

  // Explicit cookie set by language switcher overrides Accept-Language
  const withCookie = new NextRequest('http://localhost:4000/', {
    headers: { cookie: 'agent-lab-locale=ko', 'accept-language': 'en-US,en;q=0.9' },
  });
  assert.equal(new URL(proxy(withCookie).headers.get('location')!).pathname, '/ko');
});

test('路径本地化、前缀剥离与 hreflang alternates 生成', () => {
  assert.equal(localizedPath('en', '/'), '/en');
  assert.equal(localizedPath('en', '/courses/build-agent'), '/en/courses/build-agent');
  assert.equal(localizedPath('ja', '/zh-CN/learn/build-agent/first-call'), '/ja/learn/build-agent/first-call');
  assert.equal(localizedPath('ar', '#courses'), '/ar#courses');
  assert.equal(getLocaleFromPathname('/ko/learn/coding-agent'), 'ko');
  assert.equal(getLocaleFromPathname('/unknown/page'), null);
  assert.equal(stripLocale('/zh-TW/learn/build-agent'), '/learn/build-agent');
  assert.equal(stripLocale('/en'), '/');
  assert.equal(stripLocale('/courses/build-agent'), '/courses/build-agent');

  const alts = localeAlternates('/courses/build-agent');
  assert.equal(Object.keys(alts).length, 21); // 20 locales + x-default
  assert.equal(alts['x-default'], '/courses/build-agent');
  assert.equal(alts.ja, '/ja/courses/build-agent');
  assert.equal(alts.ar, '/ar/courses/build-agent');
});

test('模板插值 formatMessage', () => {
  assert.equal(formatMessage('共 {total} 项，通过 {passed} 项', { total: 5, passed: 5 }), '共 5 项，通过 5 项');
  assert.equal(formatMessage('Hello {name} {missing}', { name: 'Agent' }), 'Hello Agent {missing}');
});

test('全部 20 种语言的 UI 词典与 zh-CN 结构、数组长度及占位符完全一致', async () => {
  const base = await getMessages('zh-CN');
  for (const locale of LOCALES) {
    const dict = await getMessages(locale);
    assertMessageParity(base, dict, locale);
  }

  // Spot-check scripts to guarantee genuine translations
  assert.match((await getMessages('ar')).site.home.heroHeading, /[\u0600-\u06FF]/);
  assert.match((await getMessages('hi')).site.home.heroHeading, /[\u0900-\u097F]/);
  assert.match((await getMessages('th')).site.home.heroHeading, /[\u0E00-\u0E7F]/);
  assert.match((await getMessages('ja')).site.home.heroHeading, /[\u3040-\u30FF\u4E00-\u9FFF]/);
  assert.match((await getMessages('ko')).site.home.heroHeading, /[\uAC00-\uD7AF]/);
  assert.match((await getMessages('ru')).site.home.heroHeading, /[\u0400-\u04FF]/);
  assert.match((await getMessages('uk')).site.home.heroHeading, /[\u0400-\u04FF]/);
});

test('全部 20 种语言的课程、章节与 78 节课时翻译完整且结构一致', async () => {
  for (const locale of LOCALES) {
    const localizedCourses = await getLocalizedCourses(locale);
    assert.equal(localizedCourses.length, courses.length);
    for (const c of localizedCourses) {
      assert.ok(c.href.startsWith(`/${locale}/`));
      assert.ok(c.catalogHref.startsWith(`/${locale}/`));
      assert.ok(c.title.trim().length > 0);
      assert.ok(c.summary.trim().length > 0);
      assert.ok(c.catalogIntro.trim().length > 0);
    }

    if (locale === 'zh-CN') continue;
    const overlay = await getLessonOverlay(locale);
    assert.ok(overlay, `${locale}: missing lesson overlay`);

    for (const courseId of ['build-agent', 'coding-agent'] as CourseId[]) {
      const data = courseData[courseId];
      assert.ok(overlay.courses[courseId], `${locale}: missing course ${courseId}`);
      for (const ch of data.chapters) {
        const chTr = overlay.chapters[courseId]?.[String(ch.n)];
        assert.ok(chTr?.title.trim(), `${locale}: missing chapter ${courseId}/${ch.n} title`);
        assert.ok(chTr?.goal.trim(), `${locale}: missing chapter ${courseId}/${ch.n} goal`);
      }
      for (const id of data.order) {
        const base = data.lessons[id];
        const tr: LessonTranslation | undefined = overlay.lessons[courseId]?.[id];
        assert.ok(tr, `${locale}: missing lesson ${courseId}/${id}`);
        assert.ok(tr.chapter.trim(), `${locale}/${courseId}/${id}: empty chapter`);
        assert.ok(tr.title.trim(), `${locale}/${courseId}/${id}: empty title`);
        assert.ok(tr.goal.trim(), `${locale}/${courseId}/${id}: empty goal`);
        assert.equal(tr.body.length, base.body.length, `${locale}/${courseId}/${id}: body length mismatch`);
        assert.equal(tr.task.length, base.task.length, `${locale}/${courseId}/${id}: task length mismatch`);
        assert.equal(tr.hints.length, base.hints.length, `${locale}/${courseId}/${id}: hints length mismatch`);
        assert.equal(tr.api.length, base.api.length, `${locale}/${courseId}/${id}: api length mismatch`);
        assert.equal(tr.checks.length, base.checks.length, `${locale}/${courseId}/${id}: checks length mismatch`);
        assert.ok(tr.after.trim(), `${locale}/${courseId}/${id}: empty after`);
        assert.ok(tr.tryNext.trim(), `${locale}/${courseId}/${id}: empty tryNext`);
        if (base.predict) {
          assert.ok(tr.predict, `${locale}/${courseId}/${id}: missing predict`);
          assert.equal(tr.predict.options.length, base.predict.options.length, `${locale}/${courseId}/${id}: predict options length mismatch`);
        }
        if (base.modelTip) {
          assert.ok(tr.modelTipWhy?.trim(), `${locale}/${courseId}/${id}: missing modelTipWhy`);
        }
        // Check HTML tag balance in body/task/hints
        for (const html of [...tr.body, ...tr.task, ...tr.hints]) {
          assert.equal(
            (html.match(/<code>/g) ?? []).length,
            (html.match(/<\/code>/g) ?? []).length,
            `${locale}/${courseId}/${id}: unbalanced <code>`,
          );
        }
      }
    }

    // Verify getLocalizedLesson preserves exact line counts, pending markers, and executable checks
    const baseFirst = courseData['build-agent'].lessons['first-call'];
    const localizedFirst = await getLocalizedLesson(locale, 'build-agent', 'first-call');
    assert.ok(localizedFirst);
    assert.equal(localizedFirst.starter.split('\n').length, baseFirst.starter.split('\n').length);
    assert.equal(localizedFirst.practice.split('\n').length, baseFirst.practice.split('\n').length);
    assert.deepEqual(parsePractice(localizedFirst.practice).pending, parsePractice(baseFirst.practice).pending);
    assert.equal(localizedFirst.checks.length, baseFirst.checks.length);
    assert.equal(typeof localizedFirst.checks[0].test, 'function');
  }
});

test('代码注释替换保留字符串字面量（如 URL）且不改变行数和占位标记', () => {
  const sample = 'const url = "https://api.openai.com/v1"; // 接口地址\n@@  return url;\n';
  const out = translateCodeComments(sample, { '接口地址': 'API endpoint' });
  assert.equal(out, 'const url = "https://api.openai.com/v1"; // API endpoint\n@@  return url;\n');
  assert.equal(findLineCommentIndex('const u = "https://example.com";'), -1);
});

test('全部 19 种目标语言完整翻译了所有 78 节课时及已提供预览中的代码注释', async () => {
  const requiredComments = new Set<string>();
  const collect = (text: string) => {
    const k = text.trim();
    if (k && /[\u4e00-\u9fff]/.test(k)) requiredComments.add(k);
  };
  for (const data of Object.values(courseData)) {
    for (const id of data.order) {
      const l = data.lessons[id];
      for (const src of [l.starter, l.practice]) {
        for (const raw of src.split('\n')) {
          const line = raw.startsWith('@@') || raw.startsWith('@?') ? raw.slice(2) : raw;
          const idx = findLineCommentIndex(line);
          if (idx >= 0) collect(line.slice(idx + 2));
        }
      }
    }
  }
  for (const src of Object.values(codingProvided)) {
    if (src.kind === 'sim' && src.code) {
      for (const line of src.code.split('\n')) {
        const idx = findLineCommentIndex(line);
        if (idx >= 0) collect(line.slice(idx + 2));
      }
    }
    if (src.kind === 'code' && src.extras) {
      for (const ex of src.extras) {
        for (const p of ex.patches) {
          if ('comment' in p && p.comment) collect(p.comment);
        }
      }
    }
  }

  for (const locale of LOCALES) {
    if (locale === 'zh-CN') continue;
    const overlay = await getLessonOverlay(locale);
    assert.ok(overlay?.codeComments, `${locale}: missing codeComments`);
    assert.ok(overlay.provided?.['coding-agent']?.sinceFormat?.includes('{num}'), `${locale}: missing sinceFormat`);

    for (const key of requiredComments) {
      const val = overlay.codeComments[key];
      assert.ok(typeof val === 'string' && val.trim().length > 0, `${locale}: missing comment translation for "${key}"`);
      assert.ok(!/[\r\n]/.test(val), `${locale}: newline in translated comment for "${key}"`);
    }

    // For all non-Chinese/Japanese locales, ensure zero Chinese comments remain in translated lessons
    if (locale !== 'zh-TW' && locale !== 'ja') {
      const localized = await getLocalizedLesson(locale, 'build-agent', 'tool-result');
      assert.ok(localized);
      for (const src of [localized.starter, localized.practice]) {
        for (const raw of src.split('\n')) {
          const line = raw.startsWith('@@') || raw.startsWith('@?') ? raw.slice(2) : raw;
          const idx = findLineCommentIndex(line);
          if (idx >= 0) {
            assert.doesNotMatch(line.slice(idx + 2), /[\u4e00-\u9fff]/, `${locale}: untranslated CJK comment in tool-result: ${line}`);
          }
        }
      }
    }
  }
});
