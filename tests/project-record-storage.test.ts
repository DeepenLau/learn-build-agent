import assert from 'node:assert/strict';
import test from 'node:test';
import {ProjectProgressStore,projectProgressKey} from '../src/lib/project-course/progress';
import {getProjectLesson} from '../src/lib/project-course/lessons';
import {runProjectChecks} from '../src/lib/project-course/guide-checks';

test('a complete check report waits for asynchronous durable storage and reloads with all source and events',async()=>{
 const lesson=getProjectLesson('first-model-request')!;
 const report=await runProjectChecks(lesson,{project:lesson.reference,revision:7});assert.equal(report.status,'passed');
 let raw=JSON.stringify({schema:1,readings:['already-read'],references:[],checks:{}}),release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const storage={async getItem(key:string){assert.equal(key,projectProgressKey);return raw;},async setItem(key:string,value:string){assert.equal(key,projectProgressKey);await gate;raw=value;}};
 const store=new ProjectProgressStore(()=>storage);await store.load();assert.equal(store.getSnapshot().error,null);assert.deepEqual(store.getSnapshot().record.readings,['already-read']);
 const save=store.recordCheck(report);let settled=false;void Promise.resolve(save).then(()=>{settled=true;});await new Promise(resolve=>setImmediate(resolve));assert.equal(settled,false,'completion cannot claim saved before the write finishes');
 release();assert.equal(await save,true);
 const reopened=new ProjectProgressStore(()=>storage);await reopened.load();assert.deepEqual(JSON.parse(JSON.stringify(reopened.getSnapshot().record.checks[lesson.id])),JSON.parse(JSON.stringify(report)));
});

test('slow earlier progress writes cannot overwrite later reading changes or report them saved early',async()=>{
 let raw=JSON.stringify({schema:1,readings:[],references:[],checks:{}});
 const writes:{value:string;finish:()=>void}[]=[];
 const storage={async getItem(){return raw;},async setItem(_key:string,value:string){await new Promise<void>(resolve=>writes.push({value,finish:resolve}));raw=value;}};
 const store=new ProjectProgressStore(()=>storage);await store.load();
 const first=store.markRead('first',true);await new Promise(resolve=>setImmediate(resolve));
 const second=store.markRead('second',true);await new Promise(resolve=>setImmediate(resolve));
 try{
  assert.equal(writes.length,1,'ordered writes keep old snapshots from winning later');
  writes[0].finish();assert.equal(await first,true);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(store.getSnapshot().record.readings,['first','second']);assert.equal(store.getSnapshot().status,'saving');assert.equal(writes.length,2);
  writes[1].finish();assert.equal(await second,true);assert.equal(store.getSnapshot().status,'saved');
  const reopened=new ProjectProgressStore(()=>storage);await reopened.load();assert.deepEqual(reopened.getSnapshot().record.readings,['first','second']);
 }finally{for(const write of writes)write.finish();}
});

test('migration validates first, awaits the atomic copy, and retains readable old data when copying fails',async()=>{
 const raw=JSON.stringify({schema:1,readings:['legacy-reading'],references:[],checks:{}});let migrated=0,release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const storage={async getItem(){return raw;},async setItem(){throw new Error('not a normal write');},async commitMigration(_key:string,clean:string){migrated++;assert.deepEqual(JSON.parse(clean).readings,['legacy-reading']);await gate;throw new Error('migration unavailable');}};
 const store=new ProjectProgressStore(()=>storage);const loading=store.load();await new Promise(resolve=>setImmediate(resolve));
 try{assert.equal(migrated,1);assert.equal(store.getSnapshot().loaded,false);release();await loading;assert.equal(store.getSnapshot().status,'failed');assert.deepEqual(store.getSnapshot().record.readings,['legacy-reading']);assert.equal(store.getSnapshot().originalRaw,raw);assert.equal(await store.markRead('local-edit',true),false);assert.deepEqual(store.getSnapshot().record.readings,['legacy-reading','local-edit']);}finally{release();}
 const corrupt='{ "schema": 99, "keep": "exact original" }';let copies=0;
 const damaged=new ProjectProgressStore(()=>({async getItem(){return corrupt;},async setItem(){copies++;},async commitMigration(){copies++;}}));await damaged.load();assert.equal(copies,0);assert.equal(damaged.getSnapshot().originalRaw,corrupt);
});

