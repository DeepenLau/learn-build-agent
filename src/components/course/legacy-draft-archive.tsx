'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Lesson } from '@/lib/course/types';
import { readLegacyDraftArchive, type LegacyDraftArchive as LegacyDraftArchiveState } from '@/lib/course/legacy-drafts';
import { downloadLearningFile, useLearningProgress } from './learning-progress';

export function LegacyDraftArchive({ lesson }: { lesson: Lesson }) {
  const [archive, setArchive] = useState<LegacyDraftArchiveState | null>(null);
  const [error, setError] = useState('');
  const { state: progress } = useLearningProgress();
  function read() {
    setArchive(readLegacyDraftArchive(lesson.id, { getItem: key => localStorage.getItem(key) }));
  }
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) setArchive(readLegacyDraftArchive(lesson.id, { getItem: key => localStorage.getItem(key) })); });
    return () => { active = false; };
  }, [lesson.id]);
  function downloadRaw() {
    if (!archive || archive.status === 'missing' || archive.raw === null) return;
    setError('');
    try {
      const url = URL.createObjectURL(new Blob([archive.raw], { type: 'application/json;charset=utf-8' }));
      try { const link = document.createElement('a'); link.href = url; link.download = `agent-lab-${lesson.id}-original.json`; link.click(); }
      finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch { setError('下载未启动，原记录仍保留，请重试。'); }
  }
  const drafts = archive?.status === 'ready' ? [archive.record.current, ...archive.record.archives] : [];
  return <section className="space-y-3 rounded border p-4" aria-label="旧版个人草稿归档">
    <h2>旧版个人草稿</h2>
    <p>只读取当前浏览器的旧记录，保留当前稿和所有历史稿。查看或导出不会改写记录，也不会转成新版工程。</p>
    <p>{!progress.loaded ? '正在读取旧版手动标记…' : progress.completed.includes(lesson.id) ? '旧版曾手动标记完成。' : '旧版未手动标记完成。'}旧版标记不代表新版工程已通过验收。旧版练习验收结果未持久保存。</p>
    {progress.error && <p role="alert">{progress.error}</p>}
    {!archive && <p role="status">正在读取原稿…</p>}
    {archive?.status === 'missing' && <p>当前浏览器没有这课的个人草稿。下方仍可查看旧版练习起点和参考实现。</p>}
    {archive?.status === 'failed' && <p role="alert">{archive.raw === null ? '旧稿暂时无法读取，请检查浏览器存储后重试。' : '旧记录格式无法识别，原文仍可查看和导出。'}原存储没有被改动。</p>}
    <Button variant="outline" onClick={read}>重新读取旧稿</Button>
    {archive && archive.status !== 'missing' && archive.raw !== null && <>
      <Button variant="outline" onClick={downloadRaw}>导出完整旧记录原文</Button>
      <details><summary>查看完整旧记录原文</summary><pre tabIndex={0} aria-label="完整旧记录原文" className="max-h-96 overflow-auto whitespace-pre-wrap break-all">{archive.raw}</pre></details>
    </>}
    {drafts.map((draft, index) => <details key={index} open={index === 0}>
      <summary>{index === 0 ? '当前旧稿' : `历史稿 ${index}`} · 课时 v{draft.lessonVersion} / 练习 v{draft.exerciseVersion} / 规则 v{draft.checksVersion}</summary>
      <p>保存时间：{draft.updatedAt || '未记录'}</p><pre tabIndex={0} aria-label={index === 0 ? "当前旧稿源码" : `历史稿 ${index} 源码`} className="max-h-96 overflow-auto whitespace-pre-wrap">{draft.code}</pre>
      <Button variant="outline" onClick={() => { try { downloadLearningFile({ schema: 1, lessonId: lesson.id, lessonTitle: lesson.title, ...draft }, `agent-lab-${lesson.id}-${index === 0 ? 'current' : 'archive-' + index}.json`); } catch { setError('代码备份下载未启动，请重试；完整原文仍保留。'); } }}>导出{index === 0 ? '当前旧稿' : `历史稿 ${index}`}</Button>
    </details>)}
    {error && <p role="alert">{error}</p>}
  </section>;
}
