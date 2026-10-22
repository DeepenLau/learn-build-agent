import OpenAI from 'openai';
import type { ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses';
import type { ExecutionBudget, ModelUsage } from '../execution/types';
import { ModelError, modelErrorCode, modelErrorTiming, modelErrors, providers, configValid, type ModelConfig } from './config';
import { record, validateRequest, validateItem } from './validation';

function safeError(error: unknown) {
  let code=modelErrorCode(error);
  if(error instanceof OpenAI.APIUserAbortError) code='stopped';
  else if(error instanceof OpenAI.APIConnectionTimeoutError) code='timeout';
  else if(error instanceof OpenAI.APIConnectionError) code='network';
  else if(error instanceof OpenAI.APIError) code=error.status===401?'authentication':error.status===402?'balance':error.status===403?'permission':error.status===404?'model':error.status===429?'rate_limit':error.status===408?'timeout':error.status && error.status<500?'invalid_request':'upstream';
  let timing = modelErrorTiming(error);
  if (code === 'rate_limit' && error instanceof OpenAI.APIError) {
    const millis = error.headers?.get('retry-after-ms'), after = error.headers?.get('retry-after');
    const value = millis !== null && millis !== undefined && /^\d+(?:\.\d+)?$/.test(millis) ? Number(millis)
      : after ? /^\d+(?:\.\d+)?$/.test(after) ? Number(after) * 1000 : Date.parse(after) - Date.now() : undefined;
    timing = modelErrorTiming(new ModelError(code, { retryAfterMs: value }));
  }
  return {code,message:modelErrors[code],...timing};
}
const statuses: Partial<Record<keyof typeof modelErrors,number>>={configuration:400,invalid_request:400,unsupported:400,budget:400,authentication:401,permission:403,balance:402,model:404,rate_limit:429,timeout:504,stopped:499};
export function modelErrorResponse(error: unknown, signal?: AbortSignal): Response {
  const safe = safeError(signal?.aborted ? new ModelError(signal.reason?.name === 'TimeoutError' ? 'timeout' : 'stopped') : error);
  return Response.json({ error: safe }, { status: statuses[safe.code] ?? 502, headers: { 'cache-control': 'no-store' } });
}
export async function handleProviderRequest(raw: unknown, config: ModelConfig, budget: Pick<ExecutionBudget, 'timeMs' | 'maxOutputTokens'>, requestSignal: AbortSignal, transport: typeof fetch = fetch): Promise<Response> {
  let activeSignal=requestSignal;
  try {
    if(!configValid(config))throw new ModelError('configuration');
    const body=validateRequest(raw,config,Math.min(budget.maxOutputTokens??4000,16000));
    const client=new OpenAI({apiKey:config.apiKey,baseURL:providers[config.provider].baseURL,maxRetries:0,logLevel:'off',organization:null,project:null,adminAPIKey:null,timeout:Math.min(budget.timeMs,15000),fetch:async(url,init)=>{
      if(String(url)!==`${providers[config.provider].baseURL}/responses`)throw new ModelError('unsupported');
      const response=await transport(url,{...init,redirect:'error',headers:{'content-type':'application/json',authorization:`Bearer ${config.apiKey}`}});
      if(response.status>=300&&response.status<400)throw new ModelError('network');
      if(!response.body)return response;
      let bytes=0;
      const bounded=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({transform(chunk,sink){bytes+=chunk.length;if(bytes>128_000)throw new ModelError('budget');sink.enqueue(chunk);}}));
      return new Response(bounded,{status:response.status,headers:response.headers});
    }});
    const controller=new AbortController();
    const signal=AbortSignal.any([requestSignal,controller.signal,AbortSignal.timeout(Math.min(budget.timeMs,15000))]);
    activeSignal=signal;
    const params={...body,model:config.model,...(config.provider==='openai'?{store:false}:{})} as ResponseCreateParamsNonStreaming;
    if(!body.stream) {
      const result=await client.responses.create(params,{signal});
      return Response.json(normalize(result,config.provider,config.apiKey,body.max_output_tokens!),{headers:{'cache-control':'no-store'}});
    }
    const events=await client.responses.create({...params,stream:true},{signal});
    const encoder=new TextEncoder();
    const stream=new ReadableStream({
      async start(sink) {
        let terminal=false, characters=0, pending='';
        const send=(event:unknown)=>sink.enqueue(encoder.encode(JSON.stringify(event)+'\n'));
        // Hold only a suffix that could become the credential across two chunks.
        const delta=(chunk:string,flush=false)=>{
          pending+=chunk; pending=pending.replaceAll(config.apiKey,'[密钥已移除]');
          let keep=0;
          if(!flush)for(let n=1;n<config.apiKey.length && n<=pending.length;n++)if(config.apiKey.startsWith(pending.slice(-n)))keep=n;
          const text=pending.slice(0,pending.length-keep);pending=pending.slice(pending.length-keep);
          if(text)send({type:'delta',text});
        };
        try {
          for await(const event of events) {
            if(signal.aborted)throw new ModelError(signal.reason?.name==='TimeoutError'?'timeout':'stopped');
            if(event.type==='response.output_text.delta') {
              characters+=event.delta.length;if(characters>32_000)throw new ModelError('budget');delta(event.delta);
            }else if(event.type==='response.completed') {
              const result=normalize(event.response,config.provider,config.apiKey,body.max_output_tokens!);
              delta('',true);send({type:'result',response:result});terminal=true;break;
            }else if(event.type==='response.incomplete')throw new ModelError('incomplete');
            else if(event.type==='response.failed'||event.type==='error')throw new ModelError('upstream');
          }
          if(!terminal)throw new ModelError('stream_interrupted');
        }catch(error){try{send({type:'error',error:safeError(signal.aborted?new ModelError(signal.reason?.name==='TimeoutError'?'timeout':'stopped'):error)});}catch{}}
        finally{controller.abort();try{sink.close();}catch{}}
      },
      cancel(){controller.abort();},
    });
    return new Response(stream,{headers:{'content-type':'application/x-ndjson','cache-control':'no-store','x-content-type-options':'nosniff'}});
  }catch(error){return modelErrorResponse(error, activeSignal);}
}

