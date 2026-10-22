import { ModelError, configValid, type ModelConfig, type ModelTarget } from './config';
import type { ModelRequest } from '../execution/types';
export const requestByteLimit = 48_000;
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ModelError('invalid_request');
  return value as Record<string, unknown>;
}
function fields(value: Record<string, unknown>, allowed: string[]) { if(Object.keys(value).some(k=>!allowed.includes(k))) throw new ModelError('unsupported'); }
function text(value: unknown, max=16_000): string { if(typeof value !== 'string' || value.length>max) throw new ModelError('invalid_request'); return value; }
function identifier(value: unknown): string { const result=text(value,100); if(!/^[\w.:-]+$/.test(result)) throw new ModelError('invalid_request'); return result; }
export function validateItem(value: unknown, provider: ModelConfig['provider']): Record<string, unknown> {
  const item=record(value);
  if(item.status!==undefined && !['in_progress','completed','incomplete'].includes(String(item.status)))throw new ModelError('unsupported');
  const status=provider==='deepseek' || item.status===undefined?{}:{status:item.status};
  if(item.type==='function_call') {
    fields(item,['type','id','call_id','name','arguments','status']);
    return {...status,type:'function_call',...(item.id?{id:identifier(item.id)}:{}),call_id:identifier(item.call_id),name:identifier(item.name),arguments:text(item.arguments)};
  }
  if(item.type==='function_call_output') { fields(item,['type','call_id','output']); return {type:'function_call_output',call_id:identifier(item.call_id),output:text(item.output)}; }
  if(item.type==='reasoning') {
    fields(item,['type','id','summary','content','encrypted_content','status']);
    if(provider==='deepseek' && (item.encrypted_content || (Array.isArray(item.summary) && item.summary.length))) throw new ModelError('unsupported');
    const result: Record<string,unknown>={...status,type:'reasoning'};
    if(item.id) result.id=identifier(item.id);
    for(const key of ['summary','content']) if(item[key]!==undefined) {
      if(!Array.isArray(item[key]) || item[key].length>20) throw new ModelError('invalid_request');
      result[key]=item[key].map(block=>{const b=record(block);fields(b,['type','text']);if(b.type!==(key==='summary'?'summary_text':'reasoning_text'))throw new ModelError('unsupported');return {type:b.type,text:text(b.text)};});
    }
    if(item.encrypted_content) result.encrypted_content=text(item.encrypted_content);
    return result;
  }
  fields(item,['type','id','role','content','status','phase']);
  if(item.phase!==undefined && item.phase!==null && (!['commentary','final_answer'].includes(String(item.phase)) || provider==='deepseek'))throw new ModelError('unsupported');
  if(item.type!==undefined && item.type!=='message') throw new ModelError('unsupported');
  if(provider==='deepseek' && item.role==='developer')throw new ModelError('unsupported');
  if(!['user','assistant','system','developer'].includes(String(item.role))) throw new ModelError('unsupported');
  const content=typeof item.content==='string'?text(item.content):Array.isArray(item.content)&&item.content.length<=32?item.content.map(block=>{
    const b=record(block);
    if(b.type==='refusal') { if(provider!=='openai')throw new ModelError('unsupported'); fields(b,['type','refusal']); return {type:'refusal',refusal:text(b.refusal)}; }
    fields(b,['type','text','annotations','logprobs']);
    if(!['input_text','output_text'].includes(String(b.type)))throw new ModelError('unsupported');
    return {type:b.type,text:text(b.text),...(b.type==='output_text'?{annotations:[]}: {})};
  }):null;
  if(content===null) throw new ModelError('invalid_request');
  return {...status,type:'message',role:item.role,content,...(item.id?{id:identifier(item.id)}:{}),...(item.phase!==undefined?{phase:item.phase}:{})};
}
export function validateRequest(value: unknown, config: ModelConfig, maxTokens: number): ModelRequest {
  const req=record(value); fields(req,['input','instructions','tools','max_output_tokens','stream','model']);
  if(req.model!==undefined && req.model!==config.model) throw new ModelError('configuration');
  if(req.stream!==undefined && typeof req.stream!=='boolean') throw new ModelError('invalid_request');
  if(req.max_output_tokens!==undefined && (!Number.isInteger(req.max_output_tokens) || Number(req.max_output_tokens)<1 || Number(req.max_output_tokens)>maxTokens)) throw new ModelError('budget');
  const input=typeof req.input==='string'?text(req.input):Array.isArray(req.input)&&req.input.length<=64?req.input.map(item=>validateItem(item,config.provider)):null;
  if(input===null) throw new ModelError('invalid_request');
  const tools=req.tools===undefined?undefined:Array.isArray(req.tools)&&req.tools.length<=8?req.tools.map(value=>{
    const tool=record(value);fields(tool,['type','name','description','parameters','strict']);
    if(tool.type!=='function')throw new ModelError('unsupported');
    if(tool.strict!==undefined && typeof tool.strict!=='boolean')throw new ModelError('invalid_request');
    const parameters=record(tool.parameters);
    if(JSON.stringify(parameters).length>4096 || parameters.type!=='object') throw new ModelError('invalid_request');
    return {type:'function',name:identifier(tool.name),description:tool.description===undefined?'':text(tool.description,1000),parameters,strict:tool.strict??false};
  }):null;
  if(tools===null)throw new ModelError('invalid_request');
  const output: ModelRequest={input,max_output_tokens:Number(req.max_output_tokens??Math.min(1024,maxTokens)),stream:req.stream===true};
  if(req.instructions!==undefined)output.instructions=text(req.instructions,4000);
  if(tools)output.tools=tools;
  if(new TextEncoder().encode(JSON.stringify(output)).length>32_000)throw new ModelError('invalid_request');
  return output;
}
export function validateEnvelope(value: unknown): {target:ModelTarget;config:ModelConfig;request:unknown} {
  const body=record(value);fields(body,['lessonId','projectId','provider','apiKey','model','request']);
  const config={provider:body.provider,apiKey:body.apiKey,model:body.model} as ModelConfig;
  if(typeof config.apiKey!=='string'||typeof config.model!=='string'||!configValid(config))throw new ModelError('configuration');
  if ((body.lessonId !== undefined) === (body.projectId !== undefined)) throw new ModelError('invalid_request');
  if (body.projectId !== undefined && body.projectId !== 'business-assistant') throw new ModelError('unsupported');
  const target: ModelTarget = body.projectId === 'business-assistant' ? { projectId: body.projectId } : { lessonId: text(body.lessonId,20) };
  return {target,config,request:body.request};
}
