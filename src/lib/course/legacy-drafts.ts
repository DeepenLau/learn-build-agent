export type LegacyDraft = { code: string; lessonVersion: string; exerciseVersion: string; checksVersion: string; updatedAt: string };
export type LegacyDraftRecord = { schema: 1; lessonId: string; current: LegacyDraft; archives: LegacyDraft[] };

export function pickLegacyDraft(value: unknown): LegacyDraft {
  if (!value || typeof value !== 'object') throw new Error('invalid');
  const item = value as LegacyDraft;
  if (![item.code, item.lessonVersion, item.exerciseVersion, item.checksVersion, item.updatedAt].every(value => typeof value === 'string')) throw new Error('invalid');
  return { code: item.code, lessonVersion: item.lessonVersion, exerciseVersion: item.exerciseVersion, checksVersion: item.checksVersion, updatedAt: item.updatedAt };
}

export function readLegacyDraftRecord(raw: string, lessonId: string): LegacyDraftRecord {
  const item = JSON.parse(raw);
  if (!item || item.schema !== 1 || item.lessonId !== lessonId || !Array.isArray(item.archives)) throw new Error('invalid');
  return { schema: 1, lessonId, current: pickLegacyDraft(item.current), archives: item.archives.map(pickLegacyDraft) };
}

export type LegacyDraftArchive =
  | { status: 'missing' }
  | { status: 'ready'; raw: string; record: LegacyDraftRecord }
  | { status: 'failed'; raw: string | null };

export function readLegacyDraftArchive(lessonId: string, storage: Pick<Storage, 'getItem'>): LegacyDraftArchive {
  let raw: string | null = null;
  try {
    raw = storage.getItem(`agent-lab:draft:v1:${lessonId}`);
    return raw === null ? { status: 'missing' } : { status: 'ready', raw, record: readLegacyDraftRecord(raw, lessonId) };
  } catch { return { status: 'failed', raw }; }
}
