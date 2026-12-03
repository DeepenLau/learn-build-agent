import { ContextStore } from './context-store';
import { createBrowserRecordStorage, type RecordStorage } from './record-storage';
import { projectDraftKey, readProjectDraftRecord, type ProjectDraft } from './drafts';
import type { ProjectSource } from '../execution/types';

export interface ExperienceStageSource { id: string; label: string; stage: string; project: ProjectSource; input?: string }
export type PersonalProjectRead =
  | { status: 'missing' }
  | { status: 'ready'; draft: ProjectDraft }
  | { status: 'failed'; originalRaw: string | null; error: string };

export async function readPersonalProject(storage: Pick<RecordStorage, 'getItem'>): Promise<PersonalProjectRead> {
  let raw: string | null = null;
  try {
    raw = await storage.getItem(projectDraftKey);
    if (raw === null) return { status: 'missing' };
    return { status: 'ready', draft: readProjectDraftRecord(JSON.parse(raw)).current };
  } catch {
    return { status: 'failed', originalRaw: raw, error: raw === null ? '个人工程暂时无法读取，请稍后重试。原记录未改动。' : '个人工程记录无法读取，原文未改动。可先导出原文后核对。' };
  }
}


export function createExperienceContext(storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage) {
  return new ContextStore(() => ({
    getItem: key => storage().getItem(key + ':experience'),
    setItem: (key, value) => storage().setItem(key + ':experience', value),
  }));
}

export function createExperienceEvaluationStorage(storage: Pick<RecordStorage, 'getItem' | 'setItem' | 'removeItem'> = createBrowserRecordStorage()) {
  return {
    getItem: (key: string) => storage.getItem(key + ':experience'),
    setItem: (key: string, value: string) => storage.setItem(key + ':experience', value),
    ...(storage.removeItem ? { removeItem: (key: string) => storage.removeItem!(key + ':experience') } : {}),
  };
}

export function resolveExperienceStage(
  stageParam: string | null | undefined,
  stages: readonly ExperienceStageSource[],
): string {
  const normalized = stageParam?.trim();
  if (!normalized || normalized.toLowerCase() === 'final') return 'final';
  const upper = normalized.toUpperCase();
  const byStage = stages.find(item => item.stage.toUpperCase() === upper);
  if (byStage) return 'stage:' + byStage.id;
  const byKey = stages.find(item => item.id === normalized || 'stage:' + item.id === normalized);
  if (byKey) return 'stage:' + byKey.id;
  return 'final';
}

export function experienceSources(finalProject: ProjectSource, stages: readonly ExperienceStageSource[], personal?: ProjectDraft) {
  return [
    { key: 'final', label: '最终成品', project: finalProject, input: '2026-10华东线上销售额' },
    ...stages.map(item => ({ key: 'stage:' + item.id, label: `${item.stage} · ${item.label}`, project: item.project, input: item.input })),
    ...(personal ? [{ key: 'personal', label: `我的工程快照 · 修订 ${personal.revision}`, project: personal.project, input: undefined }] : []),
  ];
}
