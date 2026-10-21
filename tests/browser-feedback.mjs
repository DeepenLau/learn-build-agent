import assert from 'node:assert/strict';

// Use an existing ego-browser task page. This never creates or finishes a task space.
export async function runFeedbackChecks(page, url) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined, {timeout:20000});
  const evidence = [];
  const record = message => { evidence.push(message); console.log(message); };
  const read = () => page.evaluate(() => document.querySelector('.result-content').textContent);
  const code = () => page.evaluate(() => monaco.editor.getModels()[0].getValue());
  const edit = text => page.evaluate(text => monaco.editor.getModels()[0].setValue(text), text);
  const wait = () => page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'), undefined, {timeout:20000});
  async function check() { await page.click('loc=role:button[name="检查练习"]'); await wait(); return read(); }
  await page.click('loc=role:tab[name="验收"]'); assert.match(await read(), /尚未检查/);
  assert.match(await check(), /^未通过/);
  await page.click('loc=css:.exercise-help > details:first-of-type > summary');
  assert.equal(await page.evaluate(() => document.querySelector('.exercise-help details details').open), false);
  await page.click('loc=css:.exercise-help details details:first-of-type > summary');
  assert.equal(await page.evaluate(() => document.querySelector('.exercise-help details details').open), true);
  record('starter fails four observable requirements; hints reveal one level at a time');
  const edited = 'return { total: 42 };'; await edit(edited);
  await page.click('loc=role:button[name="查看参考实现"]'); assert.equal(await code(), edited);
  const reference = await page.evaluate(() => document.querySelector('.reference-preview pre').textContent);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.dismissDialog(); assert.equal(await code(), edited);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.acceptDialog(); assert.equal(await code(), reference);
  assert.match(await check(), /^通过/); assert.equal(await page.evaluate(() => [...document.querySelectorAll('.check-row strong')].filter(el => el.textContent.startsWith('✓')).length), 4);
  record('preview preserves draft; cancel preserves draft; confirmed application passes all four checks');
  assert.equal(await page.evaluate(() => document.querySelector('.model-quality')), null);
  const meta = await page.evaluate(() => document.querySelector('.result-meta').textContent);
  assert.match(meta, /课时 0.3 v2.*练习 v2\.1.*规则 v3/);
  await edit(reference + '\n// edited'); assert.match(await read(), /结果过期/);
  await edit(reference); assert.match(await read(), /结果过期/);
  assert.match(await check(), /^通过/); assert.notEqual(await page.evaluate(() => document.querySelector('.result-meta').textContent), meta);
  record('every edit expires checks even after reverting; recheck has its own id and frozen versions');
  await edit('console.log("通过"); return { region:"华东", amountYuan:1800 };'); assert.match(await check(), /^未通过/);
  record('printed success and hardcoded result fail changed-region, zero and decimal inputs');
  await edit('const value = 1;\nthrow new Error("定位错误");'); assert.match(await check(), /^未通过/);
  await page.click('loc=css:.check-row button >> nth=0');
  await page.waitForFunction(() => !!document.querySelector('.execution-source-line'));
  assert.match(await page.evaluate(() => document.querySelector('.run-hint').textContent), /第 2 行/);
  await edit('return 1');
  await page.waitForFunction(() => !document.querySelector('.execution-source-line'));
  assert.equal(await page.evaluate(() => document.querySelector('.check-row button').disabled), true);
  record('learner error locates actual snapshot line2; editing clears highlight and disables stale location');
  await edit(reference); await page.click('loc=role:button[name="检查练习"]'); await edit('return { total:0 };'); await wait(); assert.match(await read(), /结果过期/);
  assert.equal(await page.evaluate(() => document.querySelector('.exercise-feedback details pre').textContent), reference);
  record('editing during a check preserves original snapshot and expires its result');
  await edit('while(true) {}'); await page.click('loc=role:button[name="检查练习"]');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.run-toolbar button')].find(el => el.textContent.includes('检查练习')).disabled), true);
  await page.click('loc=role:button[name="停止检查"]'); await wait(); assert.match(await read(), /已停止/); assert.doesNotMatch(await read(), /✓ 已通过/);
  record('checking excludes duplicate start; stop never passes pending rules');
  return [...evidence, ...await runFeedbackRecoveryChecks(page, reference)];
}

export async function runFeedbackRecoveryChecks(page, reference) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:1440,height:960,deviceScaleFactor:1,mobile:false});
  const evidence = [];
  const record = message => { evidence.push(message); console.log(message); };
  const read = () => page.evaluate(() => document.querySelector('.result-content').textContent);
  const code = () => page.evaluate(() => monaco.editor.getModels()[0].getValue());
  const edit = text => page.evaluate(text => monaco.editor.getModels()[0].setValue(text), text);
  async function check() { await page.click('loc=role:button[name="检查练习"]'); await page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'), undefined, {timeout:20000}); return read(); }
  await edit(reference);
  // Dedicated Workers use their own network target, so redirect only this resource to a missing URL.
  await page.evaluate(() => {
    window.__feedbackNativeWorker = window.Worker;
    window.Worker = new Proxy(window.Worker, { construct(target, args) {
      if (String(args[0]).includes('exercise-worker.js')) args[0] = '/runtime/feedback-test-missing-worker.js';
      return Reflect.construct(target, args);
    } });
  });
  try { assert.match(await check(), /检查异常/); } finally { await page.evaluate(() => { window.Worker = window.__feedbackNativeWorker; delete window.__feedbackNativeWorker; }); }
  assert.match(await check(), /^通过/); record('unavailable Worker resource is check exception; retry recovers');
  await page.click('loc=role:button[name="恢复起点"]'); await page.dismissDialog(); assert.equal(await code(), reference);
  await page.click('loc=role:button[name="恢复起点"]'); await page.acceptDialog(); assert.match(await code(), /amountYuan: 0/); assert.match(await read(), /结果过期/);
  record('reset cancel preserves draft; confirmation expires prior pass');
  await page.click('loc=role:tab[name="验收"]'); await page.press('loc=role:tab[name="验收"]','Home');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '执行轨迹');
  await page.cdp('Emulation.setEmulatedMedia', {features:[{name:'prefers-color-scheme',value:'dark'}]});
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(255, 255, 255)');
  assert.match(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-sans')), /Geist/);
  record('result tabs support keyboard; dark theme and Geist mapping remain');
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
  // Ego automatic scrolling can time out in mobile emulation; keep the native click after scrolling.
  await page.evaluate(() => [...document.querySelectorAll('button')].find(button => button.textContent === '查看参考实现').scrollIntoView({block:'center'}));
  await page.click('loc=role:button[name="查看参考实现"]');
  assert.ok(await page.evaluate(() => document.querySelector('.reference-preview pre').textContent.includes('result.amountYuan')));
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('button')].filter(el => /应用参考实现|检查练习|运行代码|恢复起点/.test(el.textContent + el.getAttribute('aria-label'))).length), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.evaluate(() => document.querySelector('.mobile-switch').scrollIntoView({block:'center'}));
  await page.click('loc=role:tab[name="代码与结果"]'); assert.match(await page.evaluate(() => document.querySelector('.practice-panel').textContent), /手机可阅读.*示例结果/s);
  record('390px mobile offers readonly reference and labelled example, no editing/apply/run/check/reset and no horizontal overflow');
  return evidence;
}
