import assert from 'node:assert/strict';

// Caller owns the Ego page and space; these checks never create or finish one.
export async function checkChapterThree(page, exercises, id, resume = false) {
  const exercise = exercises[id];
  const read = () => page.evaluate(() => document.querySelector('.result-content')?.textContent ?? '');
  const edit = code => page.evaluate(code => monaco.editor.getModels()[0].setValue(code), code);
  const idle = () => page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'), undefined, { timeout: 20000 });
  const check = async () => { await page.press('loc=role:button[name="检查练习"]', 'Enter'); await idle(); return read(); };
  const run = async () => { await page.press('loc=role:button[name="运行代码"]', 'Enter'); await idle(); await page.press('loc=role:tab[name="输出"]', 'Enter'); return read(); };
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  if (!resume) {
  await edit(exercise.starter);
  const initial = await run();
  if (id === '3.11') assert.match(initial, /context_budget_exceeded/);
  else assert.match(initial, /"septemberYuan": 1500/);
  assert.match(await check(), /^未通过/);
  console.log(`${id}: real starter run exposes ${id === '3.11' ? 'context overflow before model dispatch' : '1500 yuan caused by missing online channel'}; checks fail`);

  }
  if (!await page.evaluate(() => document.querySelector('.exercise-help > details').open)) await page.press('loc=css:.exercise-help > details:first-of-type > summary', 'Enter');
  if (!await page.evaluate(() => document.querySelector('.exercise-help details details').open)) await page.press('loc=css:.exercise-help details details:first-of-type > summary', 'Enter');
  assert.equal(await page.evaluate(() => document.querySelector('.exercise-help details details').open), true);
  const draft = exercise.starter + '\n// 正在修复上下文的草稿';
  await edit(draft);
  await page.click('loc=role:button[name="查看参考实现"]');
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), draft);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.dismissDialog();
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), draft);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.acceptDialog();
  assert.match(await check(), /^通过/);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.check-row strong')].filter(el => el.textContent.startsWith('✓')).length), exercise.checks.length);
  const output = await run();
  if (id === '3.11') {
    assert.match(output, /"amountYuan": 1200/); assert.match(output, /"amountYuan": 1000/); assert.match(output, /"growthPercent": 20/);
  } else {
    assert.match(output, /"septemberYuan": 1000/); assert.match(output, /"status": "stale"/);
  }
  await page.press('loc=role:tab[name="执行轨迹"]', 'Enter');
  const requests = await page.evaluate(() => [...document.querySelectorAll('.trace-event')].filter(el => el.querySelector('summary')?.textContent.includes('模型请求')).map(el => el.textContent));
  assert.equal(requests.length, id === '3.11' ? 3 : 1);
  assert.ok(requests.every(text => text.includes('online')));
  const last = requests.at(-1);
  assert.match(last, /function_call_output/); assert.match(last, /s1/); assert.match(last, /s5/);
  const diagnostics = await page.evaluate(async () => {
    const model = monaco.editor.getModels()[0]; const factory = await monaco.typescript.getTypeScriptWorker();
    return (await (await factory(model.uri)).getSemanticDiagnostics(model.uri.toString())).filter(item => ![1108,1375,1378,1431,1432].includes(item.code)).map(item => item.code);
  });
  assert.deepEqual(diagnostics, []);
  console.log(`${id}: reference preview/cancel/application and all ${exercise.checks.length} checks pass; actual final request retains online, s5/s1 and tool pairing; Monaco semantic errors=0`);

  await edit(exercise.failureCode);
  await page.waitForFunction(() => document.querySelector('.stale-result')?.textContent.includes('代码已修改'));
  const failureOutput = await run();
  if (id === '3.11') { assert.match(failureOutput, /"amountYuan": 1800/); assert.match(failureOutput, /"growthPercent": 20/); }
  else { assert.match(failureOutput, /"septemberYuan": 1000/); }
  assert.match(await check(), /^未通过/);
  console.log(`${id}: ${id === '3.11' ? 'same 20% with wrong 1800/1500 amounts' : 'correct displayed amounts with the old bad model input'} is rejected`);
  await edit(exercise.reference); assert.match(await check(), /^通过/);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined, { timeout: 25000 });
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), exercise.reference);
  console.log(`${id}: repaired code draft survives page reload`);
}

export async function checkChapterThreeReading(page) {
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
  console.log('3.12: desktop tabs support Home, system dark/light and Geist are preserved; 390px mobile is read-only with example result and no horizontal overflow');
}
