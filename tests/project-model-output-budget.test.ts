import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';

test('streamed explanation text cannot exempt structured model output from the shared character budget',async()=>{
 const project={id:'model-output-budget',version:'v1',entry:'main.ts',files:{'main.ts':'export async function run(input,adapters){for(let i=0;i<3;i++)await adapters.model({input:"probe",stream:true});return "done";}'}};
 for(const streamed of [false,true]){
  let calls=0;
  const result=await executeSandbox({project,budget:{timeMs:5000,outputChars:1000,maxOutputTokens:4000}},{simulatedModel:async(_request,{onDelta})=>{
   calls++;if(streamed)onDelta('x');
   return{output_text:'x',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'x'}]},{type:'function_call',call_id:'call-'+calls,name:'probe',arguments:JSON.stringify({text:'y'.repeat(400)})}]};
  }});
  assert.equal(result.status,'limited',JSON.stringify({streamed,calls,error:result.error}));assert.match(result.error!,/输出/);assert.ok(calls<3);assert.equal(result.events?.some(event=>event.kind==='final'),false);
 }
});

test('text absent from the final response cannot discount its structured output',async()=>{
 const project={id:'model-output-extra',version:'v1',entry:'main.ts',files:{'main.ts':'export async function run(input,adapters){await adapters.model({input:"probe",stream:true});return "done";}'}};
 for(const finalText of ['', 'different']){
  const result=await executeSandbox({project,budget:{timeMs:5000,outputChars:800,maxOutputTokens:4000}},{simulatedModel:async(_request,{onDelta})=>{
   onDelta('x'.repeat(300));
   return{output_text:finalText,output:[{type:'function_call',call_id:'large',name:'probe',arguments:JSON.stringify({text:'y'.repeat(400)})}]};
  }});
  assert.equal(result.status,'limited',finalText);assert.match(result.error!,/输出/);assert.equal(result.outputText,'x'.repeat(300));assert.equal(result.events?.some(event=>event.kind==='final'),false);
 }
});

test('normal multibyte chunks use character accounting consistently and stopping keeps received text',async()=>{
 const project={id:'model-output-chunks',version:'v1',entry:'main.ts',files:{'main.ts':'export async function run(input,adapters){for(let i=0;i<2;i++)await adapters.model({input:"probe",stream:true});return "done";}'}};
 for(const budget of [450,1000])for(const streamed of [false,true]){
  const text='你好'.repeat(40);
  const result=await executeSandbox({project,budget:{timeMs:5000,outputChars:budget,maxOutputTokens:4000}},{simulatedModel:async(_request,{onDelta})=>{
   if(streamed)for(let index=0;index<text.length;index+=7)onDelta(text.slice(index,index+7));
   return{output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
  }});
  assert.equal(result.status,budget===450?'limited':'completed',JSON.stringify({budget,streamed,error:result.error}));
 }
 const controller=new AbortController();
 const stopped=await executeSandbox({project,budget:{timeMs:5000,outputChars:1000}},{signal:controller.signal,onEvent:event=>{if(event.kind==='text-delta')controller.abort();},simulatedModel:async(_request,{onDelta})=>{onDelta('开始');return{output_text:'开始',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'开始'}]}]};}});
 assert.equal(stopped.status,'stopped');assert.equal(stopped.outputText,'开始');assert.equal(stopped.events?.some(event=>event.kind==='final'),false);
});
