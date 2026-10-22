'use client';

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { ProjectDraftStore, type ProjectBase } from '@/lib/project-course/drafts';

const ProjectDraftContext = createContext<ProjectDraftStore | null>(null);
const projectPath = (path: string) => /^\/project(?:\/|$)/.test(path);

export function ProjectDraftProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new ProjectDraftStore(() => window.localStorage));
  const pathname = usePathname();
  const previous = useRef<{ href: string; state: unknown } | null>(null);
  useEffect(() => { previous.current = { href: location.href, state: history.state }; }, [pathname]);
  useEffect(() => {
    const mayLeave = () => store.flush() || window.confirm('工程尚未保存。取消离开后仍可编辑或导出备份；仍要离开吗？');
    const navigate = (event: Event) => {
      const destination = (event as CustomEvent<{ destination?: string }>).detail?.destination;
      if (destination && projectPath(new URL(destination, location.href).pathname)) { store.flush(); return; }
      if (!mayLeave()) event.preventDefault();
    };
    const back = (event: Event) => {
      if (projectPath(location.pathname)) { store.flush(); return; }
      if (!mayLeave() && previous.current) { event.preventDefault(); history.pushState(previous.current.state, '', previous.current.href); }
    };
    const unload = (event: BeforeUnloadEvent) => { if (!store.flush()) { event.preventDefault(); event.returnValue = ''; } };
    const hidden = () => { if (document.visibilityState === 'hidden') store.flush(); };
    window.addEventListener('course-navigation-request', navigate);
    window.addEventListener('course-history-navigation-request', back);
    window.addEventListener('beforeunload', unload);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      store.flush(); window.removeEventListener('course-navigation-request', navigate); window.removeEventListener('course-history-navigation-request', back);
      window.removeEventListener('beforeunload', unload); document.removeEventListener('visibilitychange', hidden);
    };
  }, [store]);
  return <ProjectDraftContext value={store}>{children}</ProjectDraftContext>;
}

export function useProjectDraft(initial: ProjectBase) {
  const store = useContext(ProjectDraftContext);
  if (!store) throw new Error('工程草稿上下文缺失');
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  useEffect(() => { store.load(initial); }, [store, initial]);
  return { ...state, store };
}
