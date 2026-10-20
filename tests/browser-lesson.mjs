import assert from 'node:assert/strict';

// Run through the ego-browser skill, passing its existing task page.
export async function runLessonChecks(page, baseURL) {
await page.cdp('Emulation.setDeviceMetricsOverride', {width:1440,height:960,deviceScaleFactor:1,mobile:false});
await page.goto(baseURL);
await page.click('loc=href:/lessons/0.3');
await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined,{timeout:20000});
const evidence=[];
async function setCode(code) { await page.evaluate(code => monaco.editor.getModels()[0].setValue(code),code); }
async function run() { await page.click('loc=role:button[name="运行代码"]'); await page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'),undefined,{timeout:12000}); return page.evaluate(()=>document.querySelector('.result-content').textContent); }
assert.match(await run(),/"total": 120/); evidence.push('starter executes and returns120');
await setCode('const total: number = course.data.reduce((sum, sale) => sum + sale.amount, 0); console.log(total); return { total };');
assert.match(await run(),/"total": 680/); evidence.push('edited TypeScript executes and returns680');
await page.click('loc=role:button[name="检查练习"]');
await page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'),undefined,{timeout:15000});
assert.match(await page.evaluate(()=>document.querySelector('.result-content').textContent),/通过.*合计 680.*合计 35/s); evidence.push('trusted check passes both original and alternate data');
await setCode('console.log("通过"); return { total:680 };');
assert.match(await page.evaluate(()=>document.querySelector('.result-content').textContent),/结果过期/);
await page.click('loc=role:button[name="检查练习"]');
await page.waitForFunction(() => document.querySelector('.run-toolbar button')?.textContent.includes('运行代码'),undefined,{timeout:15000});
assert.match(await page.evaluate(()=>document.querySelector('.result-content').textContent),/未通过/); evidence.push('edit expires prior check; printed success and constant answer rejected');
await setCode('throw new Error("learner-error")'); assert.match(await run(),/运行失败.*learner-error/s); evidence.push('learner exception rendered as data');
await page.evaluate(()=>{window.__credentialSentinel='secret-test-sentinel';localStorage.setItem('course-01-test-sentinel','secret-test-sentinel');});
await setCode('return [typeof document,typeof window,typeof localStorage,typeof indexedDB,typeof fetch,typeof WebSocket,typeof postMessage,typeof process,typeof __credentialSentinel,Function("return typeof fetch")()];');
const isolation=await run(); assert.equal((isolation.match(/"undefined"/g)||[]).length,10); assert.doesNotMatch(isolation,/secret-test-sentinel/); evidence.push('browser guest cannot access page/storage/credential sentinel/network/worker bridge/host process/Function escape');
await setCode('while(true) {}'); assert.match(await run(),/已达到上限/); evidence.push('infinite loop bounded; page responds');
await setCode('while(true) {}'); await page.click('loc=role:button[name="运行代码"]'); await page.click('loc=role:button[name="停止运行"]'); await page.waitForFunction(()=>document.querySelector('.result-title')?.textContent==='已停止'); evidence.push('host stop terminates execution');
await setCode('return 42'); assert.match(await run(),/42/); evidence.push('execution works after timeout and stop');
await page.click('loc=role:button[name="恢复起点"]'); await page.dismissDialog(); assert.equal(await page.evaluate(()=>monaco.editor.getModels()[0].getValue()),'return 42');
await page.click('loc=role:button[name="恢复起点"]'); await page.acceptDialog(); assert.match(await page.evaluate(()=>monaco.editor.getModels()[0].getValue()),/sales\[0\]/); evidence.push('reset cancel preserves draft, confirm restores starter');
await setCode('const bad: number = "wrong"; return bad;');
await page.waitForFunction(()=>monaco.editor.getModelMarkers({}).some(m=>m.code==='2322'),undefined,{timeout:10000}); evidence.push('actual TypeScript worker reports type mismatch2322');
await page.click('loc=role:tab[name="销售数据"]'); const dataText=await page.evaluate(()=>document.querySelector('.data-preview').textContent); assert.match(dataText,/120[\s\S]*260[\s\S]*300/); evidence.push('readonly data preview matches actual sum680');
await page.press('loc=role:tab[name="销售数据"]','ArrowLeft'); assert.equal(await page.evaluate(()=>document.activeElement.textContent),'练习代码'); evidence.push('tabs keyboard navigation');
await page.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
assert.equal(await page.evaluate(()=>matchMedia('(prefers-color-scheme: dark)').matches), true); assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor), 'rgb(255, 255, 255)'); evidence.push('system dark theme applied');
await page.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await page.waitForFunction(()=>!document.querySelector('.monaco-editor'));
assert.equal(await page.evaluate(()=>document.querySelector('.run-toolbar')),null);
await page.click('loc=role:tab[name="代码与结果"]');
assert.match(await page.evaluate(()=>document.querySelector('.practice-panel').textContent),/手机可阅读.*示例结果/s); evidence.push('mobile readonly code and labelled example; no Monaco/run/check/reset');
return evidence;
}
