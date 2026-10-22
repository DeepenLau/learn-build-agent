import assert from 'node:assert/strict';
import test from 'node:test';
import { handleModelRequest } from '../src/lib/models/server';

const envelope = (provider = 'openai') => ({lessonId:'0.10', provider, model:provider === 'openai'?'gpt-6-luna':'deepseek-flash', apiKey:'test-credential-sentinel', request:{input:'销售合计是多少？',max_output_tokens:100}});
const incoming = (body: unknown) => new Request('http://localhost/api/model', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
for (const provider of ['openai','deepseek']) test(`${provider}: real SDK uses only fixed Responses endpoint and never retries authentication failure`, async () => {
  let calls=0;
  const result=await handleModelRequest(incoming(envelope(provider)), async (url, init) => {
    calls++;
    assert.equal(String(url),provider==='openai'?'https://api.openai.com/v1/responses':'https://api.deepseek.com/responses');
    assert.equal(init?.redirect,'error');
    const body=JSON.parse(String(init?.body));
    assert.equal(body.model,envelope(provider).model);
    assert.equal(body.max_output_tokens,100);
    assert.equal(body.store,provider==='openai'?false:undefined);
    return Response.json({error:{message:'test-credential-sentinel',type:'auth_error'}},{status:401});
  });
  assert.equal(calls,1);
  assert.equal(result.status,401);
  assert.deepEqual(await result.json(),{error:{code:'authentication',message:'密钥无效或已失效，请重新配置。'}});
});

const output = [{type:'function_call',id:'fc_1',call_id:'call_sales',name:'query_sales',arguments:'{"region":"华东"}'}];
for (const provider of ['openai','deepseek']) test(`${provider}: ordinary response keeps function call IDs and full reasoning context without leaking credentials or upstream metadata`, async () => {
  const body=envelope(provider);
  const response=await handleModelRequest(incoming(body),async()=>Response.json({id:'resp_private',status:'completed',apiKey:body.apiKey,output:[{type:'reasoning',id:'rs_1',summary:[],content:[{type:'reasoning_text',text:'计算销售'}]},...output],usage:{output_tokens:12},debug:body.apiKey}));
  assert.equal(response.status,200);
  const value=await response.json();
  assert.deepEqual(value.output,[{type:'reasoning',id:'rs_1',summary:[],content:[{type:'reasoning_text',text:'计算销售'}]},...output]);
  assert.equal(value.output_text,'');
  assert.equal(value.usage.output_tokens,12);
  assert.doesNotMatch(JSON.stringify(value),/test-credential-sentinel|resp_private/);
  const next={...body,request:{input:[{role:'user',content:'销售'},...value.output,{type:'function_call_output',call_id:'call_sales',output:'1800'}],max_output_tokens:80}};
  const followup=await handleModelRequest(incoming(next),async (_url,init)=>{
    assert.equal(JSON.parse(String(init?.body)).input.at(-1).call_id,'call_sales');
    return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'1800元',annotations:[]}]}],usage:{output_tokens:5}});
  });
  assert.equal((await followup.json()).output_text,'1800元');
});

