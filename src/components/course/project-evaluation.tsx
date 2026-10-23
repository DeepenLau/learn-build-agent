'use client';
import {useState} from 'react';
import type {ProjectSource} from '../../lib/execution/types';
import {startExecution} from '../../lib/execution/client';
import {runProjectEvaluation} from '../../lib/project-course/evaluation-engine';
import {evaluationBaseline} from '../../lib/project-course/evaluation-projects';
import {createBrowserRecordStorage} from '../../lib/project-course/record-storage';
import type {EvaluationStorage} from '../../lib/project-course/evaluation-history';
import {ProjectEvaluationPanel} from './project-evaluation-panel';
import {ProjectExport} from './project-export';
export function ProjectEvaluation({project,checkpoints,disabled,onBusy,storage=createBrowserRecordStorage}:{project:ProjectSource;checkpoints:{id:string;label:string;draft:{project:ProjectSource}}[];disabled:boolean;onBusy:(busy:boolean)=>void;storage?:()=>EvaluationStorage}){
 const [selection,setSelection]=useState('course'),choices=[{id:'course',label:'课程旧版：未核对报告事实',project:evaluationBaseline},...checkpoints.map(point=>({id:point.id,label:point.label,project:point.draft.project}))],baseline=choices.find(choice=>choice.id===selection)??choices[0];
 return <ProjectEvaluationPanel storage={storage} disabled={disabled} onBusy={onBusy} currentProject={project} execute={(options,replay)=>runProjectEvaluation({rules:replay?.rules??project,frozenPlan:replay?.plan,textPreviewSamples:replay?.textPreviewSamples,candidates:[{label:replay?'原失败版本':'基准版本',project:replay?.source??baseline.project},{label:'当前工程',project}]},{...options,execute:(request,execution)=>startExecution(request,execution).result})}><label className="block">评测基准<select className="max-w-full" aria-label="评测基准" value={baseline.id} disabled={disabled} onChange={event=>setSelection(event.target.value)}>{choices.map(choice=><option value={choice.id} key={choice.id}>{choice.label} · {choice.project.version}</option>)}</select></label><ProjectExport project={project} baseline={baseline.project} label="下载当前与基准工程" /></ProjectEvaluationPanel>;
}
