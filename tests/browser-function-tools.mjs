import assert from 'node:assert/strict';

// Uses a caller-owned Ego page. No task-space creation, cleanup, or global storage changes.
export async function checkFunctionTools(page, baseUrl, lessons) {
  const evidence = [];
  const record = message => { evidence.push(message); console.log(message); };
  const result = () => page.evaluate(() => document.querySelector('.result-content')?.textContent ?? '');
  const edit = code => page.evaluate(code => monaco.editor.getModels()[0].setValue(code), code);
  const ready = () => page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用',undefined,{timeout:25000});
  const idle = () => page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'),undefined,{timeout:20000});
  async function check() {
    // Ego automatic scrolling can leave this sticky toolbar behind another panel after applying a reference.
    await page.evaluate(() => [...document.querySelectorAll(".run-toolbar button")].find(button=>button.textContent.includes("检查练习")).scrollIntoView({block:"center"}));
    await page.click('loc=role:button[name="检查练习"]'); await idle(); return result();
  }
  async function visit(id) { await page.goto(`${baseUrl}/lessons/${id}`); await ready(); }
  async function diagnostics(code) {
    await edit(code);
    return page.evaluate(async () => {
      const model = monaco.editor.getModels()[0];
      const factory = await monaco.typescript.getTypeScriptWorker();
      return (await (await factory(model.uri)).getSemanticDiagnostics(model.uri.toString())).filter(item=>![1108,1375,1378,1431,1432].includes(item.code)).map(item=>({code:item.code,message:item.messageText}));
    });
  }
  await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await visit('2.4');
  await edit(lessons['2.4'].starter); assert.match(await check(),/^未通过/);
  assert.deepEqual(await diagnostics(lessons['2.4'].reference),[]);
  const typeErrors = await diagnostics('const shape = course.z.object({month:course.z.string()});\nconst value = shape.parse({month:"2026-10"});\nconst amount: number = value.month;\nreturn amount;');
  assert.ok(typeErrors.some(error=>[2322].includes(error.code)),JSON.stringify(typeErrors));
  await edit(lessons['2.4'].reference); assert.match(await check(),/^通过/);
  assert.equal(await page.evaluate(()=>document.querySelectorAll('.check-row').length),7);
  await edit(lessons['2.4'].reference.replace('sum + row.amountCents','sum + row.amountCents * 2'));
  await page.click('loc=role:button[name="运行代码"]'); await idle();
  await page.click('loc=role:tab[name="输出"]'); assert.match(await result(),/360000/);
  assert.match(await check(),/^未通过/);
  await edit(lessons['2.4'].reference); assert.match(await check(),/^通过/);
  record('2.4: changing learner callback doubles actual total to 360000 and fails checks; real Monaco accepts Zod reference, infers parsed month as string, rejects incompatible assignment; invalid-month starter fails and seven real Worker checks pass');

  await visit('2.12'); await edit(lessons['2.12'].starter); assert.match(await check(),/^未通过/);
  await page.click('loc=css:.exercise-help > details:first-of-type > summary');
  await page.click('loc=css:.exercise-help details details:first-of-type > summary');
  assert.equal(await page.evaluate(()=>document.querySelector('.exercise-help details details').open),true);
  await page.click('loc=role:button[name="查看参考实现"]');
  assert.equal(await page.evaluate(()=>monaco.editor.getModels()[0].getValue()),lessons['2.12'].starter);
  await page.click('loc=role:button[name="应用参考实现"]'); await page.acceptDialog();
  assert.match(await check(),/^通过/);
  assert.deepEqual(await diagnostics(lessons['2.12'].reference),[]);
  await edit(lessons['2.12'].reference.replace('await course.tool(item.name,parsed.data,item.call_id)','salesByRegion(parsed.data)'));
  assert.match(await check(),/^未通过/); assert.match(await result(),/tool-call/);
  await edit(lessons['2.12'].reference); assert.match(await check(),/^通过/);
  record('2.12: independent starter fails; hints/preview/application work; all three ranking and provenance cases pass; direct untraced function execution is rejected');

  await visit('2.13'); await edit(lessons['2.13'].starter); assert.match(await check(),/^未通过/);
  const brokenRows = await page.evaluate(()=>[...document.querySelectorAll('.check-row')].map(el=>el.textContent));
  assert.ok(brokenRows.some(text=>text.includes('未通过')&&text.includes('month13')));
  assert.ok(brokenRows.some(text=>text.includes('未通过')&&text.includes('读取异常')));
  await edit(lessons['2.13'].reference); assert.match(await check(),/^通过/);
  assert.equal(await page.evaluate(()=>document.querySelectorAll('.check-row').length),8);
  assert.deepEqual(await diagnostics(lessons['2.13'].reference),[]);
  await page.click('loc=role:button[name="运行代码"]'); await idle();
  await page.click('loc=role:tab[name="执行轨迹"]'); assert.match(await result(),/sales_by_region/);
  record('2.13: broken preflight/error handling fails; eight normal, empty, invalid, malformed JSON and tool-exception cases pass; actual run exposes sales_by_region trace');

  await page.click('loc=role:tab[name="验收"]'); await page.press('loc=role:tab[name="验收"]','Home');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'执行轨迹');
  await page.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
  const light = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  await page.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),light);
  assert.match(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--font-sans')),/Geist/);
  await page.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await page.waitForFunction(()=>!document.querySelector('.monaco-editor'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(button=>/应用参考实现|检查练习|运行代码|恢复起点/.test(button.textContent)).length),0);
  await page.click('loc=role:tab[name="代码与结果"]');
  assert.match(await page.evaluate(()=>document.querySelector('.practice-panel').textContent),/手机可阅读.*示例结果/s);
  record('desktop keyboard tabs, system themes and Geist pass; 390px phone exposes readonly code/example with no execution controls or document overflow');
  return evidence;
}
