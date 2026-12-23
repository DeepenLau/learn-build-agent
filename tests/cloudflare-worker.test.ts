import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import worker, { prefersMarkdown, resolveMarkdownPath, type Env } from '../cloudflare/worker';
import { LOCALES } from '../src/i18n/config';
import { COURSE_IDS } from '../src/lib/lessons/types';

interface MockAsset {
  body: string;
  contentType: string;
  etag?: string;
  cacheControl?: string;
}

function createMockEnv(assets: Record<string, MockAsset> = {}): { env: Env; fetchedUrls: string[] } {
  const fetchedUrls: string[] = [];
  const mdMeta = (etag: string) => ({
    contentType: 'text/markdown; charset=utf-8',
    etag,
    cacheControl: 'public, max-age=3600',
  });
  const store: Record<string, MockAsset> = {
    '/404.html': { body: '<html>404 Not Found</html>', contentType: 'text/html; charset=utf-8' },
    '/en': { body: '<html>EN Home</html>', contentType: 'text/html; charset=utf-8' },
    '/zh-CN': { body: '<html>ZH Home</html>', contentType: 'text/html; charset=utf-8' },
    '/en/courses/build-agent': { body: '<html>EN Build Agent</html>', contentType: 'text/html; charset=utf-8' },
    '/en/courses/build-agent.txt': { body: '0:RSC_PAYLOAD', contentType: 'text/plain; charset=utf-8' },
    '/en/glossary': { body: '<html>EN Glossary</html>', contentType: 'text/html; charset=utf-8' },
    '/llms/en/index.md': { body: '# Agent Lab (en)\n', ...mdMeta('"etag-en-index"') },
    '/llms/zh-CN/index.md': { body: '# Agent Lab (zh-CN)\n', ...mdMeta('"etag-zh-index"') },
    '/llms/ja/agent-harness.md': { body: '# Agent Harness (ja)\n', ...mdMeta('"etag-ja-harness"') },
    '/llms/en/coding-agent.md': { body: '# Coding Agent (en)\n', ...mdMeta('"etag-en-coding"') },
    '/llms/en/build-agent.md': { body: '# Build an Agent (en)\n', ...mdMeta('"etag-en-build"') },
    '/llms/ko/build-agent.md': { body: '# Build an Agent (ko)\n', ...mdMeta('"etag-ko-build"') },
    '/llms/es/glossary.md': { body: '# Glosario (es)\n', ...mdMeta('"etag-es-glossary"') },
    '/llms/zh-TW/glossary.md': { body: '# 術語表 (zh-TW)\n', ...mdMeta('"etag-tw-glossary"') },
    ...assets,
  };

  const env: Env = {
    ASSETS: {
      async fetch(input: Request | URL | string) {
        const req = input instanceof Request ? input : new Request(input);
        fetchedUrls.push(req.url);
        const { pathname } = new URL(req.url);
        const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
        const hit = store[pathname] ?? store[normalized];
        if (!hit) {
          return new Response('Not Found', { status: 404 });
        }
        const headers = new Headers({ 'content-type': hit.contentType });
        if (hit.etag) headers.set('etag', hit.etag);
        if (hit.cacheControl) headers.set('cache-control', hit.cacheControl);
        if (hit.etag && req.headers.get('if-none-match') === hit.etag) {
          return new Response(null, { status: 304, headers });
        }
        return new Response(hit.body, { status: 200, headers });
      },
    },
  };
  return { env, fetchedUrls };
}

