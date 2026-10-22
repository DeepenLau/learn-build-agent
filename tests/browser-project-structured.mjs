import assert from 'node:assert/strict';

export async function checkStructuredProject(page, baseURL, exportPath) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await page.goto(`${baseURL}/project/validate-model-fields`);
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  await page.click('text="参考版本与完整工程对照"');
  await page.selectOption('[aria-label="选择参考版本"]', 'validate-model-fields:starter');
  await page.click('loc=role:button[name="保留当前工程并使用所选参考"]');
  await page.waitForFunction(() => document.querySelector('.project-practice-heading')?.textContent.includes('validate-start-v1'));
  const negative = '{"region":"华南","amountCents":-1,"source":"south-02"}';
  const run = async (input, expected) => {
    await page.fill('[aria-label="工程输入"]', input);
    if (await page.evaluate(() => !!document.querySelector('[aria-label="运行时源码快照"]'))) await page.click('loc=role:button[name="返回当前工程"]');
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(button => button.textContent === '运行工程' && !button.disabled));
    await page.click('loc=role:button[name="运行工程"]');
    await page.waitForFunction(expected => document.querySelector('.project-run-output')?.textContent.includes(expected) && document.querySelector('.project-run-output > p')?.textContent !== '运行中', expected);
    return page.evaluate(() => document.querySelector('.project-run-output').textContent);
  };
  assert.match(await run(negative, '"amountCents": -1'), /运行完成/);
  const source = await page.evaluate(() => [...document.querySelectorAll('.project-guide-code')].find(section => section.querySelector('p').textContent.startsWith('参考')).querySelector('details pre').textContent);
  await page.selectOption('[aria-label="工程文件"]', 'src/answer.ts');
  // Use Monaco's public edit API; all runs and checks still go through the visible controls and real Worker.
  await page.evaluate(source => monaco.editor.getModels().find(model => model.uri.toString().endsWith('/src/answer.ts')).setValue(source), source);
  const invalid = await run(negative, 'schema_error');
  assert.match(invalid, /amountCents/);
  assert.equal(await page.evaluate(() => document.querySelector('.stream-output').dataset.streamState), 'complete');
  await page.click('loc=role:button[name*="定位错误：src/answer.ts:"]');
  await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('已定位 src/answer.ts'));
  assert.equal(await page.evaluate(() => document.querySelector('[aria-label="工程文件"]').value), 'src/answer.ts');
  const malformed = await run('{"amountCents":', 'parse_error');
  assert.doesNotMatch(malformed, /schema_error/);
  const zero = await run('{"region":"华北","amountCents":0,"source":"north-zero"}', '"amountCents": 0');
  assert.match(zero, /运行完成/); assert.match(zero, /north-zero/);
  assert.match(await run('数'.repeat(700), 'budget_error'), /运行失败/);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.result-content li')].some(item => item.textContent.includes('模型请求'))), false);
  assert.match(await run('   ', 'input_error'), /运行失败/);
  const diagnostics = await page.evaluate(async () => {
    const model = monaco.editor.getModels().find(model => model.uri.toString().endsWith('/src/answer.ts'));
    const getWorker = await monaco.typescript.getTypeScriptWorker();
    return (await (await getWorker(model.uri)).getSemanticDiagnostics(model.uri.toString())).map(item => item.code);
  });
  assert.deepEqual(diagnostics, [], 'actual Zod declarations resolve and infer the callback');
  await page.evaluate(source => monaco.editor.getModels().find(model => model.uri.toString().endsWith('/src/answer.ts')).setValue(source + '\nconst bad: number = "wrong";'), source);
  await page.waitForFunction(() => monaco.editor.getModelMarkers({}).some(marker => marker.code === '2322'));
  await page.evaluate(source => monaco.editor.getModels().find(model => model.uri.toString().endsWith('/src/answer.ts')).setValue(source), source);
  await page.click('loc=role:button[name="检查本课行为"]');
  await page.waitForFunction(() => document.querySelector('.lesson-article [role="status"]')?.textContent === '本次模拟行为检查通过。');
  const checks = await page.evaluate(() => [...document.querySelectorAll('.lesson-article li')].map(item => item.textContent));
  assert.ok(checks.some(text => text.includes('解析替换后的模型响应')));
  assert.ok(checks.every(text => text.startsWith('通过')));
  const downloading = page.waitForEvent('download', { timeout: 15000 });
  await page.click('loc=role:button[name="下载当前工程"]');
  const download = await downloading; await download.saveAs(exportPath);
  return { initialNegativeAccepted: true, schemaError: true, parseError: true, errorSource: 'src/answer.ts', streamCompletedBeforeValidationFailure: true, zero: true, dispatchBeforeBudget: false, zodDiagnostics: diagnostics, semanticErrorDetected: 2322, checks: checks.length, exportPath, editorInput: 'Monaco public edit API; native typing not established by this check' };
}

