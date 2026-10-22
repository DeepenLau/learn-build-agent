import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { minimalProject } from '../src/lib/project-course/minimal';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { instructionProject } from '../src/lib/project-course/stage-one';
import type { ProjectSource } from '../src/lib/execution/types';

async function accept(project: ProjectSource, file: string, changed: string, expected: unknown, editedExpected: unknown) {
  const directory = await mkdtemp(join(tmpdir(), 'course-standalone-'));
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(project));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  const install = spawn('pnpm', ['install', '--ignore-scripts'], { cwd: directory, stdio: 'inherit' });
  assert.equal(await new Promise(resolve => install.on('exit', resolve)), 0, 'clean package installation');
  const server = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stderr.on('data', chunk => process.stderr.write(chunk));
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      const timer = setTimeout(() => reject(new Error('独立服务启动超时')), 10_000);
      server.stdout.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) { clearTimeout(timer); resolveUrl(match[0]); } });
      server.once('exit', code => { clearTimeout(timer); reject(new Error(`独立服务退出 ${code}`)); });
    });
    const run = async (runId: string) => {
      const response = await fetch(`${url}/api/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId, input: '开发者' }) });
      assert.equal(response.status, 200); return response.json();
    };
    const browser = await executeSandbox({ project, data: '开发者' }, { simulatedModel: simulateProjectModel });
    const local = await run('first');
    assert.equal(browser.status, 'completed'); assert.equal(local.status, 'completed', local.error); assert.deepEqual(local.value, browser.value);
    assert.deepEqual(local.value, expected);
    await writeFile(join(directory, 'project', file), changed);
    const edited = await run('edited');
    assert.deepEqual(edited.value, editedExpected);
    const webpageEdited = await executeSandbox({ project: { ...project, files: { ...project.files, [file]: changed } }, data: '开发者' }, { simulatedModel: simulateProjectModel });
    assert.deepEqual(edited.value, webpageEdited.value);
    assert.equal((await fetch(url)).status, 200);
    const app = await fetch(`${url}/app.js`); assert.equal(app.status, 200); assert.match(app.headers.get('content-type') ?? '', /javascript/);
    assert.equal((await fetch(`${url}/api/run`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://untrusted.example' }, body: '{}' })).status, 403);
    assert.equal((await readFile(join(directory, 'project', file), 'utf8')), changed);
    await writeFile(join(directory, 'project', project.entry), 'export function run() { while (true) {} }');
    for (const delay of [30, 600]) {
      const runId = `cancelled-${delay}`;
      const interrupted = run(runId);
      await new Promise(resolve => setTimeout(resolve, delay));
      await fetch(`${url}/api/stop`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId }) });
      assert.equal((await interrupted).status, 'stopped');
    }
    await writeFile(join(directory, 'project', file), changed);
    await writeFile(join(directory, 'project', project.entry), project.files[project.entry]);
    assert.equal((await run('after-stop')).status, 'completed');
    console.log(JSON.stringify({ directory, url, original: local.value, edited: edited.value, sharedRuntime: true, install: 'passed', originBoundary: 'passed' }, null, 2));
  } finally { if (server.exitCode === null && server.signalCode === null) { server.kill('SIGTERM'); await new Promise(resolve => server.once('exit', resolve)); } }
}
async function main() {
  const greeting = { ...minimalProject, files: { ...minimalProject.files, 'src/greeting.ts': `export function greet(name: string) { return '欢迎，' + name; }` } };
  await accept(greeting, 'src/greeting.ts', `export function greet(name: string) { return '已修改，' + name; }`, { message: '欢迎，开发者' }, { message: '已修改，开发者' });
  await accept(instructionProject, 'src/prompt.ts', `export const instructions = '只输出给定来源。';`, { answer: '模拟回答：开发者\n收到的指令：你是业务助理，只根据给定记录，用列表回答。' }, { answer: '模拟回答：开发者\n收到的指令：只输出给定来源。' });
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