test('prefersMarkdown 正确解析 Accept 权重及通配符优先级并忽略浏览器默认头', () => {
  assert.equal(prefersMarkdown('text/markdown'), true);
  assert.equal(prefersMarkdown('text/markdown; charset=utf-8'), true);
  assert.equal(prefersMarkdown('text/markdown, text/html;q=0.8'), true);
  assert.equal(prefersMarkdown('text/markdown, text/html'), true);
  assert.equal(prefersMarkdown('text/x-markdown;q=0.9, */*;q=0.1'), true);
  assert.equal(prefersMarkdown('text/markdown;q=0.1, */*;q=1'), false);
  assert.equal(prefersMarkdown('text/markdown;q=0.5, text/*;q=0.8'), false);
  assert.equal(prefersMarkdown('text/html, text/markdown;q=0.5'), false);
  assert.equal(prefersMarkdown('text/markdown;q=0'), false);
  assert.equal(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'), false);
  assert.equal(prefersMarkdown('*/*'), false);
  assert.equal(prefersMarkdown(null), false);
});

test('resolveMarkdownPath 仅映射首页、课程介绍页、目录页与术语表页', () => {
  assert.equal(resolveMarkdownPath('en', '/'), '/llms/en/index.md');
  assert.equal(resolveMarkdownPath('zh-CN', '/glossary/'), '/llms/zh-CN/glossary.md');
  assert.equal(resolveMarkdownPath('ja', '/courses/agent-harness'), '/llms/ja/agent-harness.md');
  assert.equal(resolveMarkdownPath('ko', '/learn/coding-agent'), '/llms/ko/coding-agent.md');
  assert.equal(resolveMarkdownPath('en', '/courses/unknown-course'), null);
  assert.equal(resolveMarkdownPath('en', '/learn/build-agent/first-call'), null);
});

test('wrangler.jsonc 的 run_worker_first 按 LOCALES × COURSE_IDS 精确列出目录页且无负向排除规则', () => {
  const raw = readFileSync('wrangler.jsonc', 'utf8');
  const config = JSON.parse(raw) as { assets?: { run_worker_first?: string[] } };
  const ruleList = config.assets?.run_worker_first ?? [];
  const rules = new Set(ruleList);
  assert.ok(ruleList.length <= 100, `run_worker_first exceeds Cloudflare 100-rule limit: ${ruleList.length}`);
  assert.equal(
    ruleList.filter((r) => r.startsWith('!')).length,
    0,
    'negative run_worker_first rules prevent Worker 404.html / legacy redirect fallbacks',
  );
  assert.ok(rules.has('/'));
  for (const locale of LOCALES) {
    assert.ok(rules.has(`/${locale}`), `missing /${locale}`);
    assert.ok(rules.has(`/${locale}/`), `missing /${locale}/`);
    assert.ok(rules.has(`/${locale}/courses/*`), `missing /${locale}/courses/*`);
    assert.ok(!rules.has(`/${locale}/learn/*`), `should not use broad /${locale}/learn/*`);
    for (const courseId of COURSE_IDS) {
      assert.ok(rules.has(`/${locale}/learn/${courseId}`), `missing /${locale}/learn/${courseId}`);
      assert.ok(rules.has(`/${locale}/learn/${courseId}/`), `missing /${locale}/learn/${courseId}/`);
    }
    assert.ok(rules.has(`/${locale}/glossary`), `missing /${locale}/glossary`);
    assert.ok(rules.has(`/${locale}/glossary/`), `missing /${locale}/glossary/`);
  }
});

test('Cloudflare Worker 根路径按 Accept-Language 和 Cookie 协商语言并防止缓存串语', async () => {
  const { env } = createMockEnv();

  const zhRes = await worker.fetch(
    new Request('https://agentlab.deepen.dev/', {
      headers: { 'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8' },
    }),
    env,
  );
  assert.equal(zhRes.status, 307);
  assert.equal(zhRes.headers.get('location'), 'https://agentlab.deepen.dev/zh-CN');
  assert.equal(zhRes.headers.get('vary'), 'Accept-Language, Cookie');
  assert.equal(zhRes.headers.get('cache-control'), 'private, no-store');

  const cookieRes = await worker.fetch(
    new Request('https://agentlab.deepen.dev/?from=docs', {
      headers: {
        cookie: 'other=1; agent-lab-locale=ja',
        'accept-language': 'zh-CN,zh;q=0.9',
      },
    }),
    env,
  );
  assert.equal(cookieRes.status, 307);
  assert.equal(cookieRes.headers.get('location'), 'https://agentlab.deepen.dev/ja?from=docs');

  const fallbackRes = await worker.fetch(new Request('https://agentlab.deepen.dev/'), env);
  assert.equal(fallbackRes.status, 307);
  assert.equal(fallbackRes.headers.get('location'), 'https://agentlab.deepen.dev/en');
});

test('Cloudflare Worker 兼容带语言前缀与无前缀的旧版课程和课时重定向', async () => {
  const { env } = createMockEnv();

  const localizedLearn = await worker.fetch(new Request('https://agentlab.deepen.dev/zh-CN/learn'), env);
  assert.equal(localizedLearn.status, 307);
  assert.equal(localizedLearn.headers.get('location'), 'https://agentlab.deepen.dev/zh-CN#courses');

  const localizedLegacyLesson = await worker.fetch(
    new Request('https://agentlab.deepen.dev/zh-CN/learn/tool-result'),
    env,
  );
  assert.equal(localizedLegacyLesson.status, 308);
  assert.equal(
    localizedLegacyLesson.headers.get('location'),
    'https://agentlab.deepen.dev/zh-CN/learn/build-agent/tool-result',
  );

  const unprefixedLegacyLesson = await worker.fetch(
    new Request('https://agentlab.deepen.dev/learn/tool-result', {
      headers: { 'accept-language': 'ko-KR,ko;q=0.9' },
    }),
    env,
  );
  assert.equal(unprefixedLegacyLesson.status, 308);
  assert.equal(
    unprefixedLegacyLesson.headers.get('location'),
    'https://agentlab.deepen.dev/ko/learn/build-agent/tool-result',
  );

  const unprefixedHarnessCatalog = await worker.fetch(
    new Request('https://agentlab.deepen.dev/learn/agent-harness', {
      headers: { 'accept-language': 'en-US,en;q=0.9' },
    }),
    env,
  );
  assert.equal(unprefixedHarnessCatalog.status, 307);
  assert.equal(
    unprefixedHarnessCatalog.headers.get('location'),
    'https://agentlab.deepen.dev/en/learn/agent-harness',
  );

  // When /en/learn/agent-harness is absent in ASSETS, it must not redirect to build-agent
  const localizedHarnessCatalog = await worker.fetch(
    new Request('https://agentlab.deepen.dev/en/learn/agent-harness'),
    env,
  );
  assert.equal(localizedHarnessCatalog.status, 404);
  assert.equal(localizedHarnessCatalog.headers.get('location'), null);

  const legacyArchive = await worker.fetch(
    new Request('https://agentlab.deepen.dev/archive/v1', {
      headers: { 'accept-language': 'zh-TW,zh;q=0.9' },
    }),
    env,
  );
  assert.equal(legacyArchive.status, 308);
  assert.equal(legacyArchive.headers.get('location'), 'https://agentlab.deepen.dev/zh-TW#courses');
});

test('Cloudflare Worker 在浏览器普通请求下优先返回静态页面并附带 Vary: Accept', async () => {
  const { env } = createMockEnv();

  const htmlHome = await worker.fetch(
    new Request('https://agentlab.deepen.dev/en', {
      headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
    }),
    env,
  );
  assert.equal(htmlHome.status, 200);
  assert.equal(htmlHome.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(htmlHome.headers.get('vary'), 'Accept');
  assert.equal(await htmlHome.text(), '<html>EN Home</html>');

  // RSC static .txt payload under localized path must pass through unchanged even if Accept mentions text/markdown
  const rscPayload = await worker.fetch(
    new Request('https://agentlab.deepen.dev/en/courses/build-agent.txt', {
      headers: { accept: 'text/markdown' },
    }),
    env,
  );
  assert.equal(rscPayload.status, 200);
  assert.equal(await rscPayload.text(), '0:RSC_PAYLOAD');
});

test('Cloudflare Worker 支持 Accept: text/markdown 内容协商、合理缓存策略与 304 条件请求', async () => {
  const { env, fetchedUrls } = createMockEnv();

  // Localized home (with trailing slash) -> must revalidate instead of inheriting max-age=3600
  const zhHomeMd = await worker.fetch(
    new Request('https://agentlab.deepen.dev/zh-CN/', {
      headers: { accept: 'text/markdown' },
    }),
    env,
  );
  assert.equal(zhHomeMd.status, 200);
  assert.equal(zhHomeMd.headers.get('content-type'), 'text/markdown; charset=utf-8');
  assert.equal(zhHomeMd.headers.get('vary'), 'Accept');
  assert.equal(zhHomeMd.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.equal(zhHomeMd.headers.get('content-location'), '/llms/zh-CN/index.md');
  assert.equal(zhHomeMd.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await zhHomeMd.text(), '# Agent Lab (zh-CN)\n');

  // Conditional request with matching ETag -> 304 Not Modified
  const zhHome304 = await worker.fetch(
    new Request('https://agentlab.deepen.dev/zh-CN', {
      headers: { accept: 'text/markdown', 'if-none-match': '"etag-zh-index"' },
    }),
    env,
  );
  assert.equal(zhHome304.status, 304);
  assert.equal(zhHome304.headers.get('etag'), '"etag-zh-index"');
  assert.equal(zhHome304.headers.get('vary'), 'Accept');
  assert.equal(zhHome304.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.equal(zhHome304.headers.get('content-location'), '/llms/zh-CN/index.md');
  assert.equal(await zhHome304.text(), '');

  // Localized course overview
  const jaCourseMd = await worker.fetch(
    new Request('https://agentlab.deepen.dev/ja/courses/agent-harness', {
      headers: { accept: 'text/markdown, text/html;q=0.5' },
    }),
    env,
  );
  assert.equal(jaCourseMd.status, 200);
  assert.equal(jaCourseMd.headers.get('content-location'), '/llms/ja/agent-harness.md');
  assert.equal(jaCourseMd.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.equal(await jaCourseMd.text(), '# Agent Harness (ja)\n');

  // Localized course catalog
  const enCatalogMd = await worker.fetch(
    new Request('https://agentlab.deepen.dev/en/learn/coding-agent', {
      headers: { accept: 'text/markdown' },
    }),
    env,
  );
  assert.equal(enCatalogMd.status, 200);
  assert.equal(enCatalogMd.headers.get('content-location'), '/llms/en/coding-agent.md');
  assert.equal(await enCatalogMd.text(), '# Coding Agent (en)\n');

  // Localized glossary (HEAD request)
  const esGlossaryHead = await worker.fetch(
    new Request('https://agentlab.deepen.dev/es/glossary/', {
      method: 'HEAD',
      headers: { accept: 'text/markdown' },
    }),
    env,
  );
  assert.equal(esGlossaryHead.status, 200);
  assert.equal(esGlossaryHead.headers.get('content-type'), 'text/markdown; charset=utf-8');
  assert.equal(esGlossaryHead.headers.get('content-location'), '/llms/es/glossary.md');
  assert.equal(await esGlossaryHead.text(), '');

  // Unprefixed root negotiates locale -> private, no-store to avoid cross-locale cache poisoning
  const rootMd = await worker.fetch(
    new Request('https://agentlab.deepen.dev/', {
      headers: {
        accept: 'text/markdown',
        'accept-language': 'zh-CN,zh;q=0.9',
      },
    }),
    env,
  );
  assert.equal(rootMd.status, 200);
  assert.equal(rootMd.headers.get('content-type'), 'text/markdown; charset=utf-8');
  assert.equal(rootMd.headers.get('vary'), 'Accept, Accept-Language, Cookie');
  assert.equal(rootMd.headers.get('cache-control'), 'private, no-store');
  assert.equal(rootMd.headers.get('content-location'), '/llms/zh-CN/index.md');
  assert.equal(await rootMd.text(), '# Agent Lab (zh-CN)\n');

  // Unprefixed course & glossary with Cookie / Accept-Language
  const koCourseMd = await worker.fetch(
    new Request('https://agentlab.deepen.dev/courses/build-agent', {
      headers: {
        accept: 'text/markdown',
        cookie: 'agent-lab-locale=ko',
      },
    }),
    env,
  );
  assert.equal(koCourseMd.status, 200);
  assert.equal(koCourseMd.headers.get('content-location'), '/llms/ko/build-agent.md');
  assert.equal(koCourseMd.headers.get('vary'), 'Accept, Accept-Language, Cookie');
  assert.equal(koCourseMd.headers.get('cache-control'), 'private, no-store');

  const twGlossaryMd = await worker.fetch(
    new Request('https://agentlab.deepen.dev/glossary', {
      headers: {
        accept: 'text/markdown',
        'accept-language': 'zh-Hant-TW,zh;q=0.9',
      },
    }),
    env,
  );
  assert.equal(twGlossaryMd.status, 200);
  assert.equal(twGlossaryMd.headers.get('content-location'), '/llms/zh-TW/glossary.md');
  assert.equal(twGlossaryMd.headers.get('cache-control'), 'private, no-store');

  // Unknown course under Accept: text/markdown falls back gracefully to 404
  const unknownCourse = await worker.fetch(
    new Request('https://agentlab.deepen.dev/en/courses/nonexistent', {
      headers: { accept: 'text/markdown' },
    }),
    env,
  );
  assert.equal(unknownCourse.status, 404);
  assert.equal(fetchedUrls.at(-1), 'https://agentlab.deepen.dev/404.html');
});

test('Cloudflare Worker 对不存在的本地化路径和静态文件路径返回 404.html 且状态码为 404', async () => {
  const { env, fetchedUrls } = createMockEnv();

  const missingPage = await worker.fetch(new Request('https://agentlab.deepen.dev/zh-CN/not-a-page'), env);
  assert.equal(missingPage.status, 404);
  assert.equal(await missingPage.text(), '<html>404 Not Found</html>');
  assert.equal(fetchedUrls.at(-1), 'https://agentlab.deepen.dev/404.html');

  const missingAsset = await worker.fetch(new Request('https://agentlab.deepen.dev/missing.png'), env);
  assert.equal(missingAsset.status, 404);
  assert.equal(fetchedUrls.at(-1), 'https://agentlab.deepen.dev/404.html');
});
