import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Invoke with an existing ego-browser Page. The caller owns its TaskSpace.
export async function checkAgentDemo(page, baseURL, outputDirectory, round) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await page.goto(`${baseURL}/lessons/0.1`);
  await page.waitForSelector('.agent-demo .start-query');
  await page.click('.agent-demo .start-query');
  await page.waitForFunction(() => document.querySelector('.demo-turn:last-of-type')?.dataset.status === 'completed' || [...document.querySelectorAll('.demo-turn')].at(-1)?.dataset.status === 'completed', undefined, {timeout:20000});
  assert.match(await page.evaluate(() => document.querySelector('.demo-answer').textContent), /1,800 元.*300 元.*20%/);
  await page.click('.demo-sources summary');
  assert.match(await page.evaluate(() => document.querySelector('.demo-sources').innerText), /s1.*s2.*s5.*s6/s);
  await page.click('.demo-trace > summary');
  assert.match(await page.evaluate(() => document.querySelector('.demo-trace-list').textContent), /query_sales.*function_call_output/s);
  await page.click('.agent-demo .ask-follow');
  await page.waitForFunction(() => document.querySelectorAll('.demo-turn').length === 2 && [...document.querySelectorAll('.demo-turn')].at(-1).dataset.status === 'completed', undefined, {timeout:20000});
  assert.match(await page.evaluate(() => [...document.querySelectorAll('.demo-answer')].at(-1).textContent), /华南.*1,200 元.*50%/);
  await page.click('.agent-demo .make-report');
  await page.waitForSelector('.agent-demo .approve-export');
  await page.click('.agent-demo .decline-export');
  await page.waitForFunction(() => !document.querySelector('.demo-decision-bar'));
  await page.click('.agent-demo .make-report');
  const downloading = page.waitForEvent('download', {timeout:10000});
  await page.click('.agent-demo .approve-export');
  const download = await downloading;
  const path = `${outputDirectory}/report-${round}.md`;
  await download.saveAs(path);
  assert.match(await readFile(path,'utf8'), /华南.*800.*1,200.*50%.*s3.*s7.*s8/s);
  await page.click('.agent-demo .inspect-code');
  await page.waitForFunction(() => !!document.querySelector('.practice-exercise-area:not([hidden]) .monaco-editor') && document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined, {timeout:20000});
  const original = await page.evaluate(() => { window.__demoEditor=monaco.editor.getModels()[0]; return window.__demoEditor.getValue(); });
  await page.click('[aria-label="实践内容"] button:text-is("课程数据")');
  await page.waitForSelector('.data-preview');
  assert.match(await page.evaluate(()=>document.querySelector('.data-preview').textContent), /amountCents/);
  await page.click('[aria-label="实践内容"] button:text-is("成品体验")');
  assert.match(await page.evaluate(()=>document.querySelector('.demo-report-heading').textContent),/华南/);
  await page.click('[aria-label="实践内容"] button:text-is("练习代码")');
  assert.ok(await page.evaluate(()=>window.__demoEditor===monaco.editor.getModels()[0]));
  assert.equal(await page.evaluate(()=>monaco.editor.getModels()[0].getValue()),original);
  await page.click('[aria-label="实践内容"] button:text-is("成品体验")');
  await page.click('.agent-demo button[aria-label="开始新对话"]');
  await page.click('.agent-demo .start-failure');
  await page.waitForFunction(()=>document.querySelector('.demo-turn')?.dataset.status==='failed',undefined,{timeout:20000});
  assert.match(await page.evaluate(()=>document.querySelector('.demo-table').textContent),/2026-10.*1,800.*s5.*s6/s);
  await page.click('.agent-demo .resume-query');
  await page.waitForFunction(()=>document.querySelector('.demo-turn')?.dataset.status==='completed',undefined,{timeout:20000});
  assert.match(await page.evaluate(()=>document.querySelector('.demo-answer').textContent),/20%/);
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.demo-trace-list pre')].filter(n=>n.textContent.includes('"month": "2026-10"')&&n.textContent.includes('"input": {')).length),1);
  return {round,query:true,followup:true,trace:true,approval:true,download:path,editorPreserved:true,recovery:true};
}

export async function checkDemoMobile(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await page.goto(`${baseURL}/lessons/0.1`);
  await page.waitForFunction(() => document.querySelector('[aria-label="实践内容"] button[aria-selected="true"]')?.textContent === '成品体验');
  assert.ok(await page.evaluate(() => document.querySelector('.agent-demo').getClientRects().length > 0), '0.1 mobile opens a visible experience');
  await page.click('.agent-demo .start-query');
  await page.waitForFunction(() => document.querySelector('.demo-turn')?.dataset.status === 'completed', undefined, {timeout:20000});
  await page.fill('textarea[aria-label="向业务助理提问"]', '整理成报告');
  await page.press('textarea[aria-label="向业务助理提问"]', 'Enter');
  await page.waitForSelector('.approve-export');
  assert.ok(await page.evaluate(() => { const r=document.querySelector('.approve-export').getBoundingClientRect(); return r.height>0 && r.bottom<=innerHeight+1; }), 'approval stays in the viewport');
  const center=await page.evaluate(()=>{const r=document.querySelector('.demo-messages').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
  await page.mouse.move(center.x,center.y); await page.mouse.wheel(0,600);
  assert.ok(await page.evaluate(()=>document.querySelector('.demo-report-approval').getBoundingClientRect().bottom<=document.querySelector('.demo-messages').getBoundingClientRect().bottom+1));
  await page.click('[aria-label="实践内容"] button:text-is("练习代码")');
  await page.waitForSelector('.readonly-code');
  assert.equal(await page.evaluate(()=>document.querySelector('.run-toolbar')),null);
  await page.click('button[role="tab"]:text-is("讲解")');
  assert.ok(await page.evaluate(()=>document.querySelector('.lesson-article').getClientRects().length));
  await page.click('button[role="tab"]:text-is("在线实践")');
  await page.click('[aria-label="实践内容"] button:text-is("成品体验")');
  assert.ok(await page.evaluate(()=>document.querySelector('.demo-report').getClientRects().length));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  return {mobileExperienceVisible:true,approvalVisible:true,reportScrollable:true,codeReadonly:true,readingSwitchPreservesConversation:true};
}
