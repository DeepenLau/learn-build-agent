import assert from 'node:assert/strict';

const key = 'agent-lab:project-progress:v1';
const draftKey = 'agent-lab:project-draft:v1:business-assistant';
const ready = page => page.waitForFunction(()=>document.querySelector('[aria-label="工程课程"] a[aria-current="page"]')?.getAttribute('href')===location.pathname && [...document.querySelectorAll('.editor-state')].some(node=>node.getClientRects().length && node.textContent==='编辑器可用'));
const record = page => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const pointCount = page => page.evaluate(()=>document.querySelectorAll('[data-checkpoint]').length);
async function reference(page, id) {
  const open=await page.evaluate(()=>document.querySelector('.project-draft-controls > details').open);
  if(!open)await page.press('loc=css:.project-draft-controls > details > summary >> nth=0','Enter');
  await page.selectOption('[aria-label="选择参考版本"]',`${id}:reference`);
  await page.press('loc=role:button[name="保留当前工程并使用所选参考"]','Enter');
  await page.press('loc=css:.project-draft-controls > details > summary >> nth=0','Enter');
}
async function check(page,status) {
  const previous=await page.evaluate(()=>document.querySelector('.project-check-report')?.getAttribute('data-check-run'));
  await page.press('loc=role:button[name="检查本课行为"]','Enter');
  await page.waitForFunction(({status,previous})=>{const report=document.querySelector('.project-check-report');return report?.getAttribute('data-check-status')===status&&report.getAttribute('data-check-run')!==previous;},{status,previous},{timeout:30000});
}

export async function checkProjectCheckRecords(page,baseURL) {
  await page.goto(`${baseURL}/project/first-model-request`); await ready(page);
  const legacy='{"schema":1,"completed":["0.3"],"lastLessonId":"0.3"}';
  const oldDraft='legacy project check sentinel';
  await page.evaluate(({legacy,oldDraft})=>{localStorage.setItem('agent-lab:progress:v1',legacy);localStorage.setItem('agent-lab:draft:v1:0.3',oldDraft);},{legacy,oldDraft});
  await page.press('loc=role:button[name="标记本课已读"]','Enter');
  assert.deepEqual((await record(page)).readings,['first-model-request']); assert.deepEqual((await record(page)).checks,{});
  await reference(page,'first-model-request');
  assert.equal((await record(page)).references.length,1); assert.deepEqual((await record(page)).checks,{});
  await page.evaluate(()=>{const model=monaco.editor.getModels().find(model=>model.uri.path.endsWith('src/main.ts'));model.setValue(model.getValue().replaceAll('response','received')+'\n// equivalent learner version');});
  const before=await pointCount(page); await check(page,'passed');
  await page.waitForFunction(before=>document.querySelectorAll('[data-checkpoint]').length===before+1,before);
  const passed=(await record(page)).checks['first-model-request'];
  assert.equal(passed.mode,'simulated'); assert.equal(passed.checksVersion,'1');assert.ok(passed.rows.every(row=>row.state==='passed'));
  assert.match(await page.evaluate(()=>document.querySelector('.project-check-report').textContent),/模拟模式/);
  await page.press('loc=role:button[name="已读本课 · 取消标记"]','Enter');
  assert.deepEqual((await record(page)).readings,[]); assert.equal((await record(page)).checks['first-model-request'].status,'passed');
  await page.evaluate(()=>{const model=monaco.editor.getModels().find(model=>model.uri.path.endsWith('src/main.ts'));model.setValue(model.getValue()+'\n// edited after checking');});
  await page.waitForSelector('.project-check-report[data-check-stale="true"]');
  await page.waitForFunction(()=>document.querySelector('.project-draft-controls')?.textContent.includes('工程已自动保存'));
  await page.reload(); await ready(page);await page.waitForSelector('.project-check-report[data-check-stale="true"]');
  assert.equal((await record(page)).checks['first-model-request'].snapshot.revision,passed.snapshot.revision);
  await page.press('loc=css:.project-check-report button >> nth=0','Enter');
  await page.waitForSelector('[aria-label="运行时源码快照"]');
  const snapshot=await page.evaluate(()=>document.querySelector('[aria-label="运行时源码快照"]').textContent);
  assert.match(snapshot,/equivalent learner version/);assert.doesNotMatch(snapshot,/edited after checking/);
  await page.press('loc=role:button[name="返回当前工程"]','Enter');await ready(page);
  assert.match(await page.evaluate(()=>monaco.editor.getModels().find(model=>model.uri.path.endsWith('src/main.ts')).getValue()),/edited after checking/);
  await check(page,'passed');
  await page.evaluate(key=>{const value=JSON.parse(localStorage.getItem(key));value.checks['first-model-request'].checksVersion='old-rule-version';localStorage.setItem(key,JSON.stringify(value));},key);
  await page.reload();await ready(page);await page.waitForSelector('.project-check-report[data-check-stale="true"]');
  assert.match(await page.evaluate(()=>document.querySelector('.project-check-report').textContent),/old-rule-version/);
  await page.evaluate(()=>monaco.editor.getModels().find(model=>model.uri.path.endsWith('src/main.ts')).setValue('export function run() { console.log({kind:"model-response",status:"passed"}); return {answer:"fixed"}; }'));
  const count=await pointCount(page);await check(page,'failed');assert.equal(await pointCount(page),count);
  assert.equal(await page.evaluate(()=>localStorage.getItem('agent-lab:progress:v1')),legacy);
  assert.equal(await page.evaluate(()=>localStorage.getItem('agent-lab:draft:v1:0.3')),oldDraft);
  return ['reading, explicit reference use and actual checks persist as three independent facts','equivalent current code passes and creates one verified code checkpoint','edit and rule-only changes retain old report and mark it stale; source location opens its captured files','fixed answer and printed fake trace fail; no automatic checkpoint or legacy record mutation'];
}

