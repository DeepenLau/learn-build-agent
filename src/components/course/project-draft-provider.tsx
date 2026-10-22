'use client';

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { createBrowserRecordStorage } from '@/lib/project-course/record-storage';
import { ProjectDraftStore, type ProjectBase } from '@/lib/project-course/drafts';

const ProjectDraftContext = createContext<ProjectDraftStore | null>(null);
const projectPath = (path: string) => /^\/project(?:\/|$)/.test(path);

export function ProjectDraftProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => { const storage=createBrowserRecordStorage(); return new ProjectDraftStore(() => storage); });
  const pathname = usePathname();
  const previous = useRef<{ href: string; state: unknown } | null>(null);
  useEffect(() => { previous.current = { href: location.href, state: history.state }; }, [pathname]);
  useEffect(() => {
    const isSaved = () => { const state=store.getSnapshot(); return !state.record || state.status==='saved'; };
    const mayLeave = () => { if(isSaved())return true; void store.flush(); return window.confirm('工程尚未确认保存。取消离开可等待保存或导出备份；仍要离开吗？'); };
    const navigate = (event: Event) => {
      const destination = (event as CustomEvent<{ destination?: string }>).detail?.destination;
      if (destination && projectPath(new URL(destination, location.href).pathname)) { void store.flush(); return; }
      if (!mayLeave()) event.preventDefault();
    };
    const back = (event: Event) => {
      if (projectPath(location.pathname)) { void store.flush(); return; }
      if (!mayLeave() && previous.current) { event.preventDefault(); history.pushState(previous.current.state, '', previous.current.href); }
    };
    const unload = (event: BeforeUnloadEvent) => { if (!isSaved()) { void store.flush(); event.preventDefault(); event.returnValue = ''; } };
    const hidden = () => { if (document.visibilityState === 'hidden') void store.flush(); };
    window.addEventListener('course-navigation-request', navigate);
    window.addEventListener('course-history-navigation-request', back);
    window.addEventListener('beforeunload', unload);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      void store.flush(); window.removeEventListener('course-navigation-request', navigate); window.removeEventListener('course-history-navigation-request', back);
      window.removeEventListener('beforeunload', unload); document.removeEventListener('visibilitychange', hidden);
    };
  }, [store]);
  return <ProjectDraftContext value={store}>{children}</ProjectDraftContext>;
}

export function useProjectDraft(initial: ProjectBase) {
  const store = useContext(ProjectDraftContext);
  if (!store) throw new Error('工程草稿上下文缺失');
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  useEffect(() => { void store.load(initial); }, [store, initial]);
  return { ...state, store };
}
