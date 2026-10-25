'use client';

import { CodeSnippet } from './code-snippet';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { projectLessons } from '@/lib/project-course/lessons';
import { minimalProject } from '@/lib/project-course/minimal';
import type { ProjectSource } from '@/lib/execution/types';
import type { ProjectLesson } from '@/lib/project-course/guide';
import type { ProjectBase } from '@/lib/project-course/drafts';
import { downloadLearningFile } from './learning-progress';
import { ProjectRecordBackup } from './project-record-backup';
import { ProjectExport } from './project-export';
import { useProjectProgress } from './project-progress';
import type { useProjectDraft } from './project-draft-provider';

type Draft = ReturnType<typeof useProjectDraft>;
const referenceVersions: (ProjectBase & { label: string })[] = [
  { lessonId: 'minimal', stage: 'S1', kind: 'starter', project: minimalProject, label: '多文件起点' },
  ...projectLessons.flatMap(lesson => (['starter', 'reference'] as const).map(kind => ({ lessonId: lesson.id, stage: lesson.stage, kind, project: lesson[kind], label: `${lesson.title} · ${kind === 'starter' ? '参考起点' : '参考实现'}` }))),
];

function LazyDetails({title,children,checkpointId}:{title:ReactNode;children:ReactNode;checkpointId?:string}) {
  const [open,setOpen]=useState(false);
  return <details data-checkpoint={checkpointId} onToggle={event=>setOpen(event.currentTarget.open)}><summary>{title}</summary>{open?children:null}</details>;
}
function ProjectFiles({ project }: { project: ProjectSource }) {
  return <>{Object.entries(project.files).map(([file, code]) => <LazyDetails key={file} title={file}><pre><CodeSnippet code={code} /></pre></LazyDetails>)}</>;
}