export async function checkProjectCheckCancellation(page,baseURL) {
  await page.goto(`${baseURL}/project/stream-interruption`);await ready(page);
  await reference(page,'stream-interruption');
  const before=await pointCount(page);
  await page.press('loc=role:button[name="检查本课行为"]','Enter');
  await page.waitForSelector('.project-check-report[data-check-status="checking"]');
  await page.evaluate(()=>{const model=monaco.editor.getModels().find(model=>model.uri.path.endsWith('src/main.ts'));model.setValue(model.getValue()+'\n// changed during the check');});
  await page.waitForFunction(()=>document.querySelector('.project-check-report')?.getAttribute('data-check-status')==='passed',undefined,{timeout:30000});
  assert.equal(await pointCount(page),before,'a passing old snapshot must not checkpoint newly edited code');
  await page.waitForSelector('.project-check-report[data-check-stale="true"]');
  await page.press('loc=role:button[name="检查本课行为"]','Enter');
  await page.waitForSelector('.project-check-report[data-check-status="checking"]');
  await page.waitForSelector('[data-check-id="changed-input"][data-check-state="passed"]');
  await page.press('loc=role:button[name="停止运行"]','Enter');
  await page.waitForSelector('.project-check-report[data-check-status="stopped"]');
  const stopped=(await record(page)).checks['stream-interruption'];
  assert.ok(stopped.rows.some(row=>row.state==='passed'));assert.ok(stopped.rows.some(row=>row.state==='pending'));assert.equal(await pointCount(page),before);
  await page.reload();await ready(page);await page.waitForSelector('.project-check-report[data-check-status="stopped"]');
  await page.cdp('Network.setBlockedURLs',{urls:[]});await page.cdp('Network.setCacheDisabled',{cacheDisabled:false});
  await page.evaluate(()=>{const WorkerClass=window.Worker;window.__restoreCheckWorker=()=>{window.Worker=WorkerClass;};window.Worker=class extends WorkerClass {constructor(url,options){super(String(url).includes('exercise-worker.js')?'/runtime/missing-check-worker.js':url,options);}};});
  try {
    await check(page,'error');
    const failed=(await record(page)).checks['stream-interruption'];assert.equal(failed.rows[0].state,'error');assert.ok(failed.rows.slice(1).every(row=>row.state==='pending'));
    assert.equal(failed.mode,'simulated');assert.equal(await pointCount(page),before);
  } finally { await page.evaluate(()=>window.__restoreCheckWorker()); }
  return ['editing during a successful check keeps its old report stale and creates no checkpoint for the new code','user Stop halts whole batch, retains completed/pending rows and creates no passing checkpoint','stopped report persists on refresh','an injected missing Worker resource returns a real loading error with all remaining checks pending'];
}

export async function checkProjectCheckSaveFailures(page,baseURL,path) {
  await page.goto(`${baseURL}/project/first-model-request`);await ready(page);await reference(page,'first-model-request');
  const persisted=await page.evaluate(key=>localStorage.getItem(key),key);
  await page.evaluate(key=>{const write=Storage.prototype.setItem;window.__restoreProgressWrites=()=>{Storage.prototype.setItem=write;};Storage.prototype.setItem=function(name,value){if(name===key)throw new DOMException('injected full storage','QuotaExceededError');return write.call(this,name,value);};},key);
  try {
    await check(page,'passed');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),persisted);
    assert.match(await page.evaluate(()=>document.querySelector('[aria-label="新版学习记录"]').textContent),/保存失败/);
    const download=page.waitForEvent('download',{timeout:15000});await page.press('loc=role:button[name="导出新版学习记录"]','Enter');await(await download).saveAs(path);
  } finally {await page.evaluate(()=>window.__restoreProgressWrites());}
  await page.press('loc=role:button[name="重试保存学习记录"]','Enter');
  assert.equal((await record(page)).checks['first-model-request'].status,'passed');
  const before=await pointCount(page);
  await page.evaluate(key=>{const write=Storage.prototype.setItem;window.__restoreDraftWrites=()=>{Storage.prototype.setItem=write;};Storage.prototype.setItem=function(name,value){if(name===key)throw new DOMException('injected full storage','QuotaExceededError');return write.call(this,name,value);};},draftKey);
  try {
    await check(page,'passed');
    await page.waitForFunction(()=>document.querySelector('.lesson-article')?.textContent.includes('本次检查通过，但代码检查点保存失败'));
    assert.equal(await pointCount(page),before);
    assert.equal((await record(page)).checks['first-model-request'].status,'passed');
  } finally {await page.evaluate(()=>window.__restoreDraftWrites());}
  await page.press('loc=role:button[name="重试保存工程"]','Enter');
  return ['progress write failure preserves actual pass in memory and exported record; retry saves it','code checkpoint write failure is reported separately from the completed passing check'];
}
