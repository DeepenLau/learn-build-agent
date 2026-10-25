import assert from 'node:assert/strict';

// Use a test-owned origin: the suite creates reference copies, learner edits and checkpoints.
export async function checkProjectInputRetention(page, baseURL, cases) {
  const activate = selector => page.press(selector, 'Enter');
  let currentLesson;
  const root = () => `#project-${currentLesson}-lesson `;
  const ready = () => page.waitForFunction(() => [...document.querySelectorAll('.editor-state')].some(e => e.getClientRects().length && e.textContent === '编辑器可用'));
  const saved = () => page.waitForFunction(() => [...document.querySelectorAll('.project-draft-controls')].some(e => e.getClientRects().length && e.textContent.includes('工程已自动保存')));
  const read = () => page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => { const request = indexedDB.open('agent-lab-project-records', 1); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try { return await new Promise((resolve, reject) => { const request = database.transaction('records').objectStore('records').get('agent-lab:project-draft:v1:business-assistant'); request.onsuccess = () => resolve(JSON.parse(request.result)); request.onerror = () => reject(request.error); }); }
    finally { database.close(); }
  });
  const chooseReference = async (id, version) => {
    const open = await page.evaluate(() => [...document.querySelectorAll('.project-draft-controls > details')].find(e => e.getClientRects().length)?.open);
    if (!open) await activate(`${root()}.project-draft-controls > details > summary >> nth=0`);
    await page.selectOption(`${root()}[aria-label="选择参考版本"]`, `${id}:reference`);
    await activate('loc=role:button[name="保留当前工程并使用所选参考"]');
    await page.waitForFunction(version => [...document.querySelectorAll('.project-practice-heading')].some(e => e.getClientRects().length && e.textContent.includes(`我的工程 · ${version} ·`)), version);
    await ready(); await saved();
    const record = await read(); assert.equal(record.current.base.lessonId, id);
  };
  const verify = async (expected, label) => {
    const current = (await read()).current;
    assert.deepEqual(current.project, expected.project, `${label}: all files`);
    assert.equal(current.input, expected.input, `${label}: persisted input`);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('[aria-label="工程输入"]')].find(e => e.getClientRects().length)?.value), expected.input, `${label}: visible input`);
  };
  const run = async label => {
    await activate('loc=role:button[name="运行工程"]');
    await page.waitForFunction(() => [...document.querySelectorAll('.project-run-status')].some(e => e.getClientRects().length && ['completed', 'failed', 'limited', 'stopped'].includes(e.dataset.state)));
    const outcome = await page.evaluate(() => { const element = [...document.querySelectorAll('.project-run-output')].find(e => e.getClientRects().length); return { status: element.querySelector('.project-run-status').dataset.state, error: element.querySelector('.error-message')?.textContent, mode: [...document.querySelectorAll('.project-result-mode')].find(e => e.getClientRects().length)?.textContent }; });
    assert.equal(outcome.mode, '模拟响应', label);
    assert.equal(outcome.status, 'completed', `${label}: ${outcome.error}`);
  };

  const results = [];
  for (const item of cases) {
    currentLesson = item.id;
    await page.goto(`${baseURL}/project/${item.id}`); await ready();
    await chooseReference(item.id, item.version);
    await page.selectOption('[aria-label="工程文件"]', 'src/main.ts'); await ready();
    await page.evaluate(id => { const model = monaco.editor.getModel(monaco.Uri.parse('file:///project/business-assistant/src/main.ts')); model.setValue(`${model.getValue()}\n// retained browser learner edit: ${id}\n`); }, item.id);
    await page.fill('[aria-label="工程输入"]', item.input); await saved();
    const expected = structuredClone((await read()).current);
    await activate('loc=role:button[name="保存本课工程检查点"]'); await saved();
    const point = (await read()).checkpoints.at(-1);
    await activate(`nav[aria-label="工程课时导航"] a[href="/project/${item.next}"]`);
    await page.waitForURL(`${baseURL}/project/${item.next}`); await ready();
    await verify(expected, `${item.id}: lesson navigation`);
    await page.reload(); await ready(); await verify(expected, `${item.id}: refresh on another lesson`);
    await activate(`nav[aria-label="工程课时导航"] a[href="/project/${item.id}"]`);
    await page.waitForURL(`${baseURL}/project/${item.id}`); await ready();
    await verify(expected, `${item.id}: return navigation`); await run(item.id);

    await page.evaluate(() => { const model = monaco.editor.getModel(monaco.Uri.parse('file:///project/business-assistant/src/main.ts')); model.setValue(`${model.getValue()}\n// later code before restore\n`); });
    await page.fill('[aria-label="工程输入"]', '恢复前的另一个输入'); await saved();
    const later = structuredClone((await read()).current);
    await chooseReference('first-model-request', item.firstVersion);
    assert.deepEqual((await read()).checkpoints.at(-1).draft, later, `${item.id}: automatic backup preserves later edits and input`);
    await activate(`${root()}.project-draft-controls > details > summary >> nth=1`);
    await activate(`${root()}[data-checkpoint="${point.id}"] > summary`);
    await activate(`${root()}[data-checkpoint="${point.id}"] > button`);
    await ready(); await saved(); await verify(expected, `${item.id}: checkpoint restore`);
    await run(`${item.id}: restored run`);
    await page.reload(); await ready(); await verify(expected, `${item.id}: restored refresh`);
    await run(`${item.id}: restored and refreshed run`);
    const result = { id: item.id, files: Object.keys(expected.project.files).length, navigation: true, refresh: true, checkpoint: true, laterEditsArchived: true, simulatedRuns: 3 };
    results.push(result); console.log(JSON.stringify(result));
  }
  return results;
}
