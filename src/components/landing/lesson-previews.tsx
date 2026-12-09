import type { ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import { highlightJson, pendingLineHtml } from '@/components/lessons/highlight';
import { cn } from '@/lib/utils';

// 首页用到的几块静态示意，数据取自 1.3 课在模拟模型下的一次真实运行。
const WEATHER = { city: '杭州', temp: 18, condition: '小雨', updatedAt: '2026-12-06 08:00' };
const CALL = { type: 'function_call', call_id: 'call_1k7', name: 'get_weather', arguments: JSON.stringify({ city: '杭州' }) };
const ANSWER = '杭州现在小雨，18°C，出门注意天气变化。';

const panel = 'overflow-hidden rounded-xl border bg-background';

/** 第一步：起点代码的输出，用户拿到的是原始数据。 */
export function StarterOutput() {
  return (
    <div className={panel}>
      <div className="border-b bg-bg-canvas px-3 py-2 text-xs text-muted-foreground">输出 · 起点代码</div>
      <pre className="overflow-x-auto px-3 py-3 font-mono text-[12px] leading-5 whitespace-pre-wrap break-all" dangerouslySetInnerHTML={{ __html: highlightJson(JSON.stringify(WEATHER)) }} />
    </div>
  );
}

/** 第二步：敲错的字符标红，后面还是灰色占位。 */
export function TypingLine() {
  const mark = { text: '    output: JSON.stringify(result),', free: false };
  const { html } = pendingLineHtml('    output: JSON.stringify(resutl', mark, true);
  return (
    <div className={panel}>
      <pre className="overflow-x-auto py-3 font-mono text-[12px] leading-5">
        <Line n={35} html={'<span class="text-muted-foreground italic">  // 2. 再放一条工具结果，call_id 要和调用对上</span>'} />
        {['  input.push({', '    type: "function_call_output",', '    call_id: call.call_id,'].map((text, i) => (
          <Line key={text} n={36 + i} html={pendingLineHtml(text, { text, free: false }, true).html} done />
        ))}
        <Line n={39} html={html} wrong />
      </pre>
    </div>
  );
}

function Line({ n, html, done, wrong }: { n: number; html: string; done?: boolean; wrong?: boolean }) {
  return (
    <span className={cn('flex pr-3', wrong && 'bg-primary-soft')}>
      <span className={cn('w-9 flex-none pr-2.5 text-right text-muted-foreground/60 select-none', done && 'text-role-agent', wrong && 'font-semibold text-destructive')}>{n}</span>
      <span dangerouslySetInnerHTML={{ __html: html }} />
    </span>
  );
}

/** 第三步：提交后的检查，只展开第一条失败。 */
export function CheckList() {
  return (
    <ol className={cn(panel, 'divide-y text-[12.5px]')}>
      <li className="flex items-start gap-2 px-3 py-2.5">
        <CheckIcon className="mt-0.5 size-3.5 flex-none text-role-agent" />拿到工具结果后又请求了一次模型
      </li>
      <li className="px-3 py-2.5">
        <div className="flex items-start gap-2"><XIcon className="mt-0.5 size-3.5 flex-none text-destructive" />第二次请求里有工具结果，call_id 对得上</div>
        <p className="mt-1.5 ml-5.5 rounded-md bg-destructive/8 px-2 py-1.5 font-mono text-[11.5px] leading-relaxed text-destructive">call_id 是 &quot;call_1&quot;，模型那条调用的 call_id 是 &quot;call_1k7&quot;。</p>
      </li>
      {['返回的是模型的回答', '换一个城市也能答对'].map((label) => (
        <li key={label} className="flex items-start gap-2 px-3 py-2.5 text-muted-foreground">
          <span className="mt-1.5 size-1.5 flex-none rounded-full bg-border ml-1 mr-1" />
          <span className="min-w-0 flex-1">{label}</span>
          <span className="text-[11.5px]">先解决上面那条</span>
        </li>
      ))}
    </ol>
  );
}

/** 执行轨迹：两轮模型请求夹着一次工具调用，第 2 轮展开 input。 */
export function TracePreview() {
  const input = [
    { item: { role: 'user', content: '杭州今天天气怎么样？' }, added: false },
    { item: CALL, added: true },
    { item: { type: 'function_call_output', call_id: CALL.call_id, output: JSON.stringify(WEATHER) }, added: true },
  ];
  return (
    <div className={cn(panel, 'text-[12.5px]')}>
      <div className="flex items-center gap-4 border-b bg-bg-canvas px-3 text-xs">
        <span className="py-2 text-muted-foreground">输出</span>
        <span className="-mb-px border-b-2 border-primary py-2 font-medium text-foreground">轨迹</span>
        <span className="py-2 text-muted-foreground">检查</span>
      </div>
      <ol className="divide-y">
        <TraceRow n={1} kind="模型" summary={<>input 1 项 → 请求工具 <code className="font-mono">get_weather({CALL.arguments})</code></>} />
        <TraceRow kind="工具" summary={<><code className="font-mono">getWeather</code> → <span className="font-mono text-muted-foreground">temp 18 · 小雨</span></>} tool />
        <li>
          <TraceHead n={2} kind="模型" summary={<>input 3 项 <span className="text-role-agent">+2</span> → 回复文字</>} open />
          <div className="space-y-1 border-t border-dashed bg-code-surface/60 px-3 py-3">
            <div className="mb-1.5 text-[11.5px] text-muted-foreground">发给模型的 input</div>
            {input.map(({ item, added }, i) => (
              <div key={i} className={cn('flex gap-2 rounded-md border-l-2 py-1 pr-2 pl-2', added ? 'border-role-agent bg-role-agent-soft' : 'border-transparent')}>
                <span className={cn('w-3 flex-none font-mono text-[11.5px]', added ? 'text-role-agent' : 'text-muted-foreground/60')}>{added ? '+' : i}</span>
                <pre className="min-w-0 flex-1 font-mono text-[11.5px] leading-[18px] whitespace-pre-wrap break-all" dangerouslySetInnerHTML={{ __html: highlightJson(JSON.stringify(item)) }} />
              </div>
            ))}
            <div className="mt-2.5 mb-1.5 text-[11.5px] text-muted-foreground">模型返回</div>
            <div className="rounded-md bg-background px-2.5 py-1.5 ring-1 ring-border">{ANSWER}</div>
          </div>
        </li>
      </ol>
    </div>
  );
}

function TraceHead({ n, kind, summary, tool, open }: { n?: number; kind: string; summary: ReactNode; tool?: boolean; open?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-2.5">
      <span className={cn('w-14 flex-none rounded px-1.5 py-0.5 text-center text-[11px] whitespace-nowrap', tool ? 'bg-role-agent-soft text-role-agent' : 'bg-role-builder-soft text-role-builder')}>
        {n ? `${kind} #${n}` : kind}
      </span>
      <span className="min-w-0 flex-1 truncate">{summary}</span>
      {open ? <ChevronDownIcon aria-hidden className="size-3.5 text-muted-foreground" /> : <ChevronRightIcon aria-hidden className="size-3.5 text-muted-foreground" />}
    </div>
  );
}

function TraceRow(props: { n?: number; kind: string; summary: ReactNode; tool?: boolean }) {
  return <li><TraceHead {...props} /></li>;
}