import {ProjectDraftStore,projectDraftKey} from '../src/lib/project-course/drafts';
import {firstModelStarter,instructionStarter} from '../src/lib/project-course/stage-one';
const initialDraft={lessonId:'first-model-request',stage:'S1',kind:'starter' as const,project:firstModelStarter};
async function initialDraftRaw(){let raw:string|null=null;const store=new ProjectDraftStore(()=>({getItem:()=>raw,setItem:(_key,value)=>{raw=value;}}));await store.load(initialDraft);return raw!;}

test('an engineering draft loads and saves through an asynchronous backend without losing its source',async()=>{
 let raw=await initialDraftRaw();const storage={async getItem(){return raw;},async setItem(key:string,value:string){assert.equal(key,projectDraftKey);raw=value;}};
 const store=new ProjectDraftStore(()=>storage);await store.load(initialDraft);assert.equal(store.getSnapshot().status,'saved');
 store.edit('src/local-reply.ts','export function localReply(){return "async personal";}');assert.equal(await store.flush(),true);
 const reopened=new ProjectDraftStore(()=>storage);await reopened.load(initialDraft);assert.equal(reopened.getSnapshot().record!.current.project.files['src/local-reply.ts'],'export function localReply(){return "async personal";}');
});

test('a slow draft save drains later edits without publishing the older source as saved',async()=>{
 let raw=await initialDraftRaw();const writes:{finish:()=>void;value:string}[]=[];
 const storage={async getItem(){return raw;},async setItem(_key:string,value:string){await new Promise<void>(resolve=>writes.push({finish:resolve,value}));raw=value;}};
 const store=new ProjectDraftStore(()=>storage);await store.load(initialDraft);store.edit('src/local-reply.ts','export const value="first";');const saving=store.flush();await new Promise(resolve=>setImmediate(resolve));
 store.edit('src/local-reply.ts','export const value="latest";');writes[0].finish();await new Promise(resolve=>setImmediate(resolve));
 try{assert.equal(store.getSnapshot().record!.current.project.files['src/local-reply.ts'],'export const value="latest";');assert.equal(store.getSnapshot().status,'saving');assert.equal(writes.length,2);writes[1].finish();assert.equal(await saving,true);assert.equal(store.getSnapshot().status,'saved');const reopened=new ProjectDraftStore(()=>storage);await reopened.load(initialDraft);assert.equal(reopened.getSnapshot().record!.current.project.files['src/local-reply.ts'],'export const value="latest";');}finally{for(const write of writes)write.finish();}
});

test('editing during a pending reference switch keeps and durably restores the latest personal source',async()=>{
 let raw=await initialDraftRaw();const writes:{finish:()=>void}[]=[];const storage={async getItem(){return raw;},async setItem(_key:string,value:string){await new Promise<void>(resolve=>writes.push({finish:resolve}));raw=value;}};
 const store=new ProjectDraftStore(()=>storage);await store.load(initialDraft);
 const switching=store.useReference({lessonId:'model-instructions',stage:'S1',kind:'starter',project:instructionStarter});await new Promise(resolve=>setImmediate(resolve));
 store.edit('src/local-reply.ts','export const personal="keep during switch";');writes[0].finish();await new Promise(resolve=>setImmediate(resolve));
 try{assert.equal(store.getSnapshot().record!.current.project.version,firstModelStarter.version);assert.match(store.getSnapshot().record!.current.project.files['src/local-reply.ts'],/keep during switch/);assert.equal(writes.length,2);writes[1].finish();assert.equal(await switching,false);assert.equal(store.getSnapshot().status,'saved');const reopened=new ProjectDraftStore(()=>storage);await reopened.load(initialDraft);assert.match(reopened.getSnapshot().record!.current.project.files['src/local-reply.ts'],/keep during switch/);assert.equal(reopened.getSnapshot().record!.current.project.version,firstModelStarter.version);}finally{for(const write of writes)write.finish();}
});

