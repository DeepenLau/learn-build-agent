import assert from 'node:assert/strict';

// Run on a caller-owned Ego page; this module never creates or finishes a task space.
export async function checkChapterZero(page, baseUrl, lessons, challengeOnly = false) {
  const evidence = [];
  const record = message => { evidence.push(message); console.log(message); };
  const read = () => page.evaluate(() => document.querySelector('.result-content')?.textContent ?? '');
  const edit = code => page.evaluate(code => monaco.editor.getModels()[0].setValue(code), code);
  const ready = () => page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined, {timeout:25000});
  const idle = () => page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'), undefined, {timeout:20000});
  async function visit(id) { await page.goto(`${baseUrl}/lessons/${id}`); await ready(); }
  async function check() {
    await page.evaluate(() => [...document.querySelectorAll('.run-toolbar button')].find(button => button.textContent.includes('检查练习')).scrollIntoView({block:'center'}));
    await page.click('loc=role:button[name="检查练习"]'); await idle(); return read(); }
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:1440,height:960,deviceScaleFactor:1,mobile:false});
  if (!challengeOnly) {
  await visit('0.12');
  await edit(lessons['0.12'].starter);
  await page.click('loc=role:button[name="运行代码"]'); await idle();
  assert.match(await read(), /invalid_request.*input/s);
  await edit(lessons['0.12'].reference); assert.match(await check(), /^通过/);
  record('0.12: actual starter error is visible, and repaired reference passes both input checks');

  await visit('0.8');
  await edit(lessons['0.8'].reference);
  await page.click('loc=role:button[name="运行代码"]'); await idle();
  await page.click('loc=role:tab[name="输出"]');
  const streamResult = await read();
  assert.match(streamResult, /stopped/); assert.match(streamResult, /华东销售额/);
  assert.doesNotMatch(streamResult, /华东销售额1800 元/);
  assert.match(await check(), /^通过/);
  record('0.8: actual stream keeps two chunks on close, and complete/interrupted fixtures pass');

  }
  await visit('0.13');
  await edit(lessons['0.13'].starter); assert.match(await check(), /^未通过/);
  await page.click('loc=css:.exercise-help > details:first-of-type > summary');
  await page.click('loc=css:.exercise-help details details:first-of-type > summary');
  assert.equal(await page.evaluate(() => document.querySelector('.exercise-help details details').open), true);
  const draft = lessons['0.13'].starter + '\n// 正在修改的草稿';
  await edit(draft);
  await page.click('loc=role:button[name="查看参考实现"]');
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), draft);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.dismissDialog();
  assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), draft);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.acceptDialog();
  assert.match(await check(), /^通过/);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.check-row strong')].filter(el => el.textContent.startsWith('✓')).length), 6);
  const diagnostics = await page.evaluate(async () => {
    const model = monaco.editor.getModels()[0];
    const worker = await monaco.typescript.getTypeScriptWorker();
    return (await (await worker(model.uri)).getSemanticDiagnostics(model.uri.toString())).filter(item => ![1108,1375,1378,1431,1432].includes(item.code)).map(item => item.code);
  });
  assert.deepEqual(diagnostics, []);
  await edit('return { month: "2026-10", region: "华南", amountYuan: 1200, sourceIds: ["s7", "s8"] };');
  assert.match(await check(), /^未通过/);
  await edit(lessons['0.13'].reference); assert.match(await check(), /^通过/);
  record('0.13: starter fails, hint/preview/cancel/application preserve expected draft state, six checks pass, constants fail, Monaco semantic errors = 0');

  await page.click('loc=role:tab[name="验收"]'); await page.press('loc=role:tab[name="验收"]','Home');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '执行轨迹');
  await page.cdp('Emulation.setEmulatedMedia', {features:[{name:'prefers-color-scheme',value:'light'}]});
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.cdp('Emulation.setEmulatedMedia', {features:[{name:'prefers-color-scheme',value:'dark'}]});
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), light);
  assert.match(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-sans')), /Geist/);
  record('desktop result tabs support Home; system light/dark themes and Geist mapping remain');

  await page.cdp('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('button')].filter(button => /应用参考实现|检查练习|运行代码|恢复起点/.test(button.textContent)).length), 0);
  await page.evaluate(() => document.querySelector('.mobile-switch').scrollIntoView({block:'center'}));
  await page.click('loc=role:tab[name="代码与结果"]');
  assert.match(await page.evaluate(() => document.querySelector('.practice-panel').textContent), /手机可阅读.*示例结果/s);
  record('390px mobile has readonly lesson/code/examples, no execution controls, and no page overflow');
  return evidence;
}

export async function checkEditorStandardLibrary(page, reference, expectedChecks = 6) {
  const diagnosticCodes = async code => page.evaluate(async code => {
    const model = monaco.editor.getModels()[0];
    model.setValue(code);
    const factory = await monaco.typescript.getTypeScriptWorker();
    const worker = await factory(model.uri);
    return (await worker.getSemanticDiagnostics(model.uri.toString())).filter(item => ![1108,1375,1378,1431,1432].includes(item.code)).map(item => item.code);
  }, code);
  assert.equal(await page.evaluate(() => monaco.typescript.typescriptDefaults.getCompilerOptions().target), 7);
  assert.deepEqual(await diagnosticCodes('const values = [[1], [2]].flatMap(row => row);\nreturn values.includes(2);'), []);
  assert.ok((await diagnosticCodes('const amount: number = "wrong";\nreturn amount;')).includes(2322));
  assert.deepEqual(await diagnosticCodes(reference), []);
  await page.evaluate(() => [...document.querySelectorAll('.run-toolbar button')].find(button => button.textContent.includes('检查练习')).scrollIntoView({block:'center'}));
  await page.click('loc=role:button[name="检查练习"]');
  await page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'), undefined, {timeout:20000});
  assert.match(await page.evaluate(() => document.querySelector('.result-content').textContent), /^通过/);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.check-row strong')].filter(el => el.textContent.startsWith('✓')).length), expectedChecks);
  console.log(`Monaco ES2020: includes and flatMap accepted, incompatible assignment still reports TS2322, reference passes non-wrapper diagnostics and all ${expectedChecks} checks`);
}
