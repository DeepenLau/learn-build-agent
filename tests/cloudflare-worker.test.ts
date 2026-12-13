import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { type Env } from '../cloudflare/worker';

function createMockEnv(): { env: Env; fetchedUrls: string[] } {
  const fetchedUrls: string[] = [];
  const env: Env = {
    ASSETS: {
      async fetch(input: Request | URL | string) {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        fetchedUrls.push(url);
        return new Response('<html>404 Not Found</html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      },
    },
  };
  return { env, fetchedUrls };
}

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
