import type { ExecutionBudget, ModelHandler, ModelResponse } from '../execution/types';
import { ModelError, configValid, isModelErrorCode, type ModelConfig, type ModelTarget } from './config';
import { validateRequest } from './validation';

export function createModelHandler(config: ModelConfig, target: string | ModelTarget, budget: Partial<ExecutionBudget>, transport: typeof fetch = fetch, onVerified?: (kind: string) => void): ModelHandler {
  const captured={...config}, started=performance.now();
  let requests=0, remaining=Math.min(budget.maxOutputTokens??4000,16000), exhausted=false;
  return async (request,{signal,onDelta})=>{
    if(signal.aborted)throw new ModelError('stopped');
    if(!configValid(captured))throw new ModelError('configuration');
    if(exhausted||requests>=Math.min(budget.maxRequests??8,16)||remaining<=0)throw new ModelError('budget');
    const maximum=Math.min(request.max_output_tokens??1024,remaining);
    const body=validateRequest({...request,max_output_tokens:maximum},captured,remaining);
    // Reserve upfront, including concurrent calls. Failure retains its reservation.
    requests++;remaining-=maximum;
    let tokens=0;
    const failure = (value: { code?: unknown; retryAfterMs?: number }) => new ModelError(isModelErrorCode(value.code) ? value.code : 'upstream', { retryAfterMs: value.retryAfterMs, remainingMs: Math.max(0, (budget.timeMs ?? 5000) - (performance.now() - started)) });
    try {
      const response=await transport('/api/model',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...(typeof target === 'string' ? {lessonId:target} : target),...captured,request:body}),signal,cache:'no-store'});
      let result: ModelResponse | undefined;
      if(response.headers.get('content-type')?.includes('application/x-ndjson')) {
        const reader=response.body?.getReader();if(!reader)throw new ModelError('response_format');
        const decoder=new TextDecoder();let buffer='', bytes=0;
        const consume=(line:string)=>{
          const event=JSON.parse(line);
          if(event.type==='error')throw failure(event.error ?? {});
          if(event.type==='delta' && typeof event.text==='string') { tokens+=new TextEncoder().encode(event.text).length; if(tokens>maximum){exhausted=true;throw new ModelError('budget');}onDelta(event.text); }
          else if(event.type==='result')result=event.response;
        };
        try{for(;;){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.length;if(bytes>128_000)throw new ModelError('response_format');buffer+=decoder.decode(chunk.value,{stream:true});let index;while((index=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);if(line)consume(line);}}buffer+=decoder.decode();if(buffer.trim())consume(buffer);}
        finally{await reader.cancel();reader.releaseLock();}
        if(!result)throw new ModelError('stream_interrupted');
      }else{
        const value=await response.json();
        if(!response.ok||value.error)throw failure(value.error ?? {});
        result=value;
      }
      if(signal.aborted)throw new ModelError('stopped');
      if(!result||typeof result.output_text!=='string'||!Array.isArray(result.output))throw new ModelError('response_format');
      const used=Math.max(tokens,result.usage?.output_tokens??new TextEncoder().encode(JSON.stringify(result.output.length?result.output:result.output_text)).length);
      if(used>maximum){exhausted=true;throw new ModelError('budget');}
      remaining+=maximum-used;
      onVerified?.(result.output.some(item=>item.type==='function_call')?(body.stream?'流式函数调用':'函数调用'):(body.stream?'流式文本':'普通响应'));
      return result;
    }catch(error){if(error instanceof ModelError)throw error;throw new ModelError(signal.aborted?'stopped':'network');}
  };
}
