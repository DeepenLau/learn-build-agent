import assert from 'node:assert/strict';

export async function runNavigationChecks(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await page.goto(`${baseURL}/lessons/0.3`);
  const ready=async()=>page.waitForFunction(()=>[...document.querySelectorAll('.editor-state')].some(e=>e.getBoundingClientRect().height>0&&e.textContent==='编辑器可用'),undefined,{timeout:20000});
  const result=()=>page.evaluate(()=>[...document.querySelectorAll('.result-content')].find(e=>e.getBoundingClientRect().height>0)?.textContent);
  await ready();await page.evaluate(()=>monaco.editor.getModels()[0].setValue('console.log("navigation-test"); await new Promise(()=>{});'));
  await page.click('loc=role:button[name="运行代码"]');
  await page.waitForFunction(()=>document.querySelector('.result-output')?.textContent.includes('navigation-test'),undefined,{timeout:10000});
  await page.click('loc=css:.course-brand');await page.waitForURL(`${baseURL}/`);
  await page.click('loc=css:.course-sidebar a[href="/lessons/0.3"]');await ready();
  assert.match(await result(),/已停止/);assert.match(await page.evaluate(()=>monaco.editor.getModels()[0].getValue()),/navigation-test/);
  await page.click('loc=role:button[name="运行代码"]');
  await page.waitForFunction(()=>document.querySelector('.result-title')?.textContent==='运行中');
  await page.evaluate(()=>history.back());await page.waitForURL(`${baseURL}/`);
  await page.evaluate(()=>history.forward());await ready();assert.match(await result(),/已停止/);
  await page.click('loc=css:.course-sidebar a[href="/lessons/0.4"]');await page.waitForURL(`${baseURL}/lessons/0.4`);
  await page.click('loc=css:.course-sidebar a[href="/lessons/0.3"]');await ready();
  await page.evaluate(()=>monaco.editor.getModels()[0].setValue('return 99;'));await page.click('loc=role:button[name="运行代码"]');
  await page.waitForFunction(()=>[...document.querySelectorAll('.run-toolbar button')].find(e=>e.getBoundingClientRect().height>0)?.textContent.includes('运行代码'),undefined,{timeout:10000});
  assert.match(await result(),/99/);
  return ['actual CourseLink stops pending run and preserves draft across home/lesson', 'browser history back/forward stops pending run and restores Monaco', 'coming-soon lesson round trip restores editor and execution99'];
}