const sse = (events: unknown[]) => new Response(events.map(e=>`data: ${JSON.stringify(e)}\n\n`).join(''),{headers:{'content-type':'text/event-stream'}});
for (const stream of [false, true]) test(`deepseek: live reasoning metadata permits tool execution and plaintext continuation (stream=${stream})`, async () => {
  // Matches the observed field structure; all content and IDs are synthetic.
  const reasoning = { type:'reasoning', id:'rs_deepseek', status:'completed', content:[{type:'reasoning_text',text:'先查询两个指定月份。'}], summary:[], encrypted_content:'synthetic-provider-reasoning-metadata' };
  const upstream = { status:'completed', output:[reasoning, ...output], usage:{output_tokens:12} };
  const response = await handleModelRequest(incoming({...envelope('deepseek'), request:{input:'比较华东 9 月与 10 月的销售额',max_output_tokens:100,stream}}), async () => stream ? sse([{type:'response.completed',response:upstream}]) : Response.json(upstream));
  const payload = stream ? JSON.parse((await response.text()).trim()) : await response.json();
  assert.equal(response.status,200,JSON.stringify(payload));
  if(stream) assert.equal(payload.type,'result',JSON.stringify(payload));
  const value = stream ? payload.response : payload;
  const expectedReasoning = {type:'reasoning',id:'rs_deepseek',summary:[],content:reasoning.content};
  assert.deepEqual(value.output,[expectedReasoning,...output]);
  const followup = await handleModelRequest(incoming({...envelope('deepseek'),request:{input:[{role:'user',content:'比较销售额'},...value.output,{type:'function_call_output',call_id:'call_sales',output:'1800'}],max_output_tokens:100}}),async(_url,init)=>{
    const input = JSON.parse(String(init?.body)).input;
    assert.deepEqual(input[1],expectedReasoning);
    assert.equal(input.at(-1).call_id,'call_sales');
    return Response.json({status:'completed',output:[{type:'message',id:'msg_deepseek',status:'completed',phase:'final_answer',role:'assistant',content:[{type:'output_text',text:'已核对销售额。',annotations:[],logprobs:[]}]}],usage:{output_tokens:5}});
  });
  assert.equal(followup.status,200);
  assert.equal((await followup.json()).output_text,'已核对销售额。');
});
for(const phase of ['commentary','final_answer']) test(`DeepSeek output message phase ${phase} permits stateless continuation`,async()=>{
  const message = {type:'message',id:'msg_deepseek',status:'completed',phase,role:'assistant',content:[{type:'output_text',text:'已核对销售额。',annotations:[],logprobs:[]}]};
  for(const stream of [false,true]) {
    const upstream = {status:'completed',output:[message],usage:{output_tokens:5}};
    const response = await handleModelRequest(incoming({...envelope('deepseek'),request:{input:'核对销售额',max_output_tokens:100,stream}}),async()=>stream?sse([{type:'response.completed',response:upstream}]):Response.json(upstream));
    const payload = stream?JSON.parse((await response.text()).trim()):await response.json();
    assert.equal(response.status,200,JSON.stringify(payload));
    if(stream)assert.equal(payload.type,'result',JSON.stringify(payload));
    const value = stream?payload.response:payload;
    assert.equal(value.output_text,'已核对销售额。');
    assert.equal(value.output[0].phase,undefined);
    const next = await handleModelRequest(incoming({...envelope('deepseek'),request:{input:[...value.output,{role:'user',content:'继续'}],max_output_tokens:100}}),async(_url,init)=>{
      assert.deepEqual(JSON.parse(String(init?.body)).input[0],value.output[0]);
      return Response.json(upstream);
    });
    assert.equal(next.status,200);
  }
});
test('DeepSeek response compatibility still rejects encrypted-only or malformed reasoning and unknown fields', async () => {
  const reasoning = {type:'reasoning',summary:[],encrypted_content:'synthetic-metadata'};
  for(const item of [reasoning, {...reasoning,content:[]}, {...reasoning,content:[{type:'unknown',text:'x'}]}, {...reasoning,content:[{type:'reasoning_text',text:'x'}],unexpected:true}]) {
    const response = await handleModelRequest(incoming(envelope('deepseek')),async()=>Response.json({status:'completed',output:[item],usage:{output_tokens:1}}));
    assert.equal(response.status,502);
    assert.equal((await response.json()).error.code,'response_format');
  }
});
test('DeepSeek output adaptation does not accept unknown phases or expand allowed request metadata',async()=>{
  const message = {type:'message',role:'assistant',phase:'unknown',content:'x'};
  const response = await handleModelRequest(incoming(envelope('deepseek')),async()=>Response.json({status:'completed',output:[message],usage:{output_tokens:1}}));
  assert.equal(response.status,502);
  assert.equal((await response.json()).error.code,'response_format');
  for(const item of [{...message,phase:'final_answer'}, {type:'reasoning',content:[{type:'reasoning_text',text:'x'}],encrypted_content:'opaque'}]) {
    let calls=0;
    const rejected = await handleModelRequest(incoming({...envelope('deepseek'),request:{input:[item],max_output_tokens:100}}),async()=>{calls++;throw new Error('unreachable');});
    assert.equal(rejected.status,400);
    assert.equal(calls,0);
  }
});
for (const provider of ['openai','deepseek']) test(`${provider}: streaming forwards deltas and requires a successful terminal event`, async () => {
  for(const terminal of ['completed','incomplete','failed','EOF']) {
    const events: unknown[]=[{type:'response.output_text.delta',delta:'部分输出'}];
    if(terminal!=='EOF')events.push({type:`response.${terminal}`,response:{status:terminal,output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'部分输出',annotations:[]}]}],usage:{output_tokens:5}}});
    const response=await handleModelRequest(incoming({...envelope(provider),request:{input:'x',stream:true,max_output_tokens:100}}),async()=>sse(events));
    const rows=(await response.text()).trim().split('\n').map(line=>JSON.parse(line));
    assert.deepEqual(rows[0],{type:'delta',text:'部分输出'});
    assert.equal(rows.at(-1).type,terminal==='completed'?'result':'error');
    if(terminal!=='completed')assert.equal(rows.at(-1).error.code,terminal==='incomplete'?'incomplete':terminal==='EOF'?'stream_interrupted':'upstream');
  }
});

