import assert from 'node:assert/strict';

// Browser full-flow seam: use the shared Ego task page and an isolated localhost port.
export async function checkInitialProgress(page) {
  const text = await page.evaluate(() => document.body.textContent);
  assert.match(text, /0\s*\/\s*64/);
  assert.match(text, /开始学习/);
}
export async function checkDraftReady(page) {
  assert.match(await page.evaluate(() => document.querySelector('.draft-toolbar')?.textContent ?? ''), /已保存|尚未修改/);
}
