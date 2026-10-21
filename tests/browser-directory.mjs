import assert from 'node:assert/strict';

export async function checkDirectoryToggle(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.goto(`${baseURL}/lessons/0.1`);
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  const original = await page.evaluate(() => Object.fromEntries(['agent-lab:panel-widths:v1', 'agent-lab:directory-collapsed:v1', 'agent-lab:practice-heights:v1'].map(key => [key, localStorage.getItem(key)])));
  const widths = () => page.evaluate(() => {
    const group = [...document.querySelectorAll('.course-panels')].find(node => node.getBoundingClientRect().width > 0);
    return [...group.querySelectorAll(':scope > [data-panel]')].map(node => node.getBoundingClientRect().width);
  });
  const evidence = [];
  try {
    await page.evaluate(() => {
      localStorage.setItem('agent-lab:directory-collapsed:v1', 'false');
      localStorage.setItem('agent-lab:panel-widths:v1', '[20,35,45]');
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    await page.fill('loc=css:.course-sidebar input', '0.');
    await page.evaluate(() => { window.__directoryModel = monaco.editor.getModels()[0]; window.__directoryEditor = document.querySelector('.monaco-editor'); });
    const expanded = await widths();
    await page.click('loc=role:button[name="收起课程目录"]');
    await page.waitForFunction(ratio => {
      const panes = [...document.querySelectorAll('.course-panels > [data-panel]')].map(node => node.getBoundingClientRect().width);
      return panes[0] < 1 && Math.abs(panes[1] / panes[2] - ratio) < .001;
    }, expanded[1] / expanded[2]);
    const collapsed = await widths();
    assert.ok(collapsed[1] > expanded[1] && collapsed[2] > expanded[2], 'both content panes gain space');
    assert.ok(Math.abs(collapsed[1] / collapsed[2] - expanded[1] / expanded[2]) < .001);
    assert.ok(await page.evaluate(() => document.querySelector('.course-sidebar').inert && !document.querySelector('.course-sidebar').getClientRects().length));
    assert.equal(await page.evaluate(() => document.querySelector('[aria-label="调整目录与正文宽度"]').getClientRects().length), 0);
    assert.ok(await page.evaluate(() => window.__directoryModel === monaco.editor.getModels()[0] && window.__directoryEditor === document.querySelector('.monaco-editor')));
    await page.press('loc=role:button[name="展开课程目录"]', 'Enter');
    await page.waitForFunction(expected => Math.abs(document.querySelector('[data-course-pane="directory"]').getBoundingClientRect().width - expected) < 2, expanded[0]);
    const reopened = await widths();
    reopened.forEach((width, index) => assert.ok(Math.abs(width - expanded[index]) < 2));
    assert.equal(await page.evaluate(() => document.querySelector('.course-sidebar input').value), '0.');
    evidence.push('collapse shares space proportionally; keyboard expansion restores widths, editor identity and directory search');

    await page.click('loc=role:button[name="收起课程目录"]');
    await page.waitForFunction(expected => Math.abs(document.querySelector('[data-course-pane="lesson"]').getBoundingClientRect().width - expected) < 2, collapsed[1]);
    await page.press('loc=css:[aria-label="调整正文与练习宽度"]', 'ArrowRight');
    const adjusted = await widths();
    assert.ok(adjusted[1] > collapsed[1]);
    assert.equal(adjusted[0], 0);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('agent-lab:panel-widths:v1')));
    assert.equal(stored[0], 20);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    (await widths()).forEach((width, index) => assert.ok(Math.abs(width - adjusted[index]) < 2));
    await page.press('loc=css:.lesson-article .lesson-navigation a[href="/lessons/0.2"]', 'Enter');
    await page.waitForFunction(expected => location.pathname === '/lessons/0.2' && Math.abs(document.getElementById('0.2-lesson')?.getBoundingClientRect().width - expected) < 2, adjusted[1]);
    (await widths()).forEach((width, index) => assert.ok(Math.abs(width - adjusted[index]) < 2));
    await page.click('loc=role:button[name="展开课程目录"]');
    await page.waitForFunction(expected => Math.abs(document.querySelector('[data-course-pane="directory"]').getBoundingClientRect().width - expected) < 2, expanded[0]);
    assert.ok(Math.abs((await widths())[0] - expanded[0]) < 2);
    evidence.push('collapsed layout remains resizable; reload and client navigation preserve collapse and proportions');

    await page.click('loc=role:button[name="收起课程目录"]');
    await page.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.desktop-directory-trigger')].filter(n => n.getClientRects().length).length), 0);
    await page.click('loc=role:button[name="打开学习目录"]');
    await page.waitForSelector('loc=css:.course-drawer', { state: 'visible' });
    assert.ok(await page.evaluate(() => document.querySelector('.course-drawer input').getClientRects().length));
    await page.press('loc=css:.course-drawer input', 'Escape');
    await page.waitForSelector('loc=css:.course-drawer', { state: 'hidden' });
    await page.click('loc=role:tab[name="代码与结果"]');
    assert.ok(await page.evaluate(() => document.querySelector('.readonly-code').getClientRects().length));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
    assert.equal((await widths())[0], 0);
    evidence.push('mobile drawer and code tab remain usable; desktop collapse survives a breakpoint round trip');

    await page.goto(baseURL);
    await page.waitForSelector('loc=role:button[name="展开课程目录"]');
    assert.equal(await page.evaluate(() => document.querySelector('.course-sidebar').getClientRects().length), 0);
    await page.click('loc=role:button[name="展开课程目录"]');
    assert.ok(await page.evaluate(() => document.querySelector('.course-sidebar').getClientRects().length));
    evidence.push('overview uses the same persistent directory toggle');
    return { expanded, collapsed, adjusted, evidence };
  } finally {
    await page.evaluate(original => {
      for (const [key, value] of Object.entries(original)) {
        if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
      }
      delete window.__directoryModel; delete window.__directoryEditor;
    }, original);
    await page.reload();
  }
}