test('editing input during a pending reference switch preserves the matching personal code and newest input', async () => {
  let raw = await initialDraftRaw();
  const writes: { finish: () => void }[] = [];
  const storage = { async getItem() { return raw; }, async setItem(_key: string, value: string) { await new Promise<void>(resolve => writes.push({ finish: resolve })); raw = value; } };
  const store = new ProjectDraftStore(() => storage); await store.load(initialDraft);
  const switching = store.useReference({ lessonId: 'model-instructions', stage: 'S1', kind: 'starter', project: instructionStarter });
  await new Promise(resolve => setImmediate(resolve));
  store.editInput('切换期间补充的问题');
  writes[0].finish(); await new Promise(resolve => setImmediate(resolve));
  try {
    writes[1].finish(); assert.equal(await switching, false);
    const reopened = new ProjectDraftStore(() => storage); await reopened.load(initialDraft);
    assert.deepEqual(reopened.getSnapshot().record!.current.project, firstModelStarter);
    assert.equal(reopened.getSnapshot().record!.current.input, '切换期间补充的问题');
  } finally { for (const write of writes) write.finish(); }
});

test('a delayed failed draft write retains the newest edit and retry saves that edit',async()=>{
 let raw=await initialDraftRaw(),fail=true,rejectWrite!:(error:Error)=>void;
 const storage={async getItem(){return raw;},async setItem(_key:string,value:string){if(fail)await new Promise<void>((_resolve,reject)=>{rejectWrite=reject;});raw=value;}};
 const store=new ProjectDraftStore(()=>storage);await store.load(initialDraft);const previous=raw;
 store.edit('src/local-reply.ts','export const value="pending";');const saving=store.flush();await new Promise(resolve=>setImmediate(resolve));store.edit('src/local-reply.ts','export const value="keep after failure";');rejectWrite(new Error('disk unavailable'));
 assert.equal(await saving,false);assert.equal(raw,previous);assert.equal(store.getSnapshot().status,'failed');assert.match(store.getSnapshot().record!.current.project.files['src/local-reply.ts'],/keep after failure/);
 fail=false;assert.equal(await store.flush(),true);const reopened=new ProjectDraftStore(()=>storage);await reopened.load(initialDraft);assert.match(reopened.getSnapshot().record!.current.project.files['src/local-reply.ts'],/keep after failure/);
});

test('queued reference choices preserve each preceding whole project and finish with the last choice',async()=>{
 let raw=await initialDraftRaw();const writes:{finish:()=>void}[]=[];const storage={async getItem(){return raw;},async setItem(_key:string,value:string){await new Promise<void>(resolve=>writes.push({finish:resolve}));raw=value;}};
 const store=new ProjectDraftStore(()=>storage);await store.load(initialDraft);
 const firstChoice={...initialDraft,project:{...firstModelStarter,version:'first-choice'}},lastChoice={...initialDraft,project:instructionStarter};
 const first=store.useReference(firstChoice),last=store.useReference(lastChoice);await new Promise(resolve=>setImmediate(resolve));
 writes[0].finish();assert.equal(await first,true);await new Promise(resolve=>setImmediate(resolve));assert.equal(store.getSnapshot().status,'saving');writes[1].finish();assert.equal(await last,true);
 assert.equal(store.getSnapshot().record!.current.project.version,instructionStarter.version);assert.deepEqual(store.getSnapshot().record!.checkpoints.map(point=>point.draft.project.version),[firstModelStarter.version,'first-choice']);assert.equal(store.getSnapshot().status,'saved');
});
