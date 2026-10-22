import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createProjectArchive } from '../src/lib/project-course/export';
import { minimalProject } from '../src/lib/project-course/minimal';

test('the exported package preserves selected source files and excludes unrelated private state', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'project-export-'));
  try {
    const project = { ...minimalProject, files: { ...minimalProject.files, 'src/greeting.ts': `export function greet(name: string) { return '欢迎，' + name; }` }, apiKey: 'secret-export-probe', task: { private: 'private-task-probe' } };
    const archive = await createProjectArchive(project);
    await writeFile(join(directory, 'project.tar'), archive);
    execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
    assert.equal(await readFile(join(directory, 'project/src/greeting.ts'), 'utf8'), project.files['src/greeting.ts']);
    const manifest = JSON.parse(await readFile(join(directory, 'project.json'), 'utf8'));
    assert.deepEqual(manifest, { id: project.id, version: project.version, entry: project.entry, files: Object.keys(project.files) });
    assert.ok(!archive.includes(Buffer.from('secret-export-probe')));
    assert.ok(!archive.includes(Buffer.from('private-task-probe')));
    assert.match(await readFile(join(directory, 'package.json'), 'utf8'), /0.32.0/);
    assert.ok((await readFile(join(directory, 'runtime.mjs'))).length > 1000);
  } finally { await rm(directory, { recursive: true, force: true }); }
});


test('export rejects outside paths while allowing a broken draft to be rescued unchanged', async () => {
  await assert.rejects(createProjectArchive({ ...minimalProject, files: { '../secret.ts': 'secret' }, entry: '../secret.ts' }));
  await assert.rejects(createProjectArchive({ ...minimalProject, files: { '.env': 'secret' }, entry: '.env' }));
  const source = 'export function broken( {';
  const archive = await createProjectArchive({ ...minimalProject, files: { 'src/main.ts': source } });
  assert.ok(archive.includes(Buffer.from(source)));
});

test('export keeps an independently editable baseline under base without narrowing valid project paths',async()=>{
 const baseline={...minimalProject,version:'baseline-v1',files:{...minimalProject.files,'src/greeting.ts':"export function greet(name:string){return '旧版'+name;}"}};
 const archive=await createProjectArchive(minimalProject,baseline);
 const directory=await mkdtemp(join(tmpdir(),'project-evaluation-base-'));
 try{await writeFile(join(directory,'package.tar'),archive);execFileSync('tar',['-xf','package.tar'],{cwd:directory});assert.equal(await readFile(join(directory,'base/src/greeting.ts'),'utf8'),baseline.files['src/greeting.ts']);assert.equal(JSON.parse(await readFile(join(directory,'base.json'),'utf8')).version,'baseline-v1');}
 finally{await rm(directory,{recursive:true,force:true});}
});
