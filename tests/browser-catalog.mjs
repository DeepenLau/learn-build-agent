import assert from 'node:assert/strict';

// Invoke with an existing ego-browser Page; the caller owns the TaskSpace.
export async function checkCatalogOverview(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await page.goto(baseURL);
  const text = await page.evaluate(() => document.body.innerText);
  assert.match(text, /208/);
  assert.match(text, /17/);
  assert.match(text, /完整学习路径/);
  return ['overview exposes the complete17chapter208lesson course'];
}

export async function checkExactLessonSearch(page) {
  await page.fill('input[aria-label="搜索完整课程"]', '1.7');
  await page.waitForSelector('.course-overview .search-count');
  const matches = await page.evaluate(() => [...document.querySelectorAll('.overview-chapter a')].map(link => link.getAttribute('href')));
  assert.deepEqual(matches, ['/lessons/1.7']);
  return ['complete lesson numbers match exactly'];
}

export async function runCatalogChecks(page, baseURL, outline) {
  const evidence = await checkCatalogOverview(page, baseURL);
  const expected = [...outline.matchAll(/^- (\d+\.\d+) (.+)$/gm)].map(match => ({ id: match[1], title: match[2].replace(/（选做）|（选修）/g, ''), optional: /（选做）|（选修）/.test(match[2]) }));
  const entries = await page.evaluate(() => [...document.querySelectorAll('.overview-chapter a')].map(link => ({ id: link.querySelector('.lesson-number').textContent, title: link.querySelector('span:nth-child(2)').childNodes[0].textContent, optional: !!link.querySelector('.optional-label'), published: !!link.querySelector('.published-label') })));
  assert.equal(entries.length, 208);
  assert.equal(new Set(entries.map(entry => entry.id)).size, 208);
  assert.deepEqual(entries.map(({ id, title, optional }) => ({ id, title, optional })), expected);
  assert.equal(entries.filter(entry => entry.optional).length, 22);
  assert.ok(entries.some(entry => entry.id === '0.3' && entry.published));
  assert.ok(entries.filter(entry => Number(entry.id.split('.')[0]) >= 5).every(entry => !entry.published));
  evidence.push('all208unique ordered IDs/titles and22optional markers match the approved outline; future chapters unpublished');
  await checkExactLessonSearch(page);
  evidence.push('exact lesson-number search');
  await page.fill('input[aria-label="搜索完整课程"]', '管理会话与上下文');
  await page.waitForFunction(() => document.querySelectorAll('.overview-chapter a').length === 12);
  await page.fill('input[aria-label="搜索完整课程"]', '并不存在的课时zzzz');
  await page.waitForSelector('.overview-empty');
  assert.match(await page.evaluate(() => document.querySelector('.overview-empty').textContent), /没有匹配/);
  await page.click('.overview-empty button');
  await page.waitForFunction(() => document.querySelectorAll('.overview-chapter a').length === 208);
  evidence.push('chapter search, no-results explanation and clear restore the catalog');
  await page.click('.course-start a');
  await page.waitForURL('**/lessons/0.1');
  await page.waitForSelector('.lesson-article');
  assert.match(await page.evaluate(() => document.querySelector('.lesson-article').textContent), /已上线.*本节目标/s);
  assert.equal(await page.evaluate(() => document.querySelector('.course-sidebar [aria-current="page"]')?.getAttribute('href')), '/lessons/0.1');
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined, { timeout: 20000 });
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.course-sidebar')).display), 'block');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  evidence.push('start opens delivered0.1 with Monaco, current catalog location and desktop side-by-side layout');
  await page.goto(`${baseURL}/lessons/5.1`);
  assert.match(await page.evaluate(() => document.querySelector('.lesson-article').textContent), /待上线.*状态图.*终态/s);
  assert.equal(await page.evaluate(() => document.querySelector('.practice-panel')), null);
  assert.equal(await page.evaluate(() => document.querySelector('.course-sidebar [aria-current="page"]')?.getAttribute('href')), '/lessons/5.1');
  await page.click('a[aria-label^="上一节："]');
  await page.waitForURL('**/lessons/4.14');
  await page.click('a[aria-label^="下一节："]');
  await page.waitForURL('**/lessons/5.1');
  await page.goto(`${baseURL}/lessons/0.1`);
  assert.equal(await page.evaluate(() => !!document.querySelector('.lesson-navigation > [aria-disabled="true"]')), true);
  assert.equal(await page.evaluate(() => document.querySelector('.lesson-navigation a')?.getAttribute('href')), '/lessons/0.2');
  await page.goto(`${baseURL}/lessons/16.13`);
  assert.match(await page.evaluate(() => document.querySelector('.lesson-article').textContent), /选修课时.*部署独立业务助理/s);
  assert.match(await page.evaluate(() => document.querySelector('.lesson-navigation [aria-disabled="true"]').textContent), /最后一节/);
  await page.goto(`${baseURL}/lessons/not-a-lesson`);
  assert.match(await page.evaluate(() => document.body.innerText), /未找到这个课时/);
  await page.click('a[href="/"]');
  await page.waitForURL(baseURL + '/');
  evidence.push('future direct route has specific goal with no fake practice; cross-chapter previous/next, first/last limits and unknown route recovery work');
  await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert.notEqual(dark, 'rgb(255, 255, 255)');
  await page.selectOption('select[aria-label="外观主题"]', 'light');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert.notEqual(light, dark);
  await page.selectOption('select[aria-label="外观主题"]', 'dark');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), dark);
  await page.selectOption('select[aria-label="外观主题"]', 'system');
  await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), light);
  assert.match(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-sans')), /Geist/);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('button')).transitionDuration), '0s');
  evidence.push('system dark/light, explicit overrides, restore system, Geist font mapping and reduced-motion styles');
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.goto(`${baseURL}/lessons/0.3`);
  await page.waitForFunction(() => !document.querySelector('.monaco-editor'));
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.course-sidebar')).display), 'none');
  await page.click('button[aria-label="打开学习目录"]');
  await page.waitForSelector('[role="dialog"]');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].some(dialog => dialog.getClientRects().length && dialog.contains(document.activeElement))), true);
  for (let index = 0; index < 25; index++) await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].some(dialog => dialog.getClientRects().length && dialog.contains(document.activeElement))), true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => ![...document.querySelectorAll('[role="dialog"]')].some(dialog => dialog.getClientRects().length));
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '打开学习目录');
  await page.click('button[aria-label="打开学习目录"]');
  await page.waitForSelector('[role="dialog"]');
  await page.fill('[role="dialog"] input', '5.1');
  await page.waitForFunction(() => document.querySelectorAll('[role="dialog"] .directory-chapter a').length === 1);
  await page.click('[role="dialog"] a[href="/lessons/5.1"]');
  await page.waitForURL('**/lessons/5.1');
  await page.waitForFunction(() => ![...document.querySelectorAll('[role="dialog"]')].some(dialog => dialog.getClientRects().length));
  await page.goto(`${baseURL}/lessons/0.3`);
  await page.click('button[role="tab"]:text-is("代码与结果")');
  await page.waitForFunction(() => !document.querySelector('.practice-panel').classList.contains('mobile-hidden'));
  assert.match(await page.evaluate(() => document.querySelector('.practice-panel').textContent), /手机可阅读.*示例结果/s);
  assert.equal(await page.evaluate(() => document.querySelector('.run-toolbar')), null);
  await page.click('button[role="tab"]:text-is("讲解")');
  await page.waitForFunction(() => !document.querySelector('.lesson-article').classList.contains('mobile-hidden'));
  assert.match(await page.evaluate(() => document.querySelector('.lesson-article h1').textContent), /0.3/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  evidence.push('mobile drawer focuses/traps/returns focus, Escape and result selection close it; readonly code/example and reading tabs preserve current lesson without overflow');
  return evidence;
}

