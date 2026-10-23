import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { createProjectArchive } from '../src/lib/project-course/export';
import { readProjectSource, projectSourceLimits } from '../src/lib/project-course/source';
import type { ProjectSource } from '../src/lib/execution/types';

const entry = 'src/main.ts';
const source = 'export function run() { return "ok"; }';
const project = (code = source): ProjectSource => ({ id: 'business-assistant', version: 'v1', entry, files: { [entry]: code } });

test('running and saving a project enforce the same UTF-8 source limit', async () => {
  const oversized = project('/*' + '中'.repeat(Math.ceil(projectSourceLimits.codeBytes/3)) + '*/\n' + source);
  assert.ok(Buffer.byteLength(oversized.files[entry]) > projectSourceLimits.codeBytes);
  assert.throws(() => readProjectSource(oversized), /200 KB/);
  await assert.rejects(createProjectArchive(oversized), /200 KB/);
  const result = await executeSandbox({ project: oversized });
  assert.equal(result.status, 'limited');
  assert.equal(result.value, undefined);
  assert.match(result.error!, /200 KB/);
});

import { sourceBoundaryCases } from './project-source-cases';
import { ProjectDraftStore, projectDraftKey } from '../src/lib/project-course/drafts';

test('project loading, execution and export agree at identity, file and legal size boundaries', async () => {
  for (const item of sourceBoundaryCases) {
    const result = await executeSandbox({ project: item.project, budget: { timeMs: 5000 } });
    assert.equal(result.status, item.status, item.name);
    if (item.status === 'completed') {
      assert.deepEqual(readProjectSource(item.project), item.project, item.name);
      assert.ok((await createProjectArchive(item.project)).length > 0, item.name);
      assert.equal(result.value, 'ok', item.name);
    } else {
      assert.throws(() => readProjectSource(item.project), /工程/, item.name);
      await assert.rejects(createProjectArchive(item.project), /工程/, item.name);
      assert.equal(result.value, undefined, item.name);
      assert.equal(result.events?.some(event => event.kind === 'final'), false, item.name);
    }
  }
});

test('a rejected UTF-8 draft keeps the saved source and accepts an edit back to the exact limit', async () => {
  const records = new Map<string, string>();
  const storage = { getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => { records.set(key, value); } };
  const store = new ProjectDraftStore(() => storage);
  await store.load({ lessonId: 'source-boundary', stage: 'S1', kind: 'starter', project: project() });
  const before = storage.getItem(projectDraftKey);
  store.edit(entry, sourceBoundaryCases.find(item => item.name === 'UTF-8 over limit')!.project.files[entry]);
  assert.equal(await store.flush(), false);
  assert.equal(storage.getItem(projectDraftKey), before);
  const exact = sourceBoundaryCases.find(item => item.name === 'UTF-8 exact limit')!.project.files[entry];
  assert.equal(Buffer.byteLength(exact), projectSourceLimits.codeBytes);
  store.edit(entry, exact); assert.equal(await store.flush(), true);
  const reopened = new ProjectDraftStore(() => storage);
  await reopened.load({ lessonId: 'source-boundary', stage: 'S1', kind: 'starter', project: project() });
  assert.equal(reopened.getSnapshot().record!.current.project.files[entry], exact);
});

import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

