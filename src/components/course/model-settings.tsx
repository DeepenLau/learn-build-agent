'use client';

import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { Settings2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { apiKeyValid, configValid, modelNameValid, providers, ModelError, type ModelConfig, type ModelTarget, type Provider } from '@/lib/models/config';
import { createModelHandler } from '@/lib/models/client';
import type { Lesson } from '@/lib/course/types';
import { projectModelBudget, projectModelTarget } from '@/lib/models/project';
import type { ExecutionBudget, ModelHandler } from '@/lib/execution/types';

type Mode = 'simulated' | 'real';
interface RunModel { mode: Mode; model?: ModelHandler; identity?: { provider: Provider; model: string } }
interface ModelContextValue {
  config: ModelConfig | null;
  mode: Mode;
  verified: string[];
  apply: (config: ModelConfig) => void;
  setMode: (mode: Mode) => void;
  capture: (lesson: Lesson) => RunModel;
  captureProject: () => RunModel;
}
const ModelContext=createContext<ModelContextValue | null>(null);
export function ModelProvider({children}:{children:ReactNode}) {
  const [config,setConfig]=useState<ModelConfig|null>(null);
  const [mode,setMode]=useState<Mode>('simulated');
  const [verified,setVerified]=useState<string[]>([]);
  const revision=useRef(0);
  function apply(next:ModelConfig){setConfig({...next});setVerified([]);revision.current++;}
  function captureTarget(target: string | ModelTarget, budget: Partial<ExecutionBudget>): RunModel {
    if(mode!=='real')return {mode:'simulated'};
    if(!config)return {mode:'real',model:async()=>{throw new ModelError('configuration');}};
    const capturedRevision=revision.current;
    return {mode:'real',identity:{provider:config.provider,model:config.model},model:createModelHandler(config,target,budget,fetch,kind=>{
      if(revision.current===capturedRevision)setVerified(previous=>previous.includes(kind)?previous:[...previous,kind]);
    })};
  }
  function capture(lesson:Lesson):RunModel {
    return lesson.exercise?.simulation ? captureTarget(lesson.id,lesson.exercise.budget) : {mode:'simulated'};
  }
  return <ModelContext.Provider value={{config,mode,verified,apply,setMode:next=>{if(next==='simulated'||config)setMode(next);},capture,captureProject:()=>captureTarget(projectModelTarget,projectModelBudget)}}>{children}</ModelContext.Provider>;
}
export function useModelSettings(){const value=useContext(ModelContext);if(!value)throw new Error('模型配置上下文缺失');return value;}
export function ModelSettings() {
  const {config,mode,verified,apply,setMode}=useModelSettings();
  const [open,setOpen]=useState(false);
  const [draft,setDraft]=useState<ModelConfig>({provider:'openai',apiKey:'',model:providers.openai.defaultModel});
  const [attempted,setAttempted]=useState(false);
  const keyError=attempted&&!apiKeyValid(draft.apiKey);
  const modelError=attempted&&!modelNameValid(draft.model);
  function changeOpen(value:boolean){if(value){setDraft(config?{...config}:{provider:'openai',apiKey:'',model:providers.openai.defaultModel});setAttempted(false);}else setDraft({provider:'openai',apiKey:'',model:providers.openai.defaultModel});setOpen(value);}
  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger render={<Button variant="ghost" size="sm" className="model-settings-trigger" aria-label="模型配置" />}><Settings2 size={16}/><span>模型配置</span></DialogTrigger>
    <DialogContent className="model-dialog">
      <DialogHeader><DialogTitle>配置真实模型 <span className="optional-label">选做</span></DialogTitle><DialogDescription>默认模拟即可学习。应用配置不会发送请求；真实运行会产生供应商费用。</DialogDescription></DialogHeader>
      <form onSubmit={event=>{event.preventDefault();setAttempted(true);if(configValid(draft)){apply(draft);changeOpen(false);}}}>
        <label className="model-field">供应商<select aria-label="供应商" value={draft.provider} onChange={event=>{const provider=event.target.value as Provider;setDraft({provider,apiKey:'',model:providers[provider].defaultModel});setAttempted(false);}}><option value="openai">OpenAI</option><option value="deepseek">DeepSeek</option></select></label>
        <label className="model-field">API Key<input type="password" autoComplete="off" spellCheck={false} aria-label="API Key" aria-invalid={keyError} aria-describedby={keyError?'model-key-error':undefined} value={draft.apiKey} onChange={event=>setDraft({...draft,apiKey:event.target.value.trim()})}/>{keyError&&<span id="model-key-error" className="field-error" role="alert">填写有效格式的 API Key（8～512 个非空 ASCII 字符）。</span>}</label>
        <label className="model-field">模型名称<input aria-label="模型名称" autoComplete="off" spellCheck={false} aria-invalid={modelError} aria-describedby={modelError?'model-name-error':undefined} value={draft.model} onChange={event=>setDraft({...draft,model:event.target.value.trim()})}/>{modelError&&<span id="model-name-error" className="field-error" role="alert">填写模型名，最多 100 个字母、数字或 . _ : / -。</span>}</label>
        <label className="model-field">服务地址<input aria-label="服务地址" value={providers[draft.provider].baseURL} readOnly/></label>
        <p className="model-note">{draft.provider==='deepseek'?'DeepSeek 使用无状态 Responses 接口，需显式回传上下文。':'OpenAI 使用 Responses 接口；此课程关闭响应存储，显式回传上下文。'} 模型名可修改，以账户权限为准。</p>
        <p className="model-privacy"><ShieldCheck size={16}/>Key 仅保存在本页内存，经本站后端临时转发；不进入代码、轨迹或学习记录。刷新后清除。</p>
        <DialogFooter><Button type="button" variant="outline" onClick={()=>changeOpen(false)}>取消</Button><Button type="submit">应用配置</Button></DialogFooter>
      </form>
      <div className="model-current"><p>{config?`${providers[config.provider].label} · ${config.model} · ${verified.length?`已收到：${verified.join('、')}（仅本次配置）`:'尚未验证'}`:'尚未配置 · 当前使用模拟响应'}</p><label>下次运行<select aria-label="下次运行模式" value={mode} onChange={event=>setMode(event.target.value as Mode)}><option value="simulated">模拟响应</option><option value="real" disabled={!config}>真实调用{!config?'（先应用配置）':''}</option></select></label></div>
    </DialogContent>
  </Dialog>;
}
export function ModelModeControl(){const {mode,config,setMode,verified}=useModelSettings();return <div className="model-mode-control"><label>下次运行<select aria-label="下次运行模式" value={mode} onChange={event=>setMode(event.target.value as Mode)}><option value="simulated">模拟响应</option><option value="real" disabled={!config}>真实调用{!config?'（先配置）':''}</option></select></label><span role="status">{config?`${providers[config.provider].label} / ${config.model} · ${verified.length?`已收到${verified.join('、')}`:'尚未验证'}`:'无需 Key · 可先用模拟练习'}</span><small>切换只影响下次运行；规则检查始终使用模拟响应。</small></div>;}