export async function checkCatalogNavigationLifecycle(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await page.goto(baseURL);
  await page.click('.course-start a');
  await page.waitForURL('**/lessons/0.3');
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用', undefined, { timeout: 20000 });
  await page.evaluate(() => {
    window.__navigationStops = 0;
    window.__navigationGuard = event => event.preventDefault();
    window.addEventListener('course-navigation-request', window.__navigationGuard);
    window.addEventListener('course-before-navigation', () => { window.__navigationStops++; });
  });
  await page.click('a[aria-label^="下一节："]');
  assert.match(await page.url(), /\/lessons\/0\.3$/);
  assert.equal(await page.evaluate(() => window.__navigationStops), 0);
  await page.evaluate(() => window.removeEventListener('course-navigation-request', window.__navigationGuard));
  await page.click('a[aria-label^="下一节："]');
  await page.waitForURL('**/lessons/0.4');
  assert.equal(await page.evaluate(() => window.__navigationStops), 1);
  await page.click('a[aria-label^="上一节："]');
  await page.waitForURL('**/lessons/0.3');
  await page.waitForFunction(() => [...document.querySelectorAll('.editor-state')].some(element => element.getClientRects().length && element.textContent === '编辑器可用'), undefined, { timeout: 20000 });
  return ['navigation guard cancels without stopping; approved navigation signals stop; home→0.3→0.4→0.3 restores ready editor'];
}
