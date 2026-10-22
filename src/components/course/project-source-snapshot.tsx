import { Button } from '@/components/ui/button';
import type { SourceLocation } from '@/lib/execution/types';

export function ProjectSourceSnapshot({ code, source, onReturn, returnLabel = '返回当前工程', description = '这里保留本次运行的代码，与当前工程可能不同；定位不会改动你的工程。' }: { code: string; source: SourceLocation; onReturn: () => void; returnLabel?: string; description?: string }) {
  return <div className="h-full overflow-auto p-4" aria-label="运行时源码快照">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p>启动时的 <code>{source.file}</code> · 第 {source.line} 行，第 {source.column} 列 · 只读</p><Button variant="outline" onClick={onReturn}>{returnLabel}</Button></div>
    <p className="mb-3 text-sm text-muted-foreground">{description}</p>
    <pre className="text-sm"><code>{code.split('\n').map((line, index) => <span key={index} data-source-line={index + 1} aria-current={source.line === index + 1 ? 'true' : undefined} className={`block ${source.line === index + 1 ? 'bg-accent text-accent-foreground' : ''}`}><span aria-hidden="true" className="mr-4 inline-block w-8 select-none text-right text-muted-foreground">{index + 1}</span>{line || ' '}</span>)}</code></pre>
  </div>;
}
