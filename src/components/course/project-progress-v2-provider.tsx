'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { LessonConversationStore } from '@/lib/project-course/conversation-store';
import {
  emptyLegacyRecordsProbe,
  probeBrowserLegacyRecords,
  type LegacyRecordsProbeResult,
} from '@/lib/project-course/legacy-records-probe';
import {
  ProjectProgressV2Store,
  summarizeProjectProgress,
  type LessonProgressStatus,
  type ProjectLessonProgressMeta,
  type ProjectProgressSummary,
} from '@/lib/project-course/progress-v2';
import { createBrowserRecordStorage } from '@/lib/project-course/record-storage';

interface RootLearningContextValue {
  lessonsMeta: readonly ProjectLessonProgressMeta[];
  progressStore: ProjectProgressV2Store;
  conversationStore: LessonConversationStore;
  legacyProbeLoaded: boolean;
  legacyProbe: LegacyRecordsProbeResult;
  refreshLegacyProbe: () => Promise<LegacyRecordsProbeResult>;
}

const RootLearningContext = createContext<RootLearningContextValue | null>(null);

export function ProjectProgressV2Provider({
  lessonsMeta,
  children,
}: {
  lessonsMeta: readonly ProjectLessonProgressMeta[];
  children: ReactNode;
}) {
  const [stores] = useState(() => {
    const storage = createBrowserRecordStorage();
    return {
      progressStore: new ProjectProgressV2Store(() => storage, lessonsMeta),
      conversationStore: new LessonConversationStore(() => storage),
    };
  });

  const [legacyProbe, setLegacyProbe] = useState<LegacyRecordsProbeResult>(emptyLegacyRecordsProbe);
  const [legacyProbeLoaded, setLegacyProbeLoaded] = useState(false);

  const refreshLegacyProbe = useCallback(async () => {
    const result = await probeBrowserLegacyRecords();
    setLegacyProbe(result);
    setLegacyProbeLoaded(true);
    return result;
  }, []);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('agent-lab:theme:v1');
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
        if (document.documentElement.dataset.theme !== savedTheme) {
          document.documentElement.dataset.theme = savedTheme;
          window.dispatchEvent(new Event('course-theme'));
        }
      }
    } catch {
      /* ignore restricted storage */
    }

    void stores.progressStore.load();
    void stores.conversationStore.load();

    let active = true;
    void probeBrowserLegacyRecords().then(result => {
      if (!active) return;
      setLegacyProbe(result);
      setLegacyProbeLoaded(true);
    });

    const hasUnsaved = () => {
      const pState = stores.progressStore.getSnapshot();
      const cState = stores.conversationStore.getSnapshot();
      return (
        (pState.loaded && pState.status === 'saving') ||
        (cState.loaded && cState.status === 'saving')
      );
    };

    const flushAll = () => {
      if (stores.progressStore.getSnapshot().status !== 'saved') {
        void stores.progressStore.retry();
      }
      if (stores.conversationStore.getSnapshot().status !== 'saved') {
        void stores.conversationStore.retry();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && hasUnsaved()) {
        flushAll();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [stores]);

  const value = useMemo<RootLearningContextValue>(
    () => ({
      lessonsMeta,
      progressStore: stores.progressStore,
      conversationStore: stores.conversationStore,
      legacyProbeLoaded,
      legacyProbe,
      refreshLegacyProbe,
    }),
    [lessonsMeta, stores, legacyProbeLoaded, legacyProbe, refreshLegacyProbe],
  );

  return <RootLearningContext value={value}>{children}</RootLearningContext>;
}

let fallbackRootContext: RootLearningContextValue | null = null;

function getFallbackRootLearningContext(): RootLearningContextValue {
  if (!fallbackRootContext) {
    const noopStorage = { getItem: () => null, setItem: () => {} };
    const emptyProbe = emptyLegacyRecordsProbe();
    fallbackRootContext = {
      lessonsMeta: [],
      progressStore: new ProjectProgressV2Store(() => noopStorage, []),
      conversationStore: new LessonConversationStore(() => noopStorage),
      legacyProbeLoaded: false,
      legacyProbe: emptyProbe,
      refreshLegacyProbe: async () => emptyProbe,
    };
  }
  return fallbackRootContext;
}

function useRootLearningContext(): RootLearningContextValue {
  const ctx = useContext(RootLearningContext);
  return ctx ?? getFallbackRootLearningContext();
}

export function useProjectProgressV2() {
  const { progressStore, lessonsMeta } = useRootLearningContext();
  const state = useSyncExternalStore(
    progressStore.subscribe,
    progressStore.getSnapshot,
    progressStore.getServerSnapshot,
  );
  const summary: ProjectProgressSummary = useMemo(
    () => summarizeProjectProgress(lessonsMeta, state.record),
    [lessonsMeta, state.record],
  );
  const getLessonStatus = useCallback(
    (lessonId: string): LessonProgressStatus =>
      summary.statusByLessonId[lessonId] ?? 'unstarted',
    [summary],
  );
  return { ...state, summary, store: progressStore, getLessonStatus };
}

export function useLessonConversations() {
  const { conversationStore } = useRootLearningContext();
  const state = useSyncExternalStore(
    conversationStore.subscribe,
    conversationStore.getSnapshot,
    conversationStore.getServerSnapshot,
  );
  return { ...state, store: conversationStore };
}

export function useLegacyRecordsProbe() {
  const { legacyProbeLoaded, legacyProbe, refreshLegacyProbe } = useRootLearningContext();
  return { loaded: legacyProbeLoaded, probe: legacyProbe, refresh: refreshLegacyProbe };
}
