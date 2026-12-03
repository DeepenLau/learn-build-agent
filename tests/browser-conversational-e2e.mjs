#!/usr/bin/env node
/**
 * Browser & HTTP/SSR verification script for the conversational Blueprint Studio course.
 *
 * 1. Browser evaluation assertions (compatible with Playwright page.evaluate(), CDP, or T3 preview_evaluate):
 *    - assertSingleRailShell()
 *    - assertZeroHorizontalOverflow()
 *    - assertLightDomCodeHighlighting()
 *    - assertNoLegacyDraftWrite(sentinelRaw)
 *    - assertProjectChecksDeepLink()
 *    - assertEvaluationClearControl()
 *
 * 2. Zero-dependency runnable HTTP + SSR route verifier:
 *      pnpm build && pnpm start -p 4000
 *      node tests/browser-conversational-e2e.mjs --url http://127.0.0.1:4000
 *
 * 3. Full real-browser verification (Playwright / CDP / T3 preview_*):
 *    Open each route at 1440x900 (light & dark), 390x844, and prefers-reduced-motion,
 *    then evaluate the exported assert* functions in the page context.
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RETIRED_UI_TOKENS = [
  '保留当前工程并使用所选参考',
  '标记本课已读',
  '查看我的工程快照',
  '工程检查点保存代码',
];

export function assertSingleRailShell() {
  const rail = document.querySelector('.bp-top-rail');
  if (!rail) throw new Error('Missing unified .bp-top-rail header');
  const rect = rail.getBoundingClientRect();
  if (Math.abs(rect.height - 48) > 2) {
    throw new Error(`Expected 48px single-rail header, got ${rect.height}px`);
  }
  if (document.querySelector('.monaco-editor')) {
    throw new Error('Legacy Monaco editor DOM must not be mounted');
  }
  const text = document.body.innerText;
  for (const forbidden of RETIRED_UI_TOKENS) {
    if (text.includes(forbidden)) {
      throw new Error(`Found retired dual-workspace control text: ${forbidden}`);
    }
  }
  return { railHeight: rect.height, path: location.pathname };
}

export function assertZeroHorizontalOverflow() {
  const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (overflow > 1) {
    throw new Error(
      `Horizontal overflow detected: ${overflow}px (scrollWidth=${document.documentElement.scrollWidth}, clientWidth=${document.documentElement.clientWidth})`,
    );
  }
  return {
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  };
}

export function assertLightDomCodeHighlighting() {
  const tokens = document.querySelectorAll('.bp-code-token');
  if (tokens.length === 0) {
    throw new Error('Expected Shiki Light DOM .bp-code-token spans in code stage');
  }
  if (document.querySelector('.monaco-editor')) {
    throw new Error('Monaco editor must not exist on code stage');
  }
  return { tokenCount: tokens.length };
}

export function assertNoLegacyDraftWrite(sentinelRaw) {
  const current = localStorage.getItem('agent-lab:project-draft:v1:business-assistant');
  if (current !== sentinelRaw) {
    throw new Error('Legacy draft record in localStorage was unexpectedly mutated');
  }
  return { legacyDraftPreserved: true };
}

export function assertProjectChecksDeepLink() {
  const anchor = document.getElementById('project-checks');
  if (!anchor) {
    throw new Error('Missing #project-checks DOM anchor on lesson workspace');
  }
  const checksTab = Array.from(document.querySelectorAll('[role="tab"]')).find(node =>
    node.textContent?.includes('验收套件'),
  );
  if (!checksTab) {
    throw new Error('Missing 验收套件 tab inside #project-checks console');
  }
  return {
    anchorMounted: true,
    checksSelected: checksTab.getAttribute('aria-selected') === 'true',
  };
}

export function assertEvaluationClearControl() {
  const clearButton = Array.from(document.querySelectorAll('button')).find(node =>
    node.textContent?.includes('清空本类测试记录'),
  );
  if (!clearButton) {
    throw new Error('Missing explicit 清空本类测试记录 button in evaluation/ledger console');
  }
  return { clearControlVisible: true };
}

export const ROUTE_CHECKS = [
  {
    path: '/',
    name: 'Home (Blueprint Studio)',
    mustInclude: ['bp-top-rail', 'bp-code-token'],
    mustExclude: ['monaco-editor', ...RETIRED_UI_TOKENS],
  },
  {
    path: '/curriculum',
    name: 'Curriculum Blueprint',
    mustInclude: ['bp-top-rail', '108'],
    mustExclude: ['monaco-editor', ...RETIRED_UI_TOKENS],
  },
  {
    path: '/knowledge-map',
    name: 'Knowledge Map Ledger',
    mustInclude: ['bp-top-rail', '原知识点与新版工程位置映射'],
    mustExclude: ['monaco-editor', ...RETIRED_UI_TOKENS],
  },
  {
    path: '/project',
    name: 'Project Entry Redirect',
    mustInclude: ['bp-top-rail'],
    mustExclude: ['monaco-editor'],
  },
  {
    path: '/project/first-model-request',
    name: 'S1 Single-Round Lesson Workspace',
    mustInclude: ['bp-top-rail', '发出一次模型请求', '验收套件'],
    mustExclude: ['monaco-editor', '工程草稿', ...RETIRED_UI_TOKENS],
  },
  {
    path: '/project/evaluation-replay',
    name: 'S9 Evaluation Lesson Workspace',
    mustInclude: ['bp-top-rail', '工程评测', '验收套件'],
    mustExclude: ['monaco-editor', '工程草稿', ...RETIRED_UI_TOKENS],
  },
  {
    path: '/experience',
    name: 'Business Assistant Experience Workbench',
    mustInclude: ['bp-top-rail', 'data-host="web"', ':experience'],
    mustExclude: ['monaco-editor', 'IndexedDB (:experience)', ...RETIRED_UI_TOKENS],
  },
  {
    path: '/archive',
    name: 'Legacy 64-Lesson Archive',
    mustInclude: ['旧版'],
    mustExclude: ['monaco-editor'],
  },
];

export async function verifyServerRoutes(baseUrl, fetchImpl = fetch) {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const results = [];

  for (const route of ROUTE_CHECKS) {
    const url = `${normalizedBase}${route.path}`;
    const response = await fetchImpl(url, { redirect: 'follow' });
    if (!response.ok) {
      throw new Error(`[${route.name}] ${url} returned HTTP ${response.status}`);
    }
    const html = await response.text();
    for (const expected of route.mustInclude) {
      if (!html.includes(expected)) {
        throw new Error(`[${route.name}] ${url} missing expected marker: ${expected}`);
      }
    }
    for (const forbidden of route.mustExclude) {
      if (html.includes(forbidden)) {
        throw new Error(`[${route.name}] ${url} contains forbidden marker: ${forbidden}`);
      }
    }
    results.push({ path: route.path, name: route.name, status: response.status, bytes: html.length });
  }

  return results;
}

function parseCliBaseUrl(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--url' && argv[i + 1]) return argv[i + 1];
    if (argv[i].startsWith('--url=')) return argv[i].slice('--url='.length);
  }
  return process.env.BASE_URL || 'http://127.0.0.1:4000';
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const baseUrl = parseCliBaseUrl(process.argv.slice(2));
  verifyServerRoutes(baseUrl)
    .then(results => {
      console.log(`PASS: verified ${results.length} SSR/HTTP routes against ${baseUrl}`);
      for (const item of results) {
        console.log(`  - ${item.status} ${item.path} (${item.name}, ${item.bytes} bytes)`);
      }
      console.log(
        '\nBrowser verification note: run exported assertSingleRailShell / assertZeroHorizontalOverflow / assertLightDomCodeHighlighting / assertProjectChecksDeepLink / assertEvaluationClearControl in Playwright, CDP, or T3 preview_evaluate at 1440x900 (light/dark), 390x844, and prefers-reduced-motion.',
      );
    })
    .catch(error => {
      console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
      console.error('Tip: start the production server first via `pnpm build && pnpm start -p 4000`.');
      process.exitCode = 1;
    });
}