test('the exported server validates the same files before starting a run', { timeout: 30000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'project-source-boundary-'));
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(project()));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  // Reuse installed fixed dependencies; clean-install coverage lives in accept:export.
  await symlink(resolve('node_modules'), join(directory, 'node_modules'), 'dir');
  const server = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  server.stderr.on('data', chunk => { stderr += String(chunk); });
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      const timer = setTimeout(() => reject(new Error('server startup timeout: ' + stderr)), 10000);
      server.stdout.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) { clearTimeout(timer); resolveUrl(match[0]); } });
      server.once('exit', code => { clearTimeout(timer); reject(new Error(`server exited ${code}: ${stderr}`)); });
    });
    let sequence = 0;
    const run = async () => {
      const response = await fetch(`${url}/api/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: `source-${++sequence}`, input: '' }) });
      assert.equal(response.status, 200); return response.json();
    };
    for (const item of sourceBoundaryCases) {
      await rm(join(directory, 'project'), { recursive: true, force: true });
      await mkdir(join(directory, 'project'));
      if (item.status === 'completed') {
        await writeFile(join(directory, 'project.tar'), await createProjectArchive(item.project));
        execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
        for (const [path, code] of Object.entries(item.project.files)) assert.equal(await readFile(join(directory, 'project', path), 'utf8'), code, item.name);
      } else {
        await writeFile(join(directory, 'project.json'), JSON.stringify({ ...item.project, files: Object.keys(item.project.files) }));
        for (const [path, code] of Object.entries(item.project.files)) {
          if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.ts$/.test(path)) continue;
          await mkdir(dirname(join(directory, 'project', path)), { recursive: true });
          await writeFile(join(directory, 'project', path), code);
        }
      }
      const result = await run();
      assert.equal(result.status, item.status, item.name);
      if (item.status === 'completed') assert.equal(result.value, 'ok', item.name);
      else {
        assert.equal(result.projectSnapshot, undefined, item.name + ': must reject before executor startup');
        assert.equal(result.value, undefined, item.name);
        assert.equal(result.events.length, 0, item.name);
        let error = ''; try { readProjectSource(item.project); } catch (value) { error = (value as Error).message; }
        assert.equal(result.error, error, item.name);
      }
    }
    const nulSource='/*\0*/'+source;
    await writeFile(join(directory,'project.tar'),await createProjectArchive(project(nulSource)));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
    const nul=await run();assert.equal(nul.status,'failed');assert.match(nul.error,/不支持字面 NUL/);assert.deepEqual(nul.source,{file:entry,line:1,column:3});
    assert.equal(await readFile(join(directory,'project',entry),'utf8'),nulSource);
    await rm(join(directory, 'project'), { recursive: true, force: true }); await mkdir(join(directory, 'project/src'), { recursive: true });
    await writeFile(join(directory, 'outside.ts'), 'export function run() { return "outside sentinel"; }');
    await symlink(join(directory, 'outside.ts'), join(directory, 'project', entry));
    await writeFile(join(directory, 'project.json'), JSON.stringify({ ...project(), files: [entry] }));
    const outside = await run();
    assert.equal(outside.status, 'failed'); assert.equal(outside.projectSnapshot, undefined); assert.doesNotMatch(JSON.stringify(outside), /outside sentinel/);
    await rm(join(directory, 'project', entry));
    await writeFile(join(directory, 'project', entry), source);
    await writeFile(join(directory, 'project.json'), JSON.stringify({ ...project(), files: [entry, entry] }));
    const duplicate = await run(); assert.equal(duplicate.status, 'failed'); assert.equal(duplicate.projectSnapshot, undefined);
  } finally {
    if (server.exitCode === null && server.signalCode === null) { server.kill('SIGTERM'); await new Promise(resolveExit => server.once('exit', resolveExit)); }
    await rm(directory, { recursive: true, force: true });
  }
});

test('legacy code keeps its character limit and ordinary runtime failures keep their status', async () => {
  const legacy = '/*' + '中'.repeat(Math.ceil(projectSourceLimits.codeBytes/3)) + '*/ return 42;';
  assert.equal((await executeSandbox({ code: legacy })).value, 42);
  assert.equal((await executeSandbox({ code: ' '.repeat(100001) })).status, 'limited');
  assert.equal((await executeSandbox({ project: project('export function run() { throw new Error("broken"); }') })).status, 'failed');
});


test('case-conflicting provided files cannot replace or overwrite a saved project', async () => {
  for (const item of sourceBoundaryCases.filter(item => item.status === 'failed' && (item.name.includes('case') || item.name === 'directory alias with distinct files'))) {
    const records = new Map<string,string>();
    const storage = { getItem:(key:string)=>records.get(key)??null, setItem:(key:string,value:string)=>{records.set(key,value);} };
    const store = new ProjectDraftStore(()=>storage);
    const initial = {lessonId:'source-case',stage:'S1',kind:'starter' as const,project:project()};
    await store.load(initial);const saved=storage.getItem(projectDraftKey);
    assert.equal(await store.addProvidedFiles(item.project),false,item.name);
    assert.equal(storage.getItem(projectDraftKey),saved,item.name);
    assert.equal(await store.useReference({...initial,project:item.project}),false,item.name);
    assert.equal(storage.getItem(projectDraftKey),saved,item.name);
    const reopened=new ProjectDraftStore(()=>storage);await reopened.load(initial);
    assert.deepEqual(reopened.getSnapshot().record!.current.project,project(),item.name);
  }
});

test('legal mixed-case names survive a real archive extraction with distinct imported values', async () => {
  const original:ProjectSource={id:'business-assistant',version:'case-safe-v1',entry,files:{
    [entry]:"import {value as upper} from './I-upper'; import {value as lower} from './i-lower'; import {value as part} from './Parts/value'; export function run(){return {upper,lower,part};}",
    'src/I-upper.ts':"export const value='upper';",'src/i-lower.ts':"export const value='lower';",'src/Parts/value.ts':"export const value='part';",
  }};
  const expected={upper:'upper',lower:'lower',part:'part'};
  assert.deepEqual((await executeSandbox({project:original})).value,expected);
  const directory=await mkdtemp(join(tmpdir(),'project-source-case-safe-'));
  try {
    await writeFile(join(directory,'project.tar'),await createProjectArchive(original));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
    const manifest=JSON.parse(await readFile(join(directory,'project.json'),'utf8'));
    const files=Object.fromEntries(await Promise.all(manifest.files.map(async(path:string)=>[path,await readFile(join(directory,'project',path),'utf8')])));
    assert.deepEqual(files,original.files,'every physical source keeps its exact bytes and manifest spelling');
    const result=await executeSandbox({project:readProjectSource({...manifest,files})});assert.equal(result.status,'completed',result.error);assert.deepEqual(result.value,expected);
  } finally {await rm(directory,{recursive:true,force:true});}
});


test('the cumulative allowance runs and exports 96 files with 200000 UTF-8 source bytes',async()=>{
 const files:Record<string,string>={[entry]:source,...Object.fromEntries(Array.from({length:95},(_,index)=>['src/part'+index+'.ts','export {};']))};
 const used=Object.values(files).reduce((total,value)=>total+Buffer.byteLength(value),0);
 files[entry]='/*'+'\u0001'.repeat(200000-used-4)+'*/'+source;
 const current={...project(),files};
 assert.equal(Object.values(files).reduce((total,value)=>total+Buffer.byteLength(value),0),200000);
 const result=await executeSandbox({project:current,budget:{timeMs:5000}});
 assert.equal(result.status,'completed',result.error);assert.equal(result.value,'ok');
 assert.deepEqual(readProjectSource(current),current);
 assert.ok((await createProjectArchive(current)).length>200000);
});

test('literal NUL has an exact compile diagnostic while the original draft stays saveable and exportable',async()=>{
 const original='// first\n/*中😀\0*/ export function run(){return "ok";}',current=project(original);
 const result=await executeSandbox({project:current});
 assert.equal(result.status,'failed');assert.match(result.error!,/不支持字面 NUL.*转义/);
 assert.deepEqual(result.source,{file:entry,line:2,column:6});assert.deepEqual(readProjectSource(current),current);
 assert.ok((await createProjectArchive(current)).includes(Buffer.from(original)));
 const records=new Map<string,string>(),storage={getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);}};
 const store=new ProjectDraftStore(()=>storage);await store.load({lessonId:'nul-source',stage:'S1',kind:'starter',project:current});
 assert.equal(store.getSnapshot().status,'saved');assert.equal(await store.flush(),true);
 const raw=records.get(projectDraftKey)!;const reopened=new ProjectDraftStore(()=>storage);await reopened.load({lessonId:'nul-source',stage:'S1',kind:'starter',project:project()});
 assert.equal(reopened.getSnapshot().status,'saved');assert.equal(reopened.getSnapshot().record!.current.project.files[entry],original);assert.equal(records.get(projectDraftKey),raw);
 const escaped=await executeSandbox({project:project('export function run(){return "\\0suffix";}')});assert.equal(escaped.status,'completed',escaped.error);assert.equal(escaped.value,'\0suffix');
});
