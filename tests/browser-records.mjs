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
export async function checkSaveRestore(page, baseURL) {
  await page.goto(`${baseURL}/lessons/0.3`);
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  await page.evaluate(() => { const model = monaco.editor.getModels()[0]; model.setValue('// first revision\nreturn 1;'); model.setValue('// newest revision\nreturn 305;'); });
  assert.match(await page.evaluate(() => document.querySelector('.draft-toolbar').textContent), /保存中/);
  await page.waitForFunction(() => document.querySelector('.draft-toolbar')?.textContent.includes('已保存'));
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), '// newest revision\nreturn 305;');
  return 'rapid revisions save current code and restore after reload';
}
