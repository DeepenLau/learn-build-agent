'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lesson } from '@/lib/course/types';
import { downloadLearningFile } from './learning-progress';

type Draft = { code: string; lessonVersion: string; exerciseVersion: string; checksVersion: string; updatedAt: string };
type Record = { schema: 1; lessonId: string; current: Draft; archives: Draft[] };
type DraftState = { record: Record; loaded: boolean; status: 'loading' | 'idle' | 'saving' | 'saved' | 'failed'; error: string | null };
function pickDraft(value: unknown): Draft {
  if (!value || typeof value !== 'object') throw new Error('invalid');
  const item = value as Draft;
  if (![item.code, item.lessonVersion, item.exerciseVersion, item.checksVersion, item.updatedAt].every(value => typeof value === 'string')) throw new Error('invalid');
  return { code: item.code, lessonVersion: item.lessonVersion, exerciseVersion: item.exerciseVersion, checksVersion: item.checksVersion, updatedAt: item.updatedAt };
}
function readRecord(raw: string, lessonId: string): Record {
  const item = JSON.parse(raw);
  if (item.schema !== 1 || item.lessonId !== lessonId || !Array.isArray(item.archives)) throw new Error('invalid');
  return { schema: 1, lessonId, current: pickDraft(item.current), archives: item.archives.map(pickDraft) };
}
function starter(lesson: Lesson): Draft { return { code: lesson.exercise?.starter ?? '', lessonVersion: lesson.version, exerciseVersion: lesson.exercise?.version ?? '', checksVersion: lesson.exercise?.checksVersion ?? '', updatedAt: '' }; }
function serialize(record: Record) { return { schema: 1, lessonId: record.lessonId, current: pickDraft(record.current), archives: record.archives.map(pickDraft) }; }

export function useLessonDraft(lesson: Lesson) {
  const key = `agent-lab:draft:v1:${lesson.id}`;
  const [state, setState] = useState<DraftState>(() => ({ record: { schema: 1, lessonId: lesson.id, current: { ...starter(lesson), updatedAt: '' }, archives: [] }, loaded: false, status: 'loading', error: null }));
  const current = useRef(state);
  const dirty = useRef(false);
  const readable = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitState = useCallback((next: DraftState) => { current.current = next; setState(next); }, []);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!current.current.loaded) return true;
    if (!readable.current) return false;
    if (!dirty.current) return current.current.status !== 'failed';
    try {
      localStorage.setItem(key, JSON.stringify(serialize(current.current.record)));
      dirty.current = false; commitState({ ...current.current, status: 'saved', error: null }); return true;
    } catch {
      commitState({ ...current.current, status: 'failed', error: '草稿保存失败：浏览器存储不可用或容量不足。当前代码仍可编辑，请导出备份。' }); return false;
    }
  }, [key, commitState]);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active || current.current.loaded) return;
      try {
        const raw = localStorage.getItem(key);
        const record = raw ? readRecord(raw, lesson.id) : current.current.record;
        readable.current = true;
        commitState({ record, loaded: true, status: raw ? 'saved' : 'idle', error: null });
      } catch {
        commitState({ ...current.current, loaded: true, status: 'failed', error: '草稿无法读取或数据已损坏。原记录未被覆盖；可继续编辑并导出备份，修复存储后刷新重试。' });
      }
    });
    const href = new URL(`/lessons/${lesson.id}`, window.location.origin).href;
    let historyState = window.history.state;
    // The router updates history after child effects during a client transition.
    queueMicrotask(() => { if (active && window.location.href === href) historyState = window.history.state; });
    const mayLeave = () => flush() || window.confirm('草稿尚未保存。建议取消离开并导出备份；仍要离开吗？');
    const request = (event: Event) => { if (!mayLeave()) event.preventDefault(); };
    const unload = (event: BeforeUnloadEvent) => { if (!flush()) { event.preventDefault(); event.returnValue = ''; } };
    // The root beforeInteractive bridge runs before Next can hide this Activity.
    const back = (event: Event) => {
      if (window.location.href === href) return;
      if (!mayLeave()) { event.preventDefault(); window.history.pushState(historyState, '', href); return; }
      window.dispatchEvent(new Event('course-before-navigation'));
    };
    const hidden = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('course-navigation-request', request);
    window.addEventListener('beforeunload', unload);
    window.addEventListener('course-history-navigation-request', back);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      active = false; flush();
      window.removeEventListener('course-navigation-request', request);
      window.removeEventListener('beforeunload', unload);
      window.removeEventListener('course-history-navigation-request', back);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [key, lesson.id, commitState, flush]);
  const edit = useCallback((code: string) => {
    if (!current.current.loaded || code === current.current.record.current.code) return;
    const record = { ...current.current.record, current: { ...current.current.record.current, code, updatedAt: new Date().toISOString() } };
    dirty.current = true;
    commitState({ ...current.current, record, status: readable.current ? 'saving' : 'failed' });
    clearTimeout(timer.current); timer.current = setTimeout(flush, 450);
  }, [commitState, flush]);
  function replace(code: string) {
    if (!current.current.loaded) return false;
    const old = current.current.record.current;
    const next = { ...starter(lesson), code, updatedAt: new Date().toISOString() };
    const changedVersion = old.lessonVersion !== next.lessonVersion || old.exerciseVersion !== next.exerciseVersion || old.checksVersion !== next.checksVersion;
    if (changedVersion) {
      if (!window.confirm('使用当前版本会先在此浏览器归档原稿，再替换代码。原稿仍可查看和导出。确定继续？')) return false;
      clearTimeout(timer.current);
      const record = { ...current.current.record, current: next, archives: [...current.current.record.archives, old] };
      try {
        if (!readable.current) throw new Error('unreadable');
        // One atomic storage write preserves the original before changing the active editor.
        localStorage.setItem(key, JSON.stringify(serialize(record)));
        dirty.current = false; commitState({ record, loaded: true, status: 'saved', error: null }); return true;
      } catch { commitState({ ...current.current, status: 'failed', error: '版本切换失败：无法可靠归档原稿。仍保留原代码，请导出备份并恢复浏览器存储后重试。' }); return false; }
    }
    dirty.current = true; commitState({ ...current.current, record: { ...current.current.record, current: next }, status: readable.current ? 'saving' : 'failed' });
    clearTimeout(timer.current); timer.current = setTimeout(flush, 450); return true;
  }
  function exportDraft(draft = state.record.current) {
    downloadLearningFile({ schema: 1, lessonId: lesson.id, lessonTitle: lesson.title, ...pickDraft(draft) }, `agent-lab-${lesson.id}-v${draft.exerciseVersion || draft.lessonVersion}.json`);
  }
  const old = state.record.current;
  const versionChanged = old.lessonVersion !== lesson.version || old.exerciseVersion !== (lesson.exercise?.version ?? '') || old.checksVersion !== (lesson.exercise?.checksVersion ?? '');
  return { ...state, code: state.record.current.code, edit, replace, exportDraft, retry: flush, versionChanged };
}
