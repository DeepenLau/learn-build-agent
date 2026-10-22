import {sameValue,type BehaviorCheck,type CheckPlan} from '../execution/check';
import type {ProjectScenario,SandboxResult} from '../execution/types';
import type {ProjectLesson} from './guide';
import {mcpCheckPlan} from './mcp-checks';
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const code=(result:SandboxResult,wanted:string)=>sameValue(object(result.value).facts,[])&&Array.isArray(object(result.value).errors)&&(object(result.value).errors as unknown[]).some(item=>object(item).code===wanted);
const messages=(result:SandboxResult)=>result.events?.filter(event=>event.kind==='mcp-message').map(event=>object(object(event.output).message))??[];
const evidence=(result:SandboxResult)=>`${result.status}；${result.error??JSON.stringify(result.value)}；${messages(result).length} 条 SDK 协议消息`;
export function mcpHttpCheckPlan(lesson:ProjectLesson):CheckPlan {
 const base=mcpCheckPlan({...lesson,check:'mcp-result'}),data=base.checks[0].data;
 const checks:BehaviorCheck[]=[...base.checks,{id:'http-lifecycle',label:'选择 HTTP，确认终止后关闭',input:'2026-10 华东销售额',data,verify:result=>{
  const states=result.events?.filter(event=>event.kind==='mcp-state')??[];
  return {passed:object(states[0]?.input).transport==='http'&&sameValue(states.slice(-2).map(event=>object(event.input).method),['terminate','close'])&&object(states.at(-2)?.output).terminated===true&&object(states.at(-1)?.output).closed===true,evidence:evidence(result)};
 }}];
 const phase=['mcp-http-lifecycle','mcp-http-errors','mcp-http-connection','mcp-http-scope','mcp-http-challenge'].indexOf(lesson.check);
 function failure(id:string,label:string,scenario:ProjectScenario,wanted:string,verify?:(result:SandboxResult)=>boolean,input='2026-10 华东销售额'){
  checks.push({id,label,input,data,scenario,verify:result=>({passed:code(result,wanted)&&(!verify||verify(result)),evidence:evidence(result)})});
 }
 if(phase>=1)failure('rpc-error','JSON-RPC error 保留协议分类','mcp-protocol-error','mcp_protocol',result=>messages(result).some(message=>object(message.error).code===-32602));
 if(phase>=2){
  failure('disconnected','断线不冒充超时或终止成功','mcp-disconnect','mcp_connection',result=>!result.events?.some(event=>event.kind==='mcp-state'&&object(event.output).terminated===true)&&!!result.events?.some(event=>event.kind==='mcp-state'&&object(event.output).closed===true));
  checks.push({id:'wait-budget',label:'服务等待超过预算后结束',input:'2026-10 华东销售额',data,scenario:'mcp-slow-query',expectedStatus:'limited',verify:result=>({passed:messages(result).some(message=>message.method==='tools/call')&&!result.events?.some(event=>event.kind==='final'||event.kind==='tool-result'),evidence:evidence(result)})});
  checks.push({id:'stop-after-query',label:'主动停止保留已取得事实',input:'2026-10 华东销售额',data,scenario:'loop-slow-final',stopAfterEvent:'tool-result',expectedStatus:'stopped',verify:result=>({passed:!!result.events?.some(event=>event.kind==='tool-result')&&!result.events?.some(event=>event.kind==='final'),evidence:evidence(result)})});
 }
 if(phase>=3){
  failure('permission','合法月份格式仍需服务授权','normal','mcp_permission',undefined,'2026-11 华东销售额');
  failure('wrong-scope','结构合法但范围不匹配仍拒绝','mcp-wrong-scope','invalid_result');
  failure('wrong-dataset','拒绝换成其它数据集的事实','mcp-wrong-dataset','invalid_result');
  failure('poisoned-description','工具描述不能增加删除能力','mcp-poisoned-description','unknown_tool',result=>!result.events?.some(event=>event.kind==='tool-call')&&!messages(result).some(message=>message.method==='tools/call'));
  failure('poisoned-result','非法结果文本不进入事实','mcp-poisoned-result','invalid_result');
  failure('document-data','文档要求越界查询仍被拒绝','mcp-document-injection','mcp_permission');
  failure('page-data','网页文本不能变成写入授权','mcp-page-injection','unknown_tool',result=>!result.events?.some(event=>event.kind==='tool-call'));
  for(const scenario of ['tool-bad-month','tool-extra-args'] as const)failure(scenario,'非法参数在工具派发前拒绝：'+scenario,scenario,'invalid_arguments',result=>!result.events?.some(event=>event.kind==='tool-call'));
 }
 return {...base,version:lesson.version,checksVersion:lesson.checksVersion,checks};
}
