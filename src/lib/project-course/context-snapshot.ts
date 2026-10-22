import type { ConversationSnapshot } from '../execution/types';

export function readConversationSnapshot(value: unknown): ConversationSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('session_error：会话快照无效');
  const snapshot = value as ConversationSnapshot;
  if (typeof snapshot.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(snapshot.id) || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 || !Object.hasOwn(snapshot, 'state')) throw new Error('session_error：会话身份或修订无效');
  const state = JSON.stringify(snapshot.state);
  if (state === undefined || new TextEncoder().encode(state).length > 16000) throw new Error('session_error：会话内容超过 16 KB 或无法保存');
  return { id: snapshot.id, revision: snapshot.revision, state: JSON.parse(state) };
}
