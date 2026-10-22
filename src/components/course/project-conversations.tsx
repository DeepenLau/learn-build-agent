import { Button } from '../ui/button';
import type { ContextStore } from '../../lib/project-course/context-store';
import { downloadLearningFile } from './learning-progress';

export function ProjectConversations({ state, disabled, onCreate, onSelect, onRetry }: {
  state: ReturnType<ContextStore['getSnapshot']>; disabled: boolean;
  onCreate: () => void; onSelect: (id: string) => void; onRetry: () => void;
}) {
  const record = state.record;
  const selected = record?.sessions.find(item => item.id === record.selected);
  return <section className="mx-4 my-3 rounded border p-3 text-sm" aria-label="项目会话">
    <div className="flex flex-wrap items-center gap-2">
      <label>当前会话 <select aria-label="当前会话" disabled={disabled || !record} value={record?.selected ?? ''} onChange={event => onSelect(event.target.value)}>{record?.sessions.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <Button size="sm" variant="outline" disabled={disabled || !record} onClick={onCreate}>新建空会话</Button>
      <span role="status">{state.status === 'loading' ? '读取会话中…' : state.status === 'saved' ? '会话已保存' : '会话仅在内存'} · 修订 {selected?.revision ?? 0}</span>
    </div>
    <p>会话保存完整对话轮；新建会话不改工程代码。</p>
    {state.error && <p role="alert">{state.error}</p>}
    {state.status === 'memory' && state.originalRaw === null && <Button size="sm" variant="outline" disabled={disabled} onClick={onRetry}>重试保存会话</Button>}
    {record && <details><summary>查看已保存会话内容</summary><pre className="max-h-64 overflow-auto">{JSON.stringify(selected?.state, null, 2)}</pre><p>每个会话最多 16 KB；核心按完整轮选择历史。工程包不包含这里的个人会话。</p><Button size="sm" variant="outline" onClick={() => downloadLearningFile({ ...record, ...(state.originalRaw === null ? {} : { unreadableOriginal: state.originalRaw }) }, 'project-conversations.json')}>导出会话备份</Button></details>}
  </section>;
}
