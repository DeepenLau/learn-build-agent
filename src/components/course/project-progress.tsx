'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { createBrowserRecordStorage } from '@/lib/project-course/record-storage';
import { ProjectRecordBackup } from './project-record-backup';
import { ProjectProgressStore } from '@/lib/project-course/progress';
import type { ProjectLesson } from '@/lib/project-course/guide';
import { downloadLearningFile } from './learning-progress';

const Context = createContext<ProjectProgressStore | null>(null);
export function ProjectProgressProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => { const storage=createBrowserRecordStorage(); return new ProjectProgressStore(() => storage); });
  useEffect(() => {
    void store.load();
    const unsaved=()=>{const state=store.getSnapshot();return state.loaded&&state.status!=='saved';};
    const unload=(event:BeforeUnloadEvent)=>{if(unsaved()){void store.retry();event.preventDefault();event.returnValue='';}};
    const hidden=()=>{if(document.visibilityState==='hidden'&&unsaved())void store.retry();};
    window.addEventListener('beforeunload',unload);document.addEventListener('visibilitychange',hidden);
    return()=>{if(unsaved())void store.retry();window.removeEventListener('beforeunload',unload);document.removeEventListener('visibilitychange',hidden);};
  }, [store]);
  return <Context value={store}>{children}</Context>;
}
export function useProjectProgress() {
  const store = useContext(Context);
  if (!store) throw new Error('新版学习记录上下文缺失');
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...state, store };
}
export function ProjectLearningRecord({ lesson }: { lesson: ProjectLesson }) {
  const progress = useProjectProgress();
  const read = progress.record.readings.includes(lesson.id);
  const references = progress.record.references.filter(use => use.lessonId === lesson.id);
  return <section className="my-5 rounded border p-3 text-sm" aria-label="新版学习记录">
    <h2 className="font-semibold">本课学习记录</h2>
    <Button variant="outline" disabled={!progress.loaded} aria-pressed={read} onClick={async () => { await progress.store.markRead(lesson.id, !read); }}>{read ? '已读本课 · 取消标记' : '标记本课已读'}</Button>
    <p role="status">{progress.status==='saving'?'正在保存学习记录…':progress.status==='saved'?'学习记录已保存':progress.loaded?'学习记录尚未保存':'正在读取学习记录…'}</p>
    <p>阅读标记只记录你读过本课。工程是否通过，查看上方模拟行为验收。</p>
    <p>本课用于继续编写的参考版本：{references.length ? references.map(use => `${use.kind === 'starter' ? '起点' : '实现'} ${use.version}（修订 ${use.revision}）`).join('；') : '尚未选用'}。</p>
    <p>选择参考、恢复代码检查点和标记已读都不会补记验收通过。学习记录保存在当前浏览器。</p>
    {progress.error && <div role="alert"><p>{progress.error}</p><Button variant="outline" onClick={async()=>{await progress.store.retry();}}>重试保存学习记录</Button></div>}
    {progress.hasMigrationBackup && <ProjectRecordBackup read={progress.store.readMigrationBackup} filename="project-progress-migration-original.json" />}
    <Button variant="outline" onClick={() => downloadLearningFile({ ...progress.record, ...(progress.originalRaw === null ? {} : { unreadableOriginal: progress.originalRaw }) }, 'project-learning-progress.json')}>导出新版学习记录</Button>
  </section>;
}