export async function checkStructuredContinuation(page, baseURL) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  await page.goto(`${baseURL}/project/stream-interruption`);
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  await page.click('text="参考版本与完整工程对照"');
  await page.selectOption('[aria-label="选择参考版本"]', 'stream-interruption:reference');
  await page.click('loc=role:button[name="保留当前工程并使用所选参考"]');
  const read = async file => {
    await page.selectOption('[aria-label="工程文件"]', file);
    await page.waitForFunction(file => monaco.editor.getModels().some(model => model.uri.toString().endsWith('/' + file)), file);
    return page.evaluate(file => monaco.editor.getModels().find(model => model.uri.toString().endsWith('/' + file)).getValue(), file);
  };
  const write = async (file, source) => {
    await page.selectOption('[aria-label="工程文件"]', file);
    await page.waitForFunction(file => monaco.editor.getModels().some(model => model.uri.toString().endsWith('/' + file)), file);
    await page.evaluate(({file,source}) => monaco.editor.getModels().find(model => model.uri.toString().endsWith('/' + file)).setValue(source), { file, source });
  };
  const reference = file => page.evaluate(file => [...document.querySelectorAll('.project-guide-code')].find(section => section.querySelector('p').textContent.startsWith('参考') && section.querySelector('p').textContent.includes(file)).querySelector('details pre').textContent, file);
  const move = async id => {
    await page.click(`loc=css:.project-course-nav a[href="/project/${id}"]`);
    await page.waitForFunction(id => location.pathname.endsWith(id) && document.querySelector('.editor-state')?.textContent === '编辑器可用', id);
  };
  const run = async (input, expected) => {
    await page.fill('[aria-label="工程输入"]', input);
    await page.click('loc=role:button[name="运行工程"]');
    await page.waitForFunction(expected => document.querySelector('.project-run-output')?.textContent.includes(expected) && document.querySelector('.project-run-output > p')?.textContent !== '运行中', expected);
  };
  const check = async () => {
    await page.click('loc=role:button[name="检查本课行为"]');
    await page.waitForFunction(() => document.querySelector('.lesson-article [role="status"]')?.textContent === '本次模拟行为检查通过。');
  };
  const custom = '只使用给定事实，保留我的来源规则。';
  await write('src/prompt.ts', `export const instructions = '${custom}';`);
  let main = (await read('src/main.ts')).replace(/\binput\b/g, 'question').replace('{ question,', '{ input: question,');
  await write('src/main.ts', main);
  await run('我的上一课工程', '运行完成');
  await move('request-budget');
  await page.click('loc=role:button[name="补入本课提供的文件"]');
  await write('src/budget.ts', await reference('src/budget.ts'));
  main = (await read('src/main.ts')).replace("import { instructions } from './prompt';", "import { instructions } from './prompt';\nimport { buildRequest } from './budget';").replace('streamAnswer({ input: question, instructions, max_output_tokens: 512 }, adapters)', 'streamAnswer(buildRequest(question, instructions), adapters)');
  await write('src/main.ts', main);
  assert.match(await read('src/prompt.ts'), /保留我的来源规则/);
  await run('数'.repeat(700), 'budget_error');
  await check();
  await move('parse-model-json');
  await page.click('loc=role:button[name="补入本课提供的文件"]');
  assert.match(await read('src/prompt.ts'), /保留我的来源规则/);
  await write('src/prompt.ts', `export const instructions = '请输出 JSON，${custom}';`);
  await write('src/answer.ts', await reference('src/answer.ts'));
  main = (await read('src/main.ts')).replace("import { instructions } from './prompt';", "import { instructions } from './prompt';\nimport { parseAnswer } from './answer';").replace('answer: response.output_text', 'answer: parseAnswer(response.output_text)');
  await write('src/main.ts', main);
  await run('{"region":"西南","amountCents":67000,"source":"continued-source"}', 'continued-source');
  await check();
  await move('validate-model-fields');
  await write('src/answer.ts', await reference('src/answer.ts'));
  await check();
  await run('{"region":"西南","amountCents":0,"source":"continued-zero"}', '"amountCents": 0');
  const request = await page.evaluate(() => JSON.parse([...document.querySelectorAll('.result-content li')].find(item => item.querySelector('summary')?.textContent.includes('模型请求')).querySelector('pre').textContent));
  assert.equal(request.instructions, `请输出 JSON，${custom}`);
  assert.equal(request.stream, true);
  assert.match(await read('src/main.ts'), /run\(question: string/);
  assert.match(await read('src/prompt.ts'), /保留我的来源规则/);
  return { from: 'stream-interruption:reference', currentProjectContinued: true, entryParameter: 'question', customInstructionPreserved: custom, filesAdded: ['src/budget.ts', 'src/answer.ts'], budgetThenDecodeThenSchema: true, streamingRetained: true, wholeReferenceReplacementAfterStart: false };
}
