/**
 * Browser verification assertions for the conversational Blueprint Studio course.
 * Compatible with page.evaluate() in Playwright, CDP, or T3 preview_evaluate.
 */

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
  for (const forbidden of ['保留当前工程并使用所选参考', '标记本课已读', '查看我的工程快照']) {
    if (text.includes(forbidden)) {
      throw new Error(`Found retired dual-workspace control text: ${forbidden}`);
    }
  }
  return { railHeight: rect.height, path: location.pathname };
}

export function assertZeroHorizontalOverflow() {
  const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (overflow > 1) {
    throw new Error(`Horizontal overflow detected: ${overflow}px (scrollWidth=${document.documentElement.scrollWidth}, clientWidth=${document.documentElement.clientWidth})`);
  }
  return { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth };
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
