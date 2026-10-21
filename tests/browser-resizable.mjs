import assert from 'node:assert/strict';

// Use an existing Ego page; save and restore only this test's three storage keys.
export async function checkResizableLayout(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await page.goto(`${baseURL}/lessons/0.1`);
  await page.click('[aria-label="实践内容"] button:text-is("练习代码")');
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  const original = await page.evaluate(() => ({ layout: localStorage.getItem('agent-lab:panel-widths:v1'), draft: localStorage.getItem('agent-lab:draft:v1:0.1'), providerDraft: localStorage.getItem('agent-lab:draft:v1:0.10'), code: monaco.editor.getModels()[0].getValue() }));
  let providerCode;
  const evidence = [];
  const record = text => { evidence.push(text); console.log(text); };
  const widths = () => page.evaluate(() => [...document.querySelectorAll('.course-panels')].find(g => g.getBoundingClientRect().width > 0) ? [...[...document.querySelectorAll('.course-panels')].find(g => g.getBoundingClientRect().width > 0).querySelectorAll(':scope > [data-panel]')].map(p => p.getBoundingClientRect().width) : []);
  const handle = index => page.evaluate(index => {
    const group = [...document.querySelectorAll('.course-panels')].find(g => g.getBoundingClientRect().width > 0);
    const rect = group.querySelectorAll('.course-resize-handle')[index].getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + 100 };
  }, index);
  async function drag(index, distance) {
    const p = await handle(index);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + distance, p.y, { steps: 8 });
    await page.mouse.up();
  }
  try {
    await page.dblclick('loc=css:[aria-label="调整目录与正文宽度"]');
    await page.dblclick('loc=css:[aria-label="调整正文与练习宽度"]');
    await page.evaluate(() => { window.__resizeModel = monaco.editor.getModels()[0]; window.__resizeEditor = document.querySelector('.monaco-editor'); document.querySelector('.lesson-article').scrollTop = 300; });
    const initial = await widths();
    assert.equal(initial.length, 3);
    await drag(0, 100);
    const left = await widths();
    assert.ok(left[0] > initial[0] + 80);
    assert.ok(Math.abs(left[2] - initial[2]) < 2, 'left divider leaves practice width unchanged');
    await drag(1, -100);
    const right = await widths();
    assert.ok(right[2] > left[2] + 80);
    assert.ok(Math.abs(right[0] - left[0]) < 2, 'right divider leaves directory width unchanged');
    assert.ok(await page.evaluate(() => window.__resizeModel === monaco.editor.getModels()[0] && window.__resizeEditor === document.querySelector('.monaco-editor')));
    assert.equal(await page.evaluate(() => monaco.editor.getModels()[0].getValue()), original.code);
    assert.ok(await page.evaluate(() => document.querySelector('.lesson-article').scrollTop > 0));
    record('both pointer dividers resize adjacent panes; editor/model identity, code and reading position remain');

    await page.press('loc=css:[aria-label="调整正文与练习宽度"]', 'ArrowRight');
    const keyboard = await widths();
    assert.ok(keyboard[1] > right[1]);
    const saved = await page.evaluate(() => localStorage.getItem('agent-lab:panel-widths:v1'));
    assert.equal(JSON.parse(saved).length, 3);
    await page.reload();
  await page.click('[aria-label="实践内容"] button:text-is("练习代码")');
    await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    const restored = await widths();
    restored.forEach((w, i) => assert.ok(Math.abs(w - keyboard[i]) < 2));
    record('keyboard resize persists and reload restores all three widths');

    await page.click('loc=css:.course-sidebar a[href="/lessons/0.2"]');
    await page.waitForFunction(expected => location.pathname === '/lessons/0.2' && Math.abs(document.getElementById('0.2-lesson')?.getBoundingClientRect().width - expected) < 2, restored[1]);
    const next = await widths();
    next.forEach((w, i) => assert.ok(Math.abs(w - restored[i]) < 2));
    assert.ok(await page.evaluate(() => { const ids = [...document.querySelectorAll('[data-panel], [data-group]')].map(n => n.id); return new Set(ids).size === ids.length; }));
    record('client navigation preserves width preferences with unique panel ids');

    await page.press('loc=css:[aria-label="调整目录与正文宽度"]', 'Home');
    await page.press('loc=css:[aria-label="调整正文与练习宽度"]', 'Home');
    const minimum = await widths();
    [160, 240, 320].forEach((min, i) => assert.ok(minimum[i] >= min - 1));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.dblclick('loc=css:[aria-label="调整目录与正文宽度"]');
    await page.dblclick('loc=css:[aria-label="调整正文与练习宽度"]');
    const reset = await widths();
    assert.ok(reset[0] > minimum[0] && reset[1] > minimum[1]);
    record('keyboard limits keep every pane usable; double-click resets widths');

    const beforeMobile = await page.evaluate(() => ({ layout: localStorage.getItem('agent-lab:panel-widths:v1'), code: monaco.editor.getModels()[0].getValue() }));
    await page.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.course-resize-handle')].filter(x => x.getClientRects().length).length), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.click('loc=role:tab[name="代码与结果"]');
    assert.equal(await page.evaluate(() => document.querySelector('.readonly-code').textContent), beforeMobile.code);
    assert.ok(await page.evaluate(() => document.querySelector('.mobile-lesson-footer').getClientRects().length));
    await page.click('loc=role:tab[name="讲解"]');
    assert.ok(await page.evaluate(() => document.querySelector('.lesson-article').getClientRects().length));
    assert.equal(await page.evaluate(() => localStorage.getItem('agent-lab:panel-widths:v1')), beforeMobile.layout);
    await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
    await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    const back = await widths();
    back.forEach((w, i) => assert.ok(Math.abs(w - reset[i]) < 2));
    record('mobile reading/code tabs and footer work without overflow; desktop preferences survive the breakpoint');

    // This lesson's 15-second budget leaves time for native pointer input; no model call is made.
    await page.goto(`${baseURL}/lessons/0.10`);
    await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    providerCode = await page.evaluate(() => monaco.editor.getModels()[0].getValue());
    await page.evaluate(() => monaco.editor.getModels()[0].setValue('console.log("running while resizing"); await new Promise(() => {});'));
    await page.press('loc=role:button[name="运行代码"]', 'Enter');
    await page.waitForFunction(() => document.querySelector('.result-title')?.textContent === '运行中');
    await drag(1, 60);
    assert.equal(await page.evaluate(() => document.querySelector('.result-title')?.textContent), '运行中');
    await page.press('loc=role:button[name="停止运行"]', 'Enter');
    await page.waitForFunction(() => document.querySelector('.result-title')?.textContent === '已停止');
    assert.match(await page.evaluate(() => document.querySelector('.result-content').textContent), /running while resizing/);
    record('resizing keeps an active execution alive; stop still retains its output');
    await page.evaluate(code => monaco.editor.getModels()[0].setValue(code), providerCode);
    await page.waitForFunction(() => document.querySelector('.draft-toolbar [role="status"]')?.textContent === '已保存');
    return { initial, left, right, keyboard, restored, reset, evidence };
  } finally {
    if (providerCode !== undefined && (await page.url()).endsWith('/lessons/0.10')) {
      await page.evaluate(code => monaco.editor.getModels()[0]?.setValue(code), providerCode);
      await page.waitForFunction(code => JSON.parse(localStorage.getItem('agent-lab:draft:v1:0.10'))?.current.code === code, providerCode);
    }
    await page.evaluate(original => {
      for (const [key, value] of [['agent-lab:panel-widths:v1', original.layout], ['agent-lab:draft:v1:0.1', original.draft], ['agent-lab:draft:v1:0.10', original.providerDraft]]) {
        if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
      }
      delete window.__resizeModel; delete window.__resizeEditor;
    }, original);
    await page.reload();
  }
}
