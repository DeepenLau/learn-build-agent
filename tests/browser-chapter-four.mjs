import assert from 'node:assert/strict';

// Caller owns the page and task space. This helper does not navigate or finish it.
export async function checkChapterFour(page, exercises, id) {
  const exercise = exercises[id];
  const read = () => page.evaluate(() => document.querySelector('.result-content')?.textContent ?? '');
  const edit = code => page.evaluate(code => monaco.editor.getModels()[0].setValue(code), code);
  const idle = () => page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'), undefined, { timeout: 20000 });
  const check = async () => { await page.press('loc=role:button[name="检查练习"]', 'Enter'); await idle(); return read(); };
  const run = async () => { await page.press('loc=role:button[name="运行代码"]', 'Enter'); await idle(); await page.press('loc=role:tab[name="输出"]', 'Enter'); return read(); };
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await edit(exercise.starter);
  const original = await run();
  if (id === '4.13') assert.match(original, /validation_error/);
  else { assert.match(original, /"businessStatus": "completed"/); assert.match(original, /"growth": 0/); }
  assert.match(await check(), /^未通过/);
  if (id === '4.13') {
    await edit(exercise.failureCode);
    assert.match(await run(), /"amountCents": 580000/);
    assert.match(await check(), /^未通过/);
    console.log('4.13: actual starter fails before tool execution; month-only repair exposes 580000 cents from the incorrect OR filter and still fails checks');
  } else console.log('4.14: starter falsely claims completed/0 growth after the real tool failure; trusted checks reject it');
  if (!await page.evaluate(() => document.querySelector('.exercise-help > details').open)) await page.press('loc=css:.exercise-help > details:first-of-type > summary', 'Enter');
  if (!await page.evaluate(() => document.querySelector('.exercise-help details details').open)) await page.press('loc=css:.exercise-help details details:first-of-type > summary', 'Enter');
  assert.equal(await page.evaluate(() => document.querySelector('.exercise-help details details').open), true);
  const draft = exercise.starter + '\n// 正在定位错误的草稿';
  await edit(draft);
  await page.click('loc=role:button[name="查看参考实现"]');
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), draft);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.dismissDialog();
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), draft);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.acceptDialog();
  assert.match(await check(), /^通过/);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.check-row strong')].filter(el => el.textContent.startsWith('✓')).length), exercise.checks.length);
  const output = await run();
  if (id === '4.13') { assert.match(output, /"amountCents": 120000/); assert.match(output, /s7/); assert.match(output, /s8/); }
  else { assert.match(output, /"businessStatus": "partial"/); assert.match(output, /"amountCents": 180000/); assert.match(output, /"growth": null/); assert.match(output, /data_unavailable/); assert.match(output, /2026-09 查询/); }
  await page.press('loc=role:tab[name="执行轨迹"]', 'Enter');
  const trace = await page.evaluate(() => [...document.querySelectorAll('.trace-event')].map(el => ({ title: el.querySelector('summary')?.textContent, text: el.textContent })));
  const requests = trace.filter(item => item.title?.includes('模型请求'));
  assert.equal(requests.length, 2);
  assert.match(requests[1].text, /function_call_output/);
  if (id === '4.13') { assert.match(requests[1].text, /120000/); assert.match(requests[1].text, /s7/); }
  else {
    assert.match(requests[1].text, /s5/);
    const failureIndex = trace.findIndex(item => item.title?.includes('query_previous 失败'));
    assert.ok(failureIndex >= 0);
    assert.equal(trace.slice(failureIndex + 1).some(item => item.title?.includes('模型请求') || item.title?.includes('工具调用')), false);
  }
  const diagnostics = await page.evaluate(async () => {
    const model = monaco.editor.getModels()[0]; const factory = await monaco.typescript.getTypeScriptWorker();
    return (await (await factory(model.uri)).getSemanticDiagnostics(model.uri.toString())).filter(item => ![1108,1375,1378,1431,1432].includes(item.code)).map(item => item.code);
  });
  assert.deepEqual(diagnostics, []);
  console.log(`${id}: hint/preview/cancel/application, ${exercise.checks.length} rules, actual output, paired feedback and Monaco semantic diagnostics pass`);
  await edit(exercise.failureCode);
  await page.waitForFunction(() => document.querySelector('.stale-result')?.textContent.includes('代码已修改'));
  assert.match(await check(), /^未通过/);
  await edit(exercise.reference); assert.match(await check(), /^通过/);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined, { timeout: 25000 });
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), exercise.reference);
  console.log(`${id}: broken code makes prior checks stale and is rejected; repaired draft persists after reload`);
}

export async function checkChapterFourReading(page) {
  await page.press('loc=role:tab[name="验收"]', 'Enter'); await page.press('loc=role:tab[name="验收"]', 'Home');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '执行轨迹');
  await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), light);
  assert.match(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-sans')), /Geist/);
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('button')].filter(button => /应用参考实现|检查练习|运行代码|恢复起点/.test(button.textContent)).length), 0);
  await page.press('loc=role:tab[name="代码与结果"]', 'Enter');
  assert.match(await page.evaluate(() => document.querySelector('.practice-panel').textContent), /手机可阅读.*示例结果/s);
  console.log('4.14: desktop keyboard, light/dark and Geist pass; 390px mobile has readonly code/example result, no run controls and no page overflow');
}
