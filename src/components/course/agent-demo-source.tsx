'use client';

import { CodeSnippet } from './code-snippet';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DemoSource } from '@/lib/agent-demo/sources';

export function AgentDemoSource({ sources }: { sources: DemoSource[] }) {
  const [selected, setSelected] = useState(sources[0].id);
  const [copyState, setCopyState] = useState<{ id: string; status: 'copied' | 'failed' }>();
  const source = sources.find(file => file.id === selected) ?? sources[0];
  const status = copyState?.id === source.id ? copyState.status : undefined;
  async function copy() {
    try {
      await navigator.clipboard.writeText(source.code);
      setCopyState({ id: source.id, status: 'copied' });
    } catch { setCopyState({ id: source.id, status: 'failed' }); }
  }
  return <section className="demo-source" aria-label="成品体验源码">
    <div className="demo-source-heading">
      <p>这里是成品体验的只读源码，使用课程网页提供的执行器和模型配置。本节先观察运行过程，后续章节会逐步讲解。</p>
      <div className="demo-source-toolbar">
        <label htmlFor="demo-source-file">查看文件</label>
        <select id="demo-source-file" value={source.id} onChange={event => { setSelected(event.target.value); setCopyState(undefined); }}>{sources.map(file => <option key={file.id} value={file.id}>{file.title}</option>)}</select>
        <Button variant="outline" size="sm" onClick={() => void copy()}>{status === 'copied' ? <Check size={14} /> : <Copy size={14} />}{status === 'copied' ? '已复制' : '复制代码'}</Button>
      </div>
      <p className="demo-source-description">{source.description}</p>
      <p className="demo-source-path">{source.path}</p>
      <span className="sr-only" role="status">{status === 'copied' ? '当前文件代码已复制' : ''}</span>
      {status === 'failed' && <p role="status">复制失败，请选中下方代码后手动复制。</p>}
    </div>
    <pre key={source.id} tabIndex={0} aria-label={`${source.title}源码`}><CodeSnippet code={source.code} /></pre>
  </section>;
}
