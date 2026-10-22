'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ContextStore } from '@/lib/project-course/context-store';

const Context = createContext<ContextStore | null>(null);
export function ProjectContextProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new ContextStore(() => window.localStorage));
  useEffect(() => { store.load(); }, [store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useProjectConversations() {
  const store = useContext(Context);
  if (!store) throw new Error('会话上下文缺失');
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...state, store };
}
