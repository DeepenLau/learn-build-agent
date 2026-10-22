import assert from 'node:assert/strict';

export async function checkProjectErrors(page, baseURL) {
  await page.goto(`${baseURL}/project`);
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  await page.press('loc=css:.project-draft-controls > details > summary >> nth=0', 'Enter');
  await page.selectOption('[aria-label="选择参考版本"]', 'minimal:starter');
  await page.press('loc=role:button[name="保留当前工程并使用所选参考"]', 'Enter');
  await page.waitForFunction(() => document.querySelector('.project-practice-heading')?.textContent.includes('minimal-v1'));
  const choose = async file => { await page.selectOption('[aria-label="工程文件"]', file); await page.waitForFunction(file => monaco.editor.getModels().some(model => model.uri.path.endsWith(file)), file); };
  const edit = async (file, code) => { await choose(file); await page.evaluate(({file,code}) => monaco.editor.getModels().find(model => model.uri.path.endsWith(file)).setValue(code), {file,code}); };
  const run = async () => { await page.press('loc=role:button[name="运行工程"]', 'Enter'); };
  const result = () => page.evaluate(() => document.querySelector('.result-content').textContent);
  await edit('src/greeting.ts', 'export function greet(name: string) {\n  const broken = ;\n}');
  await choose('src/main.ts'); await run();
  await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('定位错误：src/greeting.ts:2:18'));
  await page.press('loc=role:button[name="定位错误：src/greeting.ts:2:18"]', 'Enter');
  assert.equal(await page.evaluate(() => document.querySelector('[aria-label="工程文件"]').value), 'src/greeting.ts');
  await page.waitForFunction(() => document.querySelector('.execution-source-line'));

  const throwing = 'export function greet(name: string) {\n  console.log("before error");\n  throw new Error("project boom");\n}';
  await edit('src/greeting.ts', throwing); await run();
  await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('定位错误：src/greeting.ts:3:18'));
  assert.match(await result(), /before error/);
  const fixed = '// current edit\n\n\n\nexport function greet() { return "fixed current version"; }';
  await edit('src/greeting.ts', fixed);
  await page.waitForFunction(() => document.querySelector('.stale-result'));
  await page.press('loc=role:button[name="定位错误：src/greeting.ts:3:18"]', 'Enter');
  await page.waitForSelector('[aria-label="运行时源码快照"]');
  const oldSource = await page.evaluate(() => ({text:document.querySelector('[aria-label="运行时源码快照"]').textContent,line:document.querySelector('[data-source-line][aria-current="true"]').getAttribute('data-source-line')}));
  assert.match(oldSource.text, /project boom/); assert.doesNotMatch(oldSource.text, /fixed current version/); assert.equal(oldSource.line, '3');
  await page.press('loc=role:button[name="返回当前工程"]', 'Enter');
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');
  assert.equal(await page.evaluate(() => monaco.editor.getModels().find(model=>model.uri.path.endsWith('src/greeting.ts')).getValue()), fixed);
  await run(); await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('fixed current version'));

  await edit('src/greeting.ts', 'export function greet() {\n  const until = Date.now() + 600; while (Date.now() < until) {}\n  console.log("captured version");\n  return "captured version";\n}');
  await run();
  await page.evaluate(() => monaco.editor.getModels().find(model=>model.uri.path.endsWith('src/greeting.ts')).setValue('export function greet() { return "later version"; }'));
  await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('运行完成'));
  assert.match(await result(), /captured version/); assert.doesNotMatch(await result(), /later version/); assert.match(await result(), /结果已过期/);
  await page.press('loc=role:button[name="定位 src/greeting.ts:3:14"]','Enter');
  await page.waitForSelector('[aria-label="运行时源码快照"]');
  assert.match(await page.evaluate(()=>document.querySelector('[aria-label="运行时源码快照"]').textContent), /captured version/);
  await page.press('loc=role:button[name="返回当前工程"]','Enter');
  await page.waitForFunction(() => document.querySelector('.editor-state')?.textContent === '编辑器可用');

  await edit('src/main.ts', `import { greet } from './greeting';\nexport async function run() { return { message: await greet() }; }`);
  await edit('src/greeting.ts', 'export async function greet() { console.log("before stop"); await new Promise(() => {}); return "late"; }');
  await run(); await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('before stop'));
  await page.press('loc=role:button[name="停止运行"]','Enter');
  await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('已停止'));
  assert.match(await result(), /before stop/); assert.doesNotMatch(await result(), /"late"/);
  await edit('src/greeting.ts', 'export function greet() { return "after stop"; }');
  await run(); await page.waitForFunction(() => document.querySelector('.result-content')?.textContent.includes('after stop'));
  return ['cross-file compile and runtime errors open exact original file, line and column', 'stale result opens readonly captured source; current edit survives returning', 'editing during a Worker run cannot change its result or original event location', 'stop retains actual log, ignores late completion and allows a new run'];
}