function normalize(value: unknown, provider: 'openai'|'deepseek', apiKey: string, maxTokens: number) {
  let response: Record<string, unknown>;
  try { response=record(value); } catch { throw new ModelError('response_format'); }
  if(response.status==='incomplete')throw new ModelError('incomplete');
  if(response.status==='failed')throw new ModelError('upstream');
  if(response.status!=='completed'||!Array.isArray(response.output)||response.output.length>64)throw new ModelError('response_format');
  if(JSON.stringify(response.output).length>32_000)throw new ModelError('budget');
  const output=response.output.map(item=>{
    try {
      const candidate={...record(item)};
      // DeepSeek emits encrypted metadata but only accepts plaintext reasoning on continuation.
      if(provider==='deepseek' && candidate.type==='reasoning' && typeof candidate.encrypted_content==='string' && Array.isArray(candidate.content) && candidate.content.length>0) delete candidate.encrypted_content;
      // Drop output phase labels before validating the course's restricted continuation input.
      if(provider==='deepseek' && candidate.type==='message' && (candidate.phase==='commentary' || candidate.phase==='final_answer')) delete candidate.phase;
      return validateItem(candidate,provider);
    }catch{throw new ModelError('response_format');}
  });
  const output_text=output.filter(item=>item.type==='message').flatMap(item=>typeof item.content==='string'?[item.content]:(item.content as {type:string;text?:string}[]).filter(block=>block.type==='output_text').map(block=>block.text ?? '')).join('');
  const usage=normalizeUsage(response.usage);
  if(usage?.output_tokens !== undefined && usage.output_tokens>maxTokens)throw new ModelError('budget');
  const result={output_text,output,...(usage===undefined?{}:{usage})};
  return redact(result,apiKey);
}

function normalizeUsage(value: unknown): ModelUsage | undefined {
  if (value === undefined) return;
  try {
    const raw = record(value);
    const count = (value: unknown) => {
      if (value === undefined) return;
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Error('invalid usage');
      return value;
    };
    const usage: ModelUsage = { input_tokens: count(raw.input_tokens), output_tokens: count(raw.output_tokens), total_tokens: count(raw.total_tokens) };
    if (raw.input_tokens_details !== undefined) {
      const details = record(raw.input_tokens_details);
      usage.input_tokens_details = { cached_tokens: count(details.cached_tokens), cache_write_tokens: count(details.cache_write_tokens) };
    }
    if (raw.output_tokens_details !== undefined) usage.output_tokens_details = { reasoning_tokens: count(record(raw.output_tokens_details).reasoning_tokens) };
    return usage;
  } catch { throw new ModelError('response_format'); }
}

function redact(value: unknown, apiKey: string): unknown {
  if(typeof value==='string')return value.replaceAll(apiKey,'[密钥已移除]');
  if(Array.isArray(value))return value.map(item=>redact(item,apiKey));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,redact(item,apiKey)]));
  return value;
}
