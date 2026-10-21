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
export async function checkProgressAndNavigation(page, baseURL) {
  await page.click('loc=role:button[name="标记本节完成"]');
  assert.match(await page.evaluate(() => document.querySelector('.course-sidebar .learning-progress').textContent), /1\/64/);
  await page.click('loc=css:.overview-link');
  await page.waitForURL(`${baseURL}/`);
  await page.waitForFunction(() => document.querySelector('.course-start')?.textContent.includes('继续学习'));
  const counts = await page.evaluate(() => [...document.querySelectorAll('.learning-progress')].filter(node => node.getClientRects().length).map(node => node.textContent));
  assert.equal(counts.length, 2); counts.forEach(text => assert.match(text, /1\/64/));
  await page.click('loc=css:.course-start a');
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  await page.evaluate(() => monaco.editor.getModels()[0].setValue('// flush before navigating\nreturn 506;'));
  await page.click('loc=css:.course-sidebar a[href="/lessons/0.4"]');
  await page.waitForURL(`${baseURL}/lessons/0.4`);
  await page.click('loc=css:.course-sidebar a[href="/lessons/0.3"]');
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), '// flush before navigating\nreturn 506;');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), '// flush before navigating\nreturn 506;');
  assert.equal(await page.evaluate(() => document.querySelector('.lesson-completion button').getAttribute('aria-pressed')), 'true');
  return 'manual completion syncs both progress views; resume and pending-save navigation round-trip persist';
}
export async function fillQuota(page) {
  return page.evaluate(() => {
    let low = 0, high = 6 * 1024 * 1024;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      try { localStorage.setItem('course05:quota', 'x'.repeat(middle)); low = middle; }
      catch { high = middle; }
    }
    return low;
  });
}
export async function checkQuotaFailure(page) {
  await fillQuota(page);
  await page.evaluate(() => monaco.editor.getModels()[0].setValue(`// unsaved quota draft ${'x'.repeat(10000)}\nreturn 507;`));
  await page.waitForFunction(() => document.querySelector('.draft-toolbar')?.textContent.includes('保存失败'));
  assert.match(await page.evaluate(() => document.querySelector('.record-error').textContent), /容量不足/);
  await page.click('loc=css:.overview-link');
  await page.dismissDialog();
  assert.equal(await page.evaluate(() => location.pathname), '/lessons/0.3');
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /return 507/);
  return 'real localStorage quota failure preserves code; cancelling course navigation keeps editor';
}
// Historical 0.3 reference from 4b13a2d, checked against the original two-rule v1.
export const oldDraftCode = `// course.data 是右侧「销售数据」中的同一份模拟数据。
const sales = course.data;
const total: number = sales.reduce((sum, sale) => sum + sale.amount, 0);
console.log("销售额合计：", total);

// return 将结果交给网页；检查练习会用另一份数据验证。
return { total };`;
export const oldDraftRecord = { schema: 1, lessonId: '0.3', current: { code: oldDraftCode, lessonVersion: '1', exerciseVersion: '1', checksVersion: '1', updatedAt: '2026-10-20T12:00:00.000Z', apiKey: 'synthetic-platform-credential' }, archives: [], providerConfig: { apiKey: 'synthetic-platform-credential' } };
export async function checkMigration(page) {
  await page.click('loc=role:button[name="保留原稿并使用新起点"]'); await page.dismissDialog();
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), oldDraftCode);
  await fillQuota(page);
  await page.click('loc=role:button[name="保留原稿并使用新起点"]'); await page.acceptDialog();
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), oldDraftCode);
  assert.match(await page.evaluate(() => document.querySelector('.record-error').textContent), /无法可靠归档原稿/);
  await page.evaluate(() => localStorage.removeItem('course05:quota'));
  await page.click('loc=role:button[name="保留原稿并使用新起点"]'); await page.acceptDialog();
  await page.waitForFunction(() => !document.querySelector('.draft-version'));
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /amountYuan: 0/);
  assert.match(await page.evaluate(() => document.querySelector('.exercise-feedback').textContent), /结果过期/);
  await page.reload(); await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  assert.match(await page.evaluate(() => document.querySelector('.draft-archives').textContent), /已归档原稿（1）/);
  assert.equal(await page.evaluate(() => document.querySelector('.draft-archives pre').textContent), oldDraftCode);
  return 'migration cancel and real quota failure preserve old code; atomic migration archives original retrievably after reload';
}
export async function checkUnavailableStorage(page) {
  const script = await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { configurable:true, get() { throw new DOMException('Test storage blocked', 'SecurityError'); } });` });
  try {
    await page.reload(); await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    assert.match(await page.evaluate(() => document.querySelector('.draft-controls').textContent), /无法读取/);
    assert.match(await page.evaluate(() => document.querySelector('.learning-progress').textContent), /无法读取|保存失败/);
    await page.evaluate(() => monaco.editor.getModels()[0].setValue('// storage blocked but editing remains available\nreturn 517;'));
    assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /return 517/);
  } finally { await page.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier }); }
  return 'browser Storage API SecurityError is reported while editor remains usable';
}
export async function checkReplacements(page) {
  await page.evaluate(() => monaco.editor.getModels()[0].setValue('// keep this draft\nreturn 518;'));
  await page.click('loc=role:button[name="恢复起点"]'); await page.dismissDialog();
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /return 518/);
  await page.click('loc=role:button[name="恢复起点"]'); await page.acceptDialog();
  await page.waitForFunction(() => document.querySelector('.draft-toolbar')?.textContent.includes('已保存'));
  await page.reload(); await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /amountYuan: 0/);
  await page.evaluate(() => monaco.editor.getModels()[0].setValue('// reference cancel draft\nreturn 519;'));
  await page.click('loc=role:button[name="查看参考实现"]');
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /return 519/);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.dismissDialog();
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /return 519/);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.acceptDialog();
  await page.waitForFunction(() => document.querySelector('.draft-toolbar')?.textContent.includes('已保存'));
  await page.reload(); await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /amountYuan: result.amountYuan/);
  assert.match(await page.evaluate(() => document.querySelector('.draft-archives').textContent), /已归档原稿（1）/);
  return 'reset/reference cancel retain code; confirmed replacements alone persist through reload and keep archives';
}
// Start on 0.3 after checkQuotaFailure, with a prior course page in history.
export async function checkHistoryCancellation(page) {
  try { await page.evaluate(() => history.back()); }
  catch (error) { if (!/dialog/.test(error.message)) throw error; }
  await page.dismissDialog();
  assert.equal(await page.evaluate(() => location.pathname), '/lessons/0.3');
  assert.match(await page.evaluate(() => [...document.querySelectorAll('.lesson-article')].find(node => node.getClientRects().length)?.querySelector('h1').textContent ?? ''), /^0\.3 /);
  assert.equal(await page.evaluate(() => document.querySelector('.editor-state').textContent), '编辑器可用');
  await page.evaluate(() => monaco.editor.getModels()[0].setValue(`// still editable ${'x'.repeat(10000)}\nreturn 511;`));
  assert.match(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), /return 511/);
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), false);
  return 'failed-save back cancellation preserves URL, visible lesson and editable code; beforeunload marks unsaved departure cancelled';
}