for (const provider of ['openai','deepseek']) test(`${provider}: rejects unsupported input, oversize and budget before networking; HTTP errors stay distinct with one attempt`, async () => {
  const base=envelope(provider);
  for(const request of [{input:'x',baseURL:'https://invalid.example'}, {input:'x',previous_response_id:'resp_1'}, {input:[{role:'user',content:[{type:'input_image',image_url:'https://invalid.example'}]}]}, {input:'x',tools:[{type:'web_search'}]}, {input:'x',max_output_tokens:2001}, {input:'x'.repeat(50_000)}]) {
    let calls=0;const response=await handleModelRequest(incoming({...base,request}),async()=>{calls++;throw new Error('must not connect');});
    assert.equal(response.status,400);assert.equal(calls,0);
  }
  for(const [status,code] of [[402,'balance'],[403,'permission'],[404,'model'],[429,'rate_limit'],[503,'upstream']] as const) {
    let calls=0;const response=await handleModelRequest(incoming(base),async()=>{calls++;return Response.json({error:{message:base.apiKey}},{status});});
    assert.equal((await response.json()).error.code,code);assert.equal(calls,1);
  }
});

for (const provider of ['openai','deepseek']) test(`${provider}: cancelled SDK stream stops upstream reading and preserves the received fragment`,async()=>{
  const abort=new AbortController();let aborted=false;
  const req=new Request('http://localhost/api/model',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...envelope(provider),request:{input:'x',stream:true,max_output_tokens:100}}),signal:abort.signal});
  const response=await handleModelRequest(req,async(_url,init)=>new Response(new ReadableStream({start(controller){
    controller.enqueue(new TextEncoder().encode('data: {"type":"response.output_text.delta","delta":"已收到"}\n\n'));
    init?.signal?.addEventListener('abort',()=>{aborted=true;controller.error(new DOMException('aborted','AbortError'));},{once:true});
  }}),{headers:{'content-type':'text/event-stream'}}));
  const reader=response.body!.getReader();
  assert.match(new TextDecoder().decode((await reader.read()).value),/已收到/);
  abort.abort();
  assert.match(new TextDecoder().decode((await reader.read()).value),/stopped/);
  assert.equal(aborted,true);assert.equal((await reader.read()).done,true);
});
for (const provider of ['openai','deepseek']) test(`${provider}: rejects redirects and keeps credential split across SSE chunks out of response`,async()=>{
  const redirect=await handleModelRequest(incoming(envelope(provider)),async()=>new Response(null,{status:302,headers:{location:'https://invalid.example'}}));
  assert.equal((await redirect.json()).error.code,'network');
  const events=[{type:'response.output_text.delta',delta:'test-credential-'},{type:'response.output_text.delta',delta:'sentinel'},{type:'response.completed',response:{status:'completed',output:[{type:'message',role:'assistant',content:'test-credential-sentinel'}],usage:{output_tokens:10}}}];
  const result=await handleModelRequest(incoming({...envelope(provider),request:{input:'x',stream:true,max_output_tokens:100}}),async()=>sse(events));
  const text=await result.text();assert.doesNotMatch(text,/test-credential-/);assert.match(text,/密钥已移除/);
});

