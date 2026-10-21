import assert from 'node:assert/strict';

export async function checkPracticeHeight(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.goto(`${baseURL}/lessons/0.1`);
  await page.click('[aria-label="实践内容"] button:text-is("练习代码")');
  await page.waitForFunction(() => document.querySelector('.monaco-editor')?.getBoundingClientRect().height > 50);
  const original = await page.evaluate(() => ({ width: localStorage.getItem('agent-lab:panel-widths:v1'), height: localStorage.getItem('agent-lab:practice-heights:v1'), draft: localStorage.getItem('agent-lab:draft:v1:0.1'), providerDraft: localStorage.getItem('agent-lab:draft:v1:0.10'), code: monaco.editor.getModels()[0].getValue() }));
  let providerCode;
  const evidence = [];
  const record = text => { evidence.push(text); console.log(text); };
  const sizes = () => page.evaluate(() => {
    const group = [...document.querySelectorAll('.practice-panels')].find(g => g.getBoundingClientRect().width > 0);
    const outer = group.closest('.course-panels');
    return { heights: [...group.querySelectorAll(':scope > [data-panel]')].map(p => p.getBoundingClientRect().height), widths: [...outer.querySelectorAll(':scope > [data-panel]')].map(p => p.getBoundingClientRect().width), monaco: document.querySelector('.monaco-editor')?.getBoundingClientRect().height };
  });
  async function drag(delta) {
    const point = await page.evaluate(() => { const r = [...document.querySelectorAll('[aria-label="调整代码与结果高度"]')].find(n => n.getClientRects().length).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(point.x, point.y); await page.mouse.down();
    await page.mouse.move(point.x, point.y + delta, { steps: 6 }); await page.mouse.up();
  }
  try {
    await page.dblclick('loc=css:[aria-label="调整目录与正文宽度"]');
    await page.dblclick('loc=css:[aria-label="调整正文与练习宽度"]');
    await page.dblclick('loc=css:[aria-label="调整代码与结果高度"]');
    await page.evaluate(() => { window.__heightModel = monaco.editor.getModels()[0]; window.__heightEditor = document.querySelector('.monaco-editor'); });
    const widthPreference = await page.evaluate(() => localStorage.getItem('agent-lab:panel-widths:v1'));
    const before = await sizes();
    await drag(70);
    await page.waitForFunction(height => document.querySelector('.monaco-editor').getBoundingClientRect().height > height + 50, before.monaco);
    const down = await sizes();
    assert.ok(down.heights[0] > before.heights[0] + 50 && down.heights[1] < before.heights[1] - 50);
    assert.deepEqual(down.widths, before.widths);
    await drag(-90);
    const up = await sizes(); assert.ok(up.heights[1] > down.heights[1] + 70);
    assert.ok(await page.evaluate(() => window.__heightModel === monaco.editor.getModels()[0] && window.__heightEditor === document.querySelector('.monaco-editor')));
    assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), original.code);
    assert.equal(await page.evaluate(() => localStorage.getItem('agent-lab:panel-widths:v1')), widthPreference);
    record('vertical pointer resize changes editor and results in opposite directions, without replacing Monaco or changing outer widths');

    await page.press('loc=css:[aria-label="调整代码与结果高度"]', 'ArrowUp');
    const keyboard = await sizes(); assert.ok(keyboard.heights[0] < up.heights[0]);
    const preference = await page.evaluate(() => localStorage.getItem('agent-lab:practice-heights:v1'));
    assert.equal(JSON.parse(preference).length, 2);
    await page.reload();
    await page.click('[aria-label="实践内容"] button:text-is("练习代码")');
    await page.waitForFunction(expected => {
      const heights = [...document.querySelectorAll('.practice-panels > [data-panel]')].map(panel => panel.getBoundingClientRect().height);
      return heights.length === 2 && Math.abs(heights[0] / (heights[0] + heights[1]) * 100 - expected) < .2;
    }, JSON.parse(preference)[0]);
    const restored = await sizes(); restored.heights.forEach((height, index) => assert.ok(Math.abs(height - keyboard.heights[index]) < 2));
    await page.click('loc=css:.course-sidebar a[href="/lessons/0.3"]');
    await page.waitForFunction(expected => {
      const editor = document.getElementById('0.3-editor')?.getBoundingClientRect();
      const results = document.getElementById('0.3-results')?.getBoundingClientRect();
      return location.pathname === '/lessons/0.3' && editor?.width > 0 && Math.abs(editor.height / (editor.height + results?.height) * 100 - expected) < .2;
    }, JSON.parse(preference)[0]);
    const next = await sizes(); const total = next.heights[0] + next.heights[1];
    assert.ok(Math.abs(next.heights[0] / total * 100 - JSON.parse(preference)[0]) < 0.2);
    record('up/down keys adjust heights; reload and another lesson restore the saved proportion');

    await page.press('loc=css:[aria-label="调整代码与结果高度"]', 'Home');
    const minimum = await sizes(); assert.ok(minimum.heights[0] >= 239);
    await page.press('loc=css:[aria-label="调整代码与结果高度"]', 'End');
    const maximum = await sizes(); assert.ok(maximum.heights[1] >= 159);
    await page.dblclick('loc=css:[aria-label="调整代码与结果高度"]');
    assert.equal(await page.evaluate(() => localStorage.getItem('agent-lab:panel-widths:v1')), widthPreference);
    const reset = await sizes();
    const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('agent-lab:practice-heights:v1')));
    assert.ok(Math.abs(stored[0] - 60) < 0.1);
    record('minimum heights keep both regions usable; double-click resets height without saving over width preferences');

    const code = await page.evaluate(() => monaco.editor.getModels()[0].getValue());
    await page.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
    await page.click('loc=role:tab[name="代码与结果"]');
    assert.equal(await page.evaluate(() => document.querySelector('.readonly-code').textContent), code);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.course-resize-handle')].filter(n => n.getClientRects().length).length), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.practice-panels')).touchAction), 'auto');
    assert.ok(await page.evaluate(() => document.querySelector('.mobile-lesson-footer').getClientRects().length));
    await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await page.waitForFunction(() => document.querySelector('.monaco-editor')?.getBoundingClientRect().height > 50);
    const desktop = await sizes(); desktop.heights.forEach((height, i) => assert.ok(Math.abs(height - reset.heights[i]) < 2));
    record('mobile stays read-only and scrollable with no resize bars; desktop height preferences survive the breakpoint');

    await page.goto(`${baseURL}/lessons/0.1`);
  await page.click('[aria-label="实践内容"] button:text-is("练习代码")');
    await page.waitForFunction(() => document.querySelector('.monaco-editor')?.getBoundingClientRect().height > 50);
    await page.evaluate(() => monaco.editor.getModels()[0].setValue('for (let i=0;i<80;i++) console.log("result row",i); return {done:true};'));
    await page.press('loc=role:button[name="运行代码"]', 'Enter');
    await page.waitForFunction(() => document.querySelector('.result-title')?.textContent === '运行完成');
    const resultScroll = await page.evaluate(() => { const result = document.querySelector('.result-content'); const editorTop = document.querySelector('.editor-frame').getBoundingClientRect().top; result.scrollTop = 300; return { top: result.scrollTop, editorTop, afterTop: document.querySelector('.editor-frame').getBoundingClientRect().top }; });
    assert.ok(resultScroll.top > 100); assert.equal(resultScroll.editorTop, resultScroll.afterTop);
    await page.click('loc=role:tab[name="课程数据"]');
    assert.ok(await page.evaluate(() => document.querySelector('.data-preview').clientHeight < document.querySelector('.practice-editor-pane').clientHeight));
    await page.click('loc=role:tab[name="练习代码"]');
    await page.waitForFunction(() => document.querySelector('.monaco-editor')?.getBoundingClientRect().height > 50);
    await page.evaluate(code => monaco.editor.getModels()[0].setValue(code), original.code);
    await page.waitForFunction(() => document.querySelector('.draft-toolbar [role="status"]')?.textContent === '已保存');
    record('long output scrolls inside the result region; switching to data preview and back preserves the editor');

    await page.goto(`${baseURL}/lessons/0.10`);
    await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    providerCode = await page.evaluate(() => monaco.editor.getModels()[0].getValue());
    await page.evaluate(() => monaco.editor.getModels()[0].setValue('console.log("running during vertical drag"); await new Promise(() => {});'));
    await page.press('loc=role:button[name="运行代码"]', 'Enter');
    await page.waitForFunction(() => document.querySelector('.result-title')?.textContent === '运行中');
    await drag(50);
    assert.equal(await page.evaluate(() => document.querySelector('.result-title')?.textContent), '运行中');
    await page.press('loc=role:button[name="停止运行"]', 'Enter');
    await page.waitForFunction(() => document.querySelector('.result-title')?.textContent === '已停止');
    assert.match(await page.evaluate(() => document.querySelector('.result-content').textContent), /running during vertical drag/);
    record('vertical resizing does not interrupt active execution and the stop control still works');
    return { before, down, up, restored, reset, evidence };
  } finally {
    const path = await page.url();
    const code = path.endsWith('/0.10') ? providerCode : path.endsWith('/0.1') ? original.code : undefined;
    if (code !== undefined) {
      await page.evaluate(code => monaco.editor.getModels()[0]?.setValue(code), code);
      await page.waitForFunction(() => document.querySelector('.draft-toolbar [role="status"]')?.textContent === '已保存');
    }
    await page.evaluate(original => {
      for (const [key,value] of [['agent-lab:panel-widths:v1',original.width],['agent-lab:practice-heights:v1',original.height],['agent-lab:draft:v1:0.1',original.draft],['agent-lab:draft:v1:0.10',original.providerDraft]]) {
        if (value === null) localStorage.removeItem(key); else localStorage.setItem(key,value);
      }
      delete window.__heightModel; delete window.__heightEditor;
    }, original);
    await page.reload();
  }
}
