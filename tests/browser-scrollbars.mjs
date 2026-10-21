import assert from 'node:assert/strict';

export async function checkScrollbars(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.goto(`${baseURL}/lessons/0.3`);
  await page.waitForFunction(() => document.querySelector('.monaco-editor')?.getBoundingClientRect().height > 50);
  const original = await page.evaluate(() => ({ draft: localStorage.getItem('agent-lab:draft:v1:0.3'), code: monaco.editor.getModels()[0].getValue() }));
  const regions = ['.course-sidebar', '.lesson-article', '.result-content'];
  const hiddenColor = 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)';
  const evidence = [];
  const waitHidden = selector => page.waitForFunction(({ selector, hiddenColor }) => getComputedStyle(document.querySelector(selector)).scrollbarColor === hiddenColor, { selector, hiddenColor });
  try {
    await page.evaluate(() => monaco.editor.getModels()[0].setValue('for (let i = 0; i < 80; i++) console.log("scrollbar row", i); return { done: true };'));
    await page.press('loc=role:button[name="运行代码"]', 'Enter');
    await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('scrollbar row'));
    await page.hover('loc=css:.course-brand');
    for (const selector of regions) {
      await waitHidden(selector);
      const width = await page.evaluate(selector => document.querySelector(selector).clientWidth, selector);
      await page.hover(`loc=css:${selector}`);
      await page.waitForFunction(({ selector, hiddenColor }) => getComputedStyle(document.querySelector(selector)).scrollbarColor !== hiddenColor, { selector, hiddenColor });
      await page.hover('loc=css:.course-brand');
      await waitHidden(selector);
      assert.equal(await page.evaluate(selector => document.querySelector(selector).clientWidth, selector), width);

      // Programmatic scrolling exercises the same native event without keeping the pointer over the region.
      await page.evaluate(selector => { const node = document.querySelector(selector); node.scrollTop = node.scrollTop > 100 ? 0 : 180; }, selector);
      await page.waitForFunction(selector => document.querySelector(selector).dataset.scrolling === 'true', selector);
      await page.waitForFunction(({ selector, hiddenColor }) => getComputedStyle(document.querySelector(selector)).scrollbarColor !== hiddenColor, { selector, hiddenColor });
      for (const other of regions.filter(other => other !== selector)) await waitHidden(other);
      await waitHidden(selector);
      assert.equal(await page.evaluate(selector => document.querySelector(selector).hasAttribute('data-scrolling'), selector), false);
      evidence.push(`${selector}: idle hidden, hover visible, scroll visible outside hover, independent timeout, unchanged content width`);
    }

    await page.press('loc=css:.lesson-article', 'PageDown');
    await page.waitForFunction(() => document.querySelector('.lesson-article').dataset.scrolling === 'true');
    await waitHidden('.lesson-article');
    evidence.push('keyboard scrolling reveals the article scrollbar and it hides after scrolling stops');
    return { evidence };
  } finally {
    await page.evaluate(code => monaco.editor.getModels()[0]?.setValue(code), original.code);
    await page.waitForFunction(code => JSON.parse(localStorage.getItem('agent-lab:draft:v1:0.3'))?.current.code === code, original.code);
    await page.evaluate(draft => {
      if (draft === null) localStorage.removeItem('agent-lab:draft:v1:0.3'); else localStorage.setItem('agent-lab:draft:v1:0.3', draft);
    }, original.draft);
    await page.reload();
  }
}