test('OpenAI stateless adapter preserves encrypted reasoning and assistant phase for continuation; DeepSeek rejects encryption',async()=>{
  const reasoning={type:'reasoning',id:'rs_1',summary:[],encrypted_content:'opaque-encrypted-reasoning'};
  const message={type:'message',id:'msg_1',role:'assistant',phase:'commentary',content:[{type:'output_text',text:'我先核对数据。',annotations:[]}]};
  const result=await handleModelRequest(incoming(envelope()),async(_url,init)=>{
    const body=JSON.parse(String(init?.body));assert.equal(body.store,false);assert.equal(body.previous_response_id,undefined);
    return Response.json({status:'completed',output:[reasoning,message,...output],usage:{output_tokens:10}});
  });
  assert.equal(result.status,200);const value=await result.json();assert.deepEqual(value.output,[reasoning,message,...output]);
  const next=await handleModelRequest(incoming({...envelope(),request:{input:[...value.output,{type:'function_call_output',call_id:'call_sales',output:'1800'}],max_output_tokens:100}}),async(_url,init)=>{
    assert.deepEqual(JSON.parse(String(init?.body)).input[0],reasoning);
    assert.equal(JSON.parse(String(init?.body)).input[1].phase,'commentary');
    return Response.json({status:'completed',output:[],usage:{output_tokens:1}});
  });assert.equal(next.status,200);
  let calls=0;const rejected=await handleModelRequest(incoming({...envelope('deepseek'),request:{input:[reasoning]}}),async()=>{calls++;throw new Error('unreachable');});assert.equal(rejected.status,400);assert.equal(calls,0);
});

for(const provider of ['openai','deepseek']) test(`${provider}: bounds upstream bytes while SDK reads rather than after parsing`,async()=>{
  let cancelled=false,pulls=0;
  const result=await handleModelRequest(incoming(envelope(provider)),async()=>new Response(new ReadableStream<Uint8Array>({pull(controller){pulls++;controller.enqueue(new TextEncoder().encode(' '.repeat(65_000)));},cancel(){cancelled=true;}}),{headers:{'content-type':'application/json'}}));
  assert.equal(result.status,400);assert.equal((await result.json()).error.code,'budget');assert.equal(cancelled,true);assert.ok(pulls<=4);
});

for(const provider of ['openai','deepseek'])test(`${provider}: streaming function arguments are exposed only from the final response`,async()=>{
  const events=[{type:'response.function_call_arguments.delta',delta:'{"region":'},{type:'response.function_call_arguments.delta',delta:'"华东"}'},{type:'response.completed',response:{status:'completed',output,usage:{output_tokens:10}}}];
  const response=await handleModelRequest(incoming({...envelope(provider),request:{input:'x',stream:true,max_output_tokens:100}}),async()=>sse(events));
  const rows=(await response.text()).trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(rows.length,1);assert.equal(rows[0].type,'result');assert.deepEqual(rows[0].response.output,output);
});
