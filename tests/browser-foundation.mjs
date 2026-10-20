import assert from 'node:assert/strict';

export async function checkWorkspaceLayout(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await page.goto(`${baseURL}/lessons/1.7`);
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  await page.evaluate(() => { document.querySelector('.lesson-article').scrollTop = 900; });
  const desktop = await page.evaluate(() => ({
    readingScroll: document.querySelector('.lesson-article').scrollTop,
    runTop: document.querySelector('.run-toolbar').getBoundingClientRect().top,
    resultTop: document.querySelector('.result-content').getBoundingClientRect().top,
    pageOverflow: document.documentElement.scrollWidth > innerWidth,
  }));
  assert.ok(desktop.readingScroll >= 800, 'lecture scrolls independently');
  assert.ok(desktop.runTop > 64 && desktop.runTop < 800, 'run controls stay visible while reading');
  assert.ok(desktop.resultTop < 820, 'code and result share the desktop viewport');
  assert.equal(desktop.pageOverflow, false);
  await page.cdp('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
  await page.click('loc=role:tab[name="代码与结果"]');
  const mobile = await page.evaluate(() => ({
    completion: [...document.querySelectorAll('.lesson-completion')].some(node => node.getClientRects().length),
    navigation: [...document.querySelectorAll('.lesson-navigation')].some(node => node.getClientRects().length),
    practiceActions: [...document.querySelectorAll('button')].filter(node => /应用参考实现|检查练习|运行代码|恢复起点/.test(node.textContent + node.getAttribute('aria-label'))).length,
    overflow: document.documentElement.scrollWidth > innerWidth,
  }));
  assert.equal(mobile.completion, true, 'manual progress remains available in the mobile code view');
  assert.equal(mobile.navigation, true, 'lesson navigation remains available in the mobile code view');
  assert.equal(mobile.practiceActions, 0);
  assert.equal(mobile.overflow, false);
  await page.goto(`${baseURL}/lessons/5.1`);
  assert.match(await page.evaluate(() => document.body.innerText), /待上线/);
  assert.equal(await page.evaluate(() => document.querySelector('.mobile-switch')), null);
  return {desktop,mobile,future:'goal visible, no empty code tab'};
}

export async function checkTwoDraftsAndCredentialIsolation(page, baseURL, exportPath) {
  await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await page.goto(`${baseURL}/lessons/0.3`);
  const ready=()=>page.waitForFunction(()=>[...document.querySelectorAll('.editor-state')].some(node=>node.getClientRects().length && node.textContent==='编辑器可用'));
  const edit=code=>page.evaluate(code=>monaco.editor.getModels()[0].setValue(code),code);
  const code=()=>page.evaluate(()=>monaco.editor.getModels()[0].getValue());
  const key='course12-synthetic-platform-key';
  await ready();
  await page.press('loc=role:button[name="模型配置"]','Enter');
  await page.fill('[aria-label="API Key"]',key);
  await page.press('loc=role:button[name="应用配置"]','Enter');
  await edit('// first A\nreturn 1;'); await edit('// newest A\nreturn 1203;');
  await page.press('loc=css:.lesson-navigation a[href="/lessons/0.4"]','Enter'); await ready();
  await edit('// first B\nreturn 2;'); await edit('// newest B\nreturn 1204;');
  await page.press('loc=css:.lesson-navigation a[href="/lessons/0.3"]','Enter'); await ready();
  assert.equal(await code(),'// newest A\nreturn 1203;');
  await page.press('loc=css:.lesson-navigation a[href="/lessons/0.4"]','Enter'); await ready();
  assert.equal(await code(),'// newest B\nreturn 1204;');
  await page.press('loc=css:.lesson-navigation a[href="/lessons/0.3"]','Enter'); await ready();
  assert.equal(await code(),'// newest A\nreturn 1203;');
  await page.evaluate(()=>{
    window.__foundationMessages=[];
    const post=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(message,...rest){window.__foundationMessages.push(JSON.stringify(message));return post.call(this,message,...rest);};
    const original=window.fetch;window.__foundationRequests=0;
    window.fetch=async function(url,options){if(String(url)!=='/api/model')return original.call(this,url,options);window.__foundationRequests++;return Response.json({error:{code:'authentication',message:'not exposed'}},{status:401});};
  });
  await edit('console.log({document:typeof document,localStorage:typeof localStorage,fetch:typeof fetch,process:typeof process,Worker:typeof Worker}); await course.model({input:"isolation check"});');
  await page.selectOption('.model-mode-control select','real');
  await page.press('loc=role:button[name="运行代码"]','Enter');
  await page.waitForFunction(()=>document.querySelector('.result-content')?.textContent.includes('authentication'));
  const output=await page.evaluate(()=>document.querySelector('.result-content').textContent);
  assert.match(output,/真实调用/);assert.match(output,/undefined/);assert.doesNotMatch(output,new RegExp(key));
  assert.equal(await page.evaluate(()=>window.__foundationRequests),1);
  assert.equal(await page.evaluate(key=>window.__foundationMessages.some(value=>value.includes(key)),key),false);
  await page.press('loc=role:tab[name="执行轨迹"]','Enter');
  assert.doesNotMatch(await page.evaluate(()=>document.querySelector('.result-content').textContent),new RegExp(key));
  await page.waitForFunction(()=>document.querySelector('.draft-toolbar').textContent.includes('已保存'));
  assert.equal(await page.evaluate(key=>Object.keys(localStorage).some(name=>localStorage.getItem(name)?.includes(key)),key),false);
  const downloadPromise=page.waitForEvent('download',{timeout:15000});
  await page.press('loc=role:button[name="导出代码备份"]','Enter');
  const download=await downloadPromise;await download.saveAs(exportPath);
  await page.reload();await ready();
  assert.equal(await page.evaluate(()=>document.querySelector('.model-mode-control select').value),'simulated');
  await page.press('loc=role:button[name="模型配置"]','Enter');
  assert.equal(await page.evaluate(()=>document.querySelector('[aria-label="API Key"]').value),'');
  await page.keyboard.press('Escape');
  await page.press('loc=css:.lesson-navigation a[href="/lessons/0.4"]','Enter');await ready();
  assert.equal(await code(),'// newest B\nreturn 1204;');await page.reload();await ready();assert.equal(await code(),'// newest B\nreturn 1204;');
  return ['two editable lessons retain newest independent drafts across immediate navigation and refresh','synthetic credential stays out of code, storage, Worker messages, logs and trace; actual guest globals inaccessible; failure stays real','downloaded draft backup and refresh-cleared credential verified'];
}

export async function checkStorageHistoryAndMigration(page,baseURL,archivePath) {
  const {fillQuota,oldDraftRecord,oldDraftCode,checkMigration,checkReplacements}=await import('./browser-records.mjs');
  await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  const ready=()=>page.waitForFunction(()=>document.querySelector('.editor-state')?.textContent==='编辑器可用');
  const go=async id=>{await page.press(`loc=css:.lesson-navigation a[href="/lessons/${id}"]`,'Enter');await ready();};
  let failureRevision=0;
  const fail=async()=>{await fillQuota(page);await page.evaluate(revision=>monaco.editor.getModels()[0].setValue('// unsaved '+ 'x'.repeat(10000+revision*1000)+'\nreturn 1250;'),++failureRevision);await page.waitForFunction(()=>document.querySelector('.draft-toolbar').textContent.includes('保存失败'));};
  const retry=async()=>{await page.evaluate(()=>localStorage.removeItem('course05:quota'));await page.press('loc=role:button[name="重试保存"]','Enter');await page.waitForFunction(()=>document.querySelector('.draft-toolbar').textContent.includes('已保存'));};
  const cancelHistory=async direction=>{try{await page.evaluate(direction=>history[direction](),direction);}catch(error){if(!/dialog/.test(error.message))throw error;}await page.dismissDialog();assert.equal(await page.evaluate(()=>location.pathname),'/lessons/0.3');assert.equal(await page.evaluate(()=>document.querySelector('.editor-state').textContent),'编辑器可用');assert.match(await page.evaluate(()=>monaco.editor.getModels()[0].getValue()),/return 1250/);};
  await page.goto(`${baseURL}/lessons/0.4`);await ready();await go('0.3');await fail();
  await page.press('loc=css:.overview-link','Enter');await page.dismissDialog();assert.equal(await page.evaluate(()=>location.pathname),'/lessons/0.3');
  await cancelHistory('back');
  assert.equal(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false);
  await retry();await go('0.4');await page.evaluate(()=>history.back());await ready();await fail();await cancelHistory('forward');await retry();
  await go('0.4');
  await page.evaluate(record=>localStorage.setItem('agent-lab:draft:v1:0.3',JSON.stringify(record)),oldDraftRecord);
  await page.goto(`${baseURL}/lessons/0.3`);await ready();
  assert.match(await page.evaluate(()=>document.querySelector('.draft-version').textContent),/规则 v1 → v2/);
  assert.equal(await page.evaluate(()=>monaco.editor.getModels()[0].getValue()),oldDraftCode);
  await page.press('loc=role:button[name="检查练习"]','Enter');await page.waitForFunction(()=>document.querySelector('.exercise-feedback')?.textContent.startsWith('通过'));
  const keyboardPage=new Proxy(page,{get(t,k){if(k==='click')return s=>t.press(s,'Enter');const v=t[k];return typeof v==='function'?v.bind(t):v;}});
  await checkMigration(keyboardPage);await checkReplacements(keyboardPage);
  await page.press('loc=css:.draft-archives > summary','Enter');await page.press('loc=css:.draft-archives details > summary','Enter');
  const pending=page.waitForEvent('download',{timeout:15000});await page.press('loc=role:button[name="导出原稿 1"]','Enter');const download=await pending;await download.saveAs(archivePath);
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(key=>localStorage.getItem(key)?.includes('synthetic-platform-credential'))),false);
  return ['actual quota failure preserves edits; course-link, back and forward cancellation preserve URL, visible lesson and usable editor; retry saves','beforeunload event prevents unsaved departure (native refresh dialog remains a separate check)','old-rule draft is checked with current rules; migration cancellation/quota failure preserve it; successful migration and reset/reference persist with archive retained','downloaded original archive excludes unknown credential fields'];
}