export function ProjectDraftControls({ draft, lesson, editable, onSwitch }: { draft: Draft; lesson?: ProjectLesson; editable: boolean; onSwitch: () => void }) {
  const progress = useProjectProgress();
  const [selected, setSelected] = useState(`${lesson?.id ?? 'minimal'}:starter`);
  const [compareBase, setCompareBase] = useState(false);
  const [busy,setBusy]=useState(false),[actionMessage,setActionMessage]=useState('');
  const canEdit=editable && progress.loaded && !busy;
  async function change(action:()=>Promise<boolean>,after?:()=>void|Promise<void>){
    if(busy)return;setBusy(true);setActionMessage('');
    try{if(await action())await after?.();else setActionMessage(draft.store.getSnapshot().error??'保存期间工程有新修改，已保留最新编辑，请重试操作。');}
    finally{setBusy(false);}
  }
  const selectedReference = referenceVersions.find(item => `${item.lessonId}:${item.kind}` === selected) ?? referenceVersions[0];
  const saved = draft.record;
  if (!saved) return <p role="status">正在读取工程草稿…</p>;
  const current = saved.current;
  const available = referenceVersions.find(item => item.lessonId === current.base.lessonId && item.kind === current.base.kind);
  const updated = available && available.project.version !== current.base.project.version;
  const provided = lesson?.starter ?? minimalProject;
  const missing = Object.keys(provided.files).filter(file => !Object.hasOwn(current.project.files, file));
  const compared = compareBase ? current.base.project : current.project;
  const compareFiles = [...new Set([...Object.keys(compared.files), ...Object.keys(selectedReference.project.files)])];
  function original() {
    if (draft.originalRaw === null) return;
    const url = URL.createObjectURL(new Blob([draft.originalRaw], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'project-original-record.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="project-draft-controls my-5 rounded border p-3 text-sm" aria-label="工程草稿与检查点">
    <h2 className="font-semibold">工程草稿与检查点</h2>
    <p role="status">{draft.status === 'saved' ? '工程已自动保存' : draft.status === 'saving' ? '正在保存工程…' : '工程尚未保存'} · 编辑修订 {current.revision}</p>
    <p>当前基准：{current.base.stage} / {current.base.project.version}。跨课继续使用这份工程，回看旧课不会恢复旧代码。</p>
    <p>工程检查点保存代码与输入；业务任务的执行位置会在任务恢复课单独保存。记录仅在当前浏览器，清除站点数据会丢失。</p>
    {progress.error && <p role="alert">{progress.error}</p>}
    {draft.error && <div role="alert"><p>{draft.error}</p><Button variant="outline" onClick={async()=>{await draft.store.flush();}}>重试保存工程</Button></div>}
    <Button variant="outline" onClick={() => downloadLearningFile(saved, 'project-learning-record.json')}>导出工程记录备份</Button>
    {draft.hasMigrationBackup && <ProjectRecordBackup read={draft.store.readMigrationBackup} filename="project-draft-migration-original.json" />}
    {actionMessage && <p role="status">{actionMessage}</p>}
    {draft.originalRaw !== null && <Button variant="outline" onClick={original}>导出保留的原记录</Button>}
    {updated && <p role="status" className="my-2">参考版本已更新：{current.base.project.version} → {available.project.version}。你的文件没有自动合并；下方保留旧基准，可对照后再选择新版本。</p>}
    {missing.length > 0 && <div className="my-3"><p>本课另行提供这些文件：{missing.join('、')}。补入只添加缺失文件，已有实现保留；本课修改范围见代码导读。</p><Button variant="outline" disabled={!canEdit} onClick={() => void change(()=>draft.store.addProvidedFiles(provided),onSwitch)}>补入本课提供的文件</Button></div>}
    <LazyDetails title="参考版本与完整工程对照">
      <label className="block my-2">选择参考版本<select aria-label="选择参考版本" value={selected} onChange={event => setSelected(event.target.value)}>{referenceVersions.map(item => <option value={`${item.lessonId}:${item.kind}`} key={`${item.lessonId}:${item.kind}`}>{item.label} · {item.project.version}</option>)}</select></label>
      <label className="block my-2">比较对象<select aria-label="比较对象" value={compareBase ? 'base' : 'current'} onChange={event => setCompareBase(event.target.value === 'base')}><option value="current">我的当前工程</option><option value="base">原参考基准 · {current.base.project.version}</option></select></label>
      <p>这里只查看参考。使用所选版本时，会先保存当前工程为检查点；不会补记阅读完成或验收通过。</p>
      {compareFiles.map(file => <LazyDetails key={file} title={<>{file} · {compared.files[file] === selectedReference.project.files[file] ? '相同' : '有变化'}</>}><p>{compareBase ? `原参考基准 · ${compared.version}` : '我的当前文件'}</p><pre>{compared.files[file] === undefined ? '当前工程没有此文件' : <CodeSnippet code={compared.files[file]} />}</pre><p>所选参考 · {selectedReference.project.version}</p><pre>{selectedReference.project.files[file] === undefined ? '参考版本没有此文件' : <CodeSnippet code={selectedReference.project.files[file]} />}</pre></LazyDetails>)}
      <Button disabled={!canEdit} onClick={() => void change(()=>draft.store.useReference(selectedReference),async()=>{await progress.store.recordReference(selectedReference,draft.store.getSnapshot().record!.current.revision);onSwitch();})}>保留当前工程并使用所选参考</Button>
      <LazyDetails title={<>查看原基准 · {current.base.project.version}</>}><ProjectFiles project={current.base.project} /><ProjectExport project={current.base.project} label="下载原基准工程" /></LazyDetails>
    </LazyDetails>
    <div className="my-3"><Button disabled={!canEdit} onClick={() => void change(()=>draft.store.saveCheckpoint(`${lesson?.title ?? '多文件起点'} · 工程检查点`, lesson?.id ?? 'minimal'))}>保存本课工程检查点</Button><p>完成本课修改后可保存代码检查点。保存不代表验收通过，也不修改阅读记录。</p></div>
    <LazyDetails title={<>已保存工程检查点（{saved.checkpoints.length}）</>}>{saved.checkpoints.length === 0 ? <p>还没有检查点。</p> : saved.checkpoints.map(point => <LazyDetails key={point.id} checkpointId={point.id} title={<>{point.label} · 修订 {point.draft.revision} · {point.savedAt}</>}><p>{point.reason === 'before-switch' ? '切换版本前保存的原工程' : '手动保存的工程'} · {point.draft.project.version}</p><ProjectFiles project={point.draft.project} /><ProjectExport project={point.draft.project} label="下载此检查点工程" /><Button disabled={!canEdit} onClick={() => void change(()=>draft.store.restoreCheckpoint(point.id),onSwitch)}>保留当前工程并恢复此检查点</Button></LazyDetails>)}</LazyDetails>
  </section>;
}
