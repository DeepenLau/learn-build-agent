import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { resolve,join } from 'node:path';
import { mkdtemp,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { pathToFileURL } from 'node:url';
import { reportIdentity } from '../src/lib/project-course/report-store';
import type { ProjectSource } from '../src/lib/execution/types';
test('report identity is independent of file insertion order and browser/Node locale',async()=>{
 const project:ProjectSource={id:'identity-example',version:'v1',entry:'src/main.ts',files:{'src/main.ts':'export function run(){return 1;}','src/I-upper.ts':'export const upper=1;','src/i-lower.ts':'export const lower=2;'}};
 const reversed={...project,files:Object.fromEntries(Object.entries(project.files).reverse())};
 assert.deepEqual(await reportIdentity(project),await reportIdentity(reversed));
 const directory=await mkdtemp(join(tmpdir(),'report-identity-'));
 try {
  const archive=join(directory,'project.tar');await writeFile(archive,await createProjectArchive(project));
  const built=join(directory,'reports.mjs');await writeFile(built,execFileSync('tar',['-xOf',archive,'reports.mjs']));
  for(const modulePath of [resolve('src/lib/project-course/report-store.ts'),built]) {
   const moduleUrl=pathToFileURL(modulePath).href;
   const source=`import {reportIdentity} from ${JSON.stringify(moduleUrl)};console.log(JSON.stringify({locale:Intl.DateTimeFormat().resolvedOptions().locale,localeOrder:Object.keys(${JSON.stringify(project.files)}).sort((a,b)=>a.localeCompare(b)),identity:await reportIdentity(${JSON.stringify(project)})}));`;
   const values=['en_US.UTF-8','tr_TR.UTF-8'].map(locale=>JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',source],{cwd:process.cwd(),env:{...process.env,LANG:locale,LC_ALL:locale},encoding:'utf8'})));
   assert.notEqual(values[0].locale,values[1].locale,'fresh processes really use different locales');
   assert.notDeepEqual(values[0].localeOrder,values[1].localeOrder,'legal filenames still exercise different locale sorting');
   assert.deepEqual(values[0].identity,values[1].identity);
   assert.deepEqual(values[0].identity,await reportIdentity(reversed));
  }
 } finally {await rm(directory,{recursive:true,force:true});}
});