export async function checkEditorRecovery(page,baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
  await page.cdp('Network.enable');
  await page.cdp('Network.setCacheDisabled',{cacheDisabled:true});
  await page.cdp('Network.setBlockedURLs',{urls:['*/monaco/vs/loader.js']});
  await page.goto(`${baseURL}/lessons/0.3`);
  await page.waitForFunction(()=>document.querySelector('.editor-state')?.textContent.includes('编辑器加载失败'),undefined,{timeout:20000});
  assert.equal(await page.evaluate(()=>document.querySelector('.run-toolbar button').disabled),true);
  assert.match(await page.evaluate(()=>document.querySelector('.lesson-article').textContent),/本节目标/);
  await page.cdp('Network.setBlockedURLs',{urls:[]});
  await page.press('loc=role:button[name="重试编辑器"]','Enter');
  await page.waitForFunction(()=>document.querySelector('.editor-state')?.textContent==='编辑器可用',undefined,{timeout:20000});
  await page.cdp('Network.setBlockedURLs',{urls:['*/runtime/ts-language-worker.js']});await page.reload();
  await page.waitForFunction(()=>document.querySelector('.editor-frame')?.textContent.includes('语言服务 Worker 失败'),undefined,{timeout:20000});
  assert.equal(await page.evaluate(()=>document.querySelector('.editor-state').textContent),'编辑器可用');
  await page.cdp('Network.setBlockedURLs',{urls:[]});
  await page.press('loc=role:button[name="重试语言服务"]','Enter');
  await page.waitForFunction(()=>document.querySelector('.editor-frame')?.textContent.includes('TypeScript 类型诊断可用'),undefined,{timeout:20000});
  await page.evaluate(()=>monaco.editor.getModels()[0].setValue('const bad:number="wrong"; return bad;'));
  await page.waitForFunction(()=>monaco.editor.getModelMarkers({}).some(marker=>marker.code==='2322'));
  await page.cdp('Network.setCacheDisabled',{cacheDisabled:false});
  return ['blocked local Monaco resource disables run/check while lecture stays readable; retry recovers','blocked language Worker is distinguished from learner failure; retry restores actual TS2322 diagnostics'];
}
