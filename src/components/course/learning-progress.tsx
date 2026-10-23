'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Chapter } from '@/lib/course/catalog';

const key = 'agent-lab:progress:v1';
type Progress = { completed: string[]; lastLessonId: string | null };
type State = Progress & { loaded: boolean; error: string | null };
const initial: State = { completed: [], lastLessonId: null, loaded: false, error: null };
const ProgressContext = createContext<{ state: State; update: (change: Partial<Progress>) => void }>({ state: initial, update: () => {} });

export function LearningProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initial);
  const current = useRef(state);
  const readable = useRef(false);
  const update = useCallback((change: Partial<Progress>) => {
    if (!current.current.loaded) return;
    const next = { ...current.current, ...change };
    try {
      if (!readable.current) throw new Error('read');
      localStorage.setItem(key, JSON.stringify({ schema: 1, completed: next.completed, lastLessonId: next.lastLessonId }));
      next.error = null;
    } catch { next.error = '学习记录保存失败。当前标记仍保留在页面，请导出备份；原有记录未被清除。'; }
    current.current = next; setState(next);
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      let next: State;
      try {
        const raw = localStorage.getItem(key);
        const value = raw ? JSON.parse(raw) : { schema: 1, completed: [], lastLessonId: null };
        if (value.schema !== 1 || !Array.isArray(value.completed) || !value.completed.every((id: unknown) => typeof id === 'string') || (value.lastLessonId !== null && typeof value.lastLessonId !== 'string')) throw new Error('invalid');
        next = { completed: [...new Set<string>(value.completed)], lastLessonId: value.lastLessonId, loaded: true, error: null }; readable.current = true;
      } catch { next = { ...initial, loaded: true, error: '学习记录无法读取或已经损坏。原记录未被覆盖，当前操作仅保留在页面，请导出备份。' }; }
      current.current = next; setState(next);
    });
    return () => { active = false; };
  }, []);
  return <ProgressContext value={{ state, update }}>{children}</ProgressContext>;
}
export function useLearningProgress() { return useContext(ProgressContext); }
export function useRememberLesson(id: string) {
  const { state, update } = useLearningProgress();
  useEffect(() => { if (state.loaded) update({ lastLessonId: id }); }, [id, state.loaded, update]);
}
export function LearningProgress({ chapters }: { chapters: Chapter[] }) {
  const { state } = useLearningProgress();
  const foundation = new Set(chapters.filter(chapter => Number(chapter.id) <= 4).flatMap(chapter => chapter.lessons.map(lesson => lesson.id)));
  const count = state.completed.filter(id => foundation.has(id)).length;
  return <div className="learning-progress"><div><strong>旧版基础课手动标记</strong><span>{count}/{foundation.size}</span></div><progress aria-label="旧版基础课手动完成记录" value={count} max={foundation.size} /><p>手动完成记录，与练习验收分开。仅保存在当前浏览器，清除站点数据后可能丢失。</p>{state.error && <p role="alert">{state.error}</p>}</div>;
}
export function LessonCompletion({ lessonId }: { lessonId: string }) {
  const { state, update } = useLearningProgress();
  const complete = state.completed.includes(lessonId);
  return <div className="lesson-completion"><Button variant="outline" disabled={!state.loaded} aria-pressed={complete} onClick={() => update({ completed: complete ? state.completed.filter(id => id !== lessonId) : [...state.completed, lessonId] })}>{complete ? <CheckCircle2 size={16} /> : <Circle size={16} />}{complete ? '已手动完成 · 取消标记' : '标记本节完成'}</Button><small>个人学习记录，不代表通过练习验收。</small><p>仅保存在当前浏览器；清除站点数据或更换设备后可能丢失。</p>{state.error && <div role="alert" className="record-error"><p>{state.error}</p><Button variant="outline" onClick={() => downloadLearningFile({ schema: 1, completed: state.completed, lastLessonId: state.lastLessonId }, 'learning-progress.json')}>导出学习记录</Button></div>}</div>;
}
export function downloadLearningFile(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
