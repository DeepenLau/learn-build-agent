'use client';

import { AlertCircle, CheckCircle2, Download, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Lesson } from '@/lib/course/types';
import type { useLessonDraft } from './use-lesson-draft';

export function DraftControls({ draft, lesson, desktop, onMigrate }: { draft: ReturnType<typeof useLessonDraft>; lesson: Lesson; desktop: boolean; onMigrate: () => void }) {
  const labels = { loading: '正在读回草稿…', idle: '尚未修改', saving: '保存中…', saved: '已保存', failed: '保存失败' };
  const current = draft.record.current;
  return <div className="draft-controls">
    <div className="draft-toolbar"><span role="status">{draft.status === 'failed' ? <AlertCircle size={14} /> : draft.status === 'saving' || draft.status === 'loading' ? <LoaderCircle size={14} /> : <CheckCircle2 size={14} />}{labels[draft.status]}</span><Button variant="ghost" size="sm" disabled={!draft.loaded} onClick={() => draft.exportDraft()}><Download size={14} />导出代码备份</Button></div>
    {draft.error && <div className="record-error" role="alert"><p>{draft.error}</p><Button variant="outline" size="sm" onClick={draft.retry}>重试保存</Button></div>}
    {draft.loaded && draft.versionChanged && <div className="draft-version" role="status"><strong>课程版本已更新，当前保留旧稿</strong><p>课时 v{current.lessonVersion} → v{lesson.version} · 练习 v{current.exerciseVersion} → v{lesson.exercise?.version} · 验收规则 v{current.checksVersion} → v{lesson.exercise?.checksVersion}</p><p>检查旧稿将使用当前规则 v{lesson.exercise?.checksVersion}；结果可能与旧版不同。</p><details><summary>查看当前草稿与新版练习起点</summary><h3>当前草稿</h3><pre>{current.code}</pre><h3>新版练习起点</h3><pre>{lesson.exercise?.starter}</pre></details>{desktop && <Button variant="outline" onClick={onMigrate}>保留原稿并使用新起点</Button>}</div>}
    {draft.record.archives.length > 0 && <details className="draft-archives"><summary>已归档原稿（{draft.record.archives.length}）</summary>{draft.record.archives.map((item, index) => <details key={`${item.updatedAt}-${index}`}><summary>原稿 {index + 1} · 课时 v{item.lessonVersion} / 练习 v{item.exerciseVersion} / 规则 v{item.checksVersion}</summary><pre>{item.code}</pre><Button variant="outline" size="sm" onClick={() => draft.exportDraft(item)}>导出原稿 {index + 1}</Button></details>)}</details>}
  </div>;
}
