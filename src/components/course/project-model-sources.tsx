import { CodeSnippet } from './code-snippet';
import type { ModelSource } from '@/lib/models/sources';

export function ProjectModelSources({ sources }: { sources: ModelSource[] }) {
  return <section><h2>预置模型适配代码</h2><p>这些代码在可信宿主运行，只读展示。当前工程通过 adapters.model/stream 使用它们；配置中的密钥不会出现在这里。</p>{sources.map(source => <details key={source.path}><summary>{source.title}</summary><p>{source.path}</p><pre><CodeSnippet code={source.code} /></pre></details>)}</section>;
}
