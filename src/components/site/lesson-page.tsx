import { AlignLeftIcon, ArrowLeftIcon, ArrowRightIcon, ArrowUpRightIcon, BookOpenIcon, BotIcon, CheckIcon, EyeIcon, KeyboardIcon, KeyRoundIcon, PlayIcon, RotateCcwIcon, SendIcon, UserIcon, WrenchIcon } from 'lucide-react';
import { highlightJson, highlightLines, pendingLineHtml } from '@/components/lessons/highlight';
import type { Messages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { lessonOrder, lessons } from '@/lib/lessons/curriculum';
import { parsePractice } from '@/lib/lessons/practice';
import type { Lesson } from '@/lib/lessons/types';

// 首页上的课时页：照着真实课时页（lesson-workspace.tsx、code-editor.tsx、result-panel.tsx、trace-flow.tsx）
// 的结构和文案画的静态界面，内容全部取自 1.3 课（tool-result）。

const previewWeather = (v: Messages['site']['visuals']) => ({
  city: v.previewCity,
  temp: 18,
  condition: v.previewCondition,
  updatedAt: '2026-12-06 08:00',
});
const previewCall = (v: Messages['site']['visuals']) => ({
  type: 'function_call',
  call_id: 'call_1k7',
  name: 'get_weather',
  arguments: JSON.stringify({ city: v.previewCity }),
});

const ICON = { size: 14, strokeWidth: 2, 'aria-hidden': true } as const;

/** 顶栏的课时进度点：1.3 之前的都通过了，当前这一课带外圈，换章处空一点。 */
function ProgressDots({ lessonId }: { lessonId: string }) {
  const at = lessonOrder.indexOf(lessonId);
  return (
    <span className="lx-dots">
      {lessonOrder.map((id, i) => (
        <i key={id} className={`${i < at ? 'is-done' : ''}${i === at ? ' is-on' : ''}${i > 0 && lessons[id].chapter !== lessons[lessonOrder[i - 1]].chapter ? ' is-gap' : ''}`} />
      ))}
    </span>
  );
}

function TopBar({ lesson, messages }: { lesson: Lesson; messages: Messages }) {
  const w = messages.workspace;
  return (
    <div className="lx-top">
      <span className="lx-brand">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" /></svg>Agent Lab
      </span>
      <span className="lx-crumb">{lesson.chapter} / <b>{lesson.num} {lesson.title}</b></span>
      <ProgressDots lessonId={lesson.id} />
      <span className="lx-switch"><i />{messages.realModel.label}<KeyRoundIcon {...ICON} size={13} /></span>
      <span className="lx-btn lx-btn--ghost lx-btn--sm"><ArrowLeftIcon {...ICON} />{w.prevLesson}</span>
      <span className="lx-btn lx-btn--sm lx-btn--outline">{w.nextLesson}<ArrowRightIcon {...ICON} /></span>
      <span className="lx-btn lx-btn--ghost lx-btn--sm"><BookOpenIcon {...ICON} />{w.catalog}</span>
    </div>
  );
}

function LessonText({ lesson, messages, passed }: { lesson: Lesson; messages: Messages; passed: boolean }) {
  const w = messages.workspace;
  return (
    <div className="lx-lesson">
      <div className="lx-lesson__chapter">{lesson.chapter} · {lesson.num}</div>
      <div className="lx-lesson__title">{lesson.title}</div>
      <div className="lx-goal">{lesson.goal}</div>
      {passed ? (
        <div className="lx-done">
          <div className="lx-done__title">{w.passedHeading}</div>
          <div>{lesson.after}</div>
          <div className="lx-done__next">{w.tryNextPrefix}{lesson.tryNext}</div>
          <span className="lx-btn lx-btn--sm">{w.nextLesson}<ArrowRightIcon {...ICON} /></span>
        </div>
      ) : (
        <>
          {lesson.body.map((html, i) => <div key={i} className="lx-p" dangerouslySetInnerHTML={{ __html: html }} />)}
          <div className="lx-lesson__h">{w.taskHeading}</div>
          <ol>{lesson.task.map((html, i) => <li key={i} dangerouslySetInnerHTML={{ __html: html }} />)}</ol>
          <div className="lx-details">{w.availableFunctions}</div>
          <div className="lx-hint">{w.wantHint} (0/{lesson.hints.length})</div>
        </>
      )}
    </div>
  );
}

const BASE_SOURCE_LINES = lessons['tool-result'].practice.split('\n').map((l) => (l.startsWith('@@') ? l.slice(2) : l));

function Code({ lesson, from, typing, rows }: { lesson: Lesson; from: string; typing: boolean; rows?: number }) {
  const source = lesson.practice.split('\n').map((l) => (l.startsWith('@@') ? l.slice(2) : l));
  const { pending } = parsePractice(lesson.practice);
  // Match line index against canonical source so translated comments always slice the exact same lines
  const a = BASE_SOURCE_LINES.findIndex((l) => l.includes(from));
  const b = source.findIndex((l, i) => i > a && l === '}');
  const lit = highlightLines(source.join('\n'));
  let k = 0;
  return (
    <pre className="lx-code" dir="ltr">
      {source.slice(a, rows ? a + rows : b + 1).map((text, j) => {
        const i = a + j;
        const mark = pending[i];
        if (!mark) return <span key={i} className="lx-ln" data-n={i + 1}><span dangerouslySetInnerHTML={{ __html: lit[i] || ' ' }} /></span>;
        k++;
        if (!typing) return <span key={i} className="lx-ln is-done" data-n={i + 1}><span dangerouslySetInnerHTML={{ __html: lit[i] }} /></span>;
        const ghost = pendingLineHtml(text.match(/^\s*/)![0], mark, true).html;
        return (
          <span key={i} className="lx-ln is-todo" data-n={i + 1}>
            <span className="lx-ghost" dangerouslySetInnerHTML={{ __html: ghost }} />
            <span className="lx-typed" data-step data-k={k} dangerouslySetInnerHTML={{ __html: lit[i] }} />
          </span>
        );
      })}
    </pre>
  );
}

function FileBar({ lesson, messages, typing, total }: { lesson: Lesson; messages: Messages; typing: boolean; total: number }) {
  const w = messages.workspace;
  const v = messages.site.visuals;
  return (
    <div className="lx-file">
      <span className="lx-file__name">{lesson.file}</span>
      <span className="lx-file__right">
        {typing && <span className="lx-prog" data-total={total} data-prefix={v.previewProgPrefix} data-suffix={v.previewProgSuffix} />}
        <span className="lx-prog-done">{w.doneSubmitPrompt}</span>
        <span className="lx-bar"><i /></span>
        <span className="lx-btn lx-btn--ghost lx-btn--xs">{w.hideGhost}</span>
        <KeyboardIcon {...ICON} />
      </span>
    </div>
  );
}

function Toolbar({ messages, status }: { messages: Messages; status: string }) {
  const w = messages.workspace;
  return (
    <div className="lx-tools">
      <span className="lx-btn lx-btn--outline"><PlayIcon {...ICON} />{w.run}<kbd>⌘↵</kbd></span>
      <span className="lx-btn"><SendIcon {...ICON} />{w.submit}<kbd>⌘⇧↵</kbd></span>
      <span className="lx-tools__status">{status}</span>
      <span className="lx-btn lx-btn--ghost"><PlayIcon {...ICON} /><span className="lx-tools__lbl">{w.runStarter}</span></span>
      <span className="lx-btn lx-btn--ghost lx-wide"><EyeIcon {...ICON} /><span className="lx-tools__lbl">{w.peekStarter}</span></span>
      <span className="lx-btn lx-btn--ghost lx-wide"><AlignLeftIcon {...ICON} /><span className="lx-tools__lbl lx-tools__util">{w.format}</span></span>
      <span className="lx-btn lx-btn--ghost lx-wide"><RotateCcwIcon {...ICON} /><span className="lx-tools__lbl lx-tools__util">{w.reset}</span></span>
    </div>
  );
}

function Tabs({ lesson, messages, on, checked = true }: { lesson: Lesson; messages: Messages; on: 'output' | 'trace' | 'checks'; checked?: boolean }) {
  const r = messages.result;
  const tabs: ['output' | 'trace' | 'checks', string][] = [
    ['output', r.tabOutput],
    ['trace', r.tabTrace],
    ['checks', r.tabChecks],
  ];
  return (
    <div className="lx-tabs">
      {tabs.map(([key, label]) => (
        <span key={key} className={key === on ? 'is-on' : undefined}>
          {label}
          {key === 'checks' && checked && <em>{lesson.checks.length}/{lesson.checks.length}</em>}
        </span>
      ))}
    </div>
  );
}

function Checks({ lesson, messages }: { lesson: Lesson; messages: Messages }) {
  return (
    <div className="lx-checks">
      <div className="lx-checks__all">{messages.result.allPassed}</div>
      {lesson.checks.map((c) => <div key={c.label} className="lx-checks__row"><CheckIcon {...ICON} />{c.label}</div>)}
    </div>
  );
}

/** 完整的课时页窗口。typing：首屏用，照着灰色代码一行行敲；passed：提交后，检查全部通过。 */
export function LessonWindow({ lesson, messages, state, className = '' }: { lesson: Lesson; messages: Messages; state: 'typing' | 'passed'; className?: string }) {
  const typing = state === 'typing';
  const total = parsePractice(lesson.practice).pending.filter(Boolean).length;
  const css = typing
    ? Array.from({ length: total }, (_, i) => `.lx-win--typing:has([data-k="${i + 1}"]:not(.is-off)) .lx-bar>i{width:${((i + 1) / total) * 100}%}`).join('') +
      `.lx-win--typing:has([data-k="${total}"]:not(.is-off)) .lx-file{--lx-prog:none;--lx-prog-done:inline;--lx-bar:var(--lx-agent)}`
    : '';
  return (
    <div className={`ui ui-lx lx lx-win lx-win--${state} ${className}`} aria-hidden="true" data-ly-steps={typing ? '420' : undefined} data-ly-hold={typing ? '2200' : undefined}>
      {typing && <style>{css}</style>}
      <TopBar lesson={lesson} messages={messages} />
      <div className="lx-body">
        <LessonText lesson={lesson} messages={messages} passed={!typing} />
        <div className="lx-main">
          <div className="lx-editor">
            <Code lesson={lesson} from="// 1. 把模型发出的调用" typing={typing} rows={typing ? undefined : 7} />
            <FileBar lesson={lesson} messages={messages} typing={typing} total={total} />
          </div>
          <Toolbar messages={messages} status={typing ? messages.workspace.statusTryRun : ''} />
          {typing ? <><Tabs lesson={lesson} messages={messages} on="output" checked={false} /><div className="lx-empty">{messages.result.outputEmpty}</div></> : <><Tabs lesson={lesson} messages={messages} on="checks" /><Checks lesson={lesson} messages={messages} /></>}
        </div>
      </div>
    </div>
  );
}

/** 结果区的「输出」页签：起点代码跑出来，用户拿到的是一串 JSON。 */
export function OutputCard({ lesson, messages }: { lesson: Lesson; messages: Messages }) {
  const weather = previewWeather(messages.site.visuals);
  return (
    <div className="ui ui-lx lx lx-card">
      <Tabs lesson={lesson} messages={messages} on="output" checked={false} />
      <div className="lx-out">
        <div className="lx-out__label">{messages.workspace.runStarter}</div>
        <pre className="lx-json" dir="ltr" dangerouslySetInnerHTML={{ __html: highlightJson(JSON.stringify(weather)) }} />
      </div>
    </div>
  );
}

/** 编辑器里正在敲的一段：前几行敲对了，这一行敲错了两个字，后面还是灰字。 */
export function TypingCard({ lesson }: { lesson: Lesson }) {
  const source = lesson.practice.split('\n').map((l) => (l.startsWith('@@') ? l.slice(2) : l));
  const { pending } = parsePractice(lesson.practice);
  const a = BASE_SOURCE_LINES.findIndex((l) => l.includes('// 2. 再放一条工具结果'));
  const lit = highlightLines(source.join('\n'));
  const wrongAt = a + 4;
  return (
    <div className="ui ui-lx lx lx-card">
      <div className="lx-file"><span className="lx-file__name">{lesson.file}</span></div>
      <pre className="lx-code" dir="ltr">
        {source.slice(a, a + 6).map((text, j) => {
          const i = a + j;
          const mark = pending[i];
          if (!mark || i < wrongAt) return <span key={i} className={`lx-ln${mark ? ' is-done' : ''}`} data-n={i + 1}><span dangerouslySetInnerHTML={{ __html: lit[i] || ' ' }} /></span>;
          const typed = i === wrongAt ? '    output: JSON.stringify(restul' : text.match(/^\s*/)![0];
          const { html, wrong } = pendingLineHtml(typed, mark, true);
          return <span key={i} className={`lx-ln is-todo${wrong ? ' is-wrong' : ''}`} data-n={i + 1}><span dangerouslySetInnerHTML={{ __html: html }} /></span>;
        })}
      </pre>
    </div>
  );
}

/** 「检查」页签：第二项没过，下面写着为什么。 */
export function ChecksCard({ lesson, messages }: { lesson: Lesson; messages: Messages }) {
  const [first, second, ...rest] = lesson.checks;
  const v = messages.site.visuals;
  return (
    <div className="ui ui-lx lx lx-card">
      <Tabs lesson={lesson} messages={messages} on="checks" checked={false} />
      <div className="lx-checks">
        <div className="lx-checks__all is-bad">{v.previewChecksPartial}</div>
        <div className="lx-checks__row"><CheckIcon {...ICON} />{first.label}</div>
        <div className="lx-checks__row is-bad"><span className="lx-x" />{second.label}</div>
        <p className="lx-checks__why">{v.previewChecksWhy}</p>
        {rest.map((c) => <div key={c.label} className="lx-checks__row is-wait"><span className="lx-o" />{c.label}</div>)}
      </div>
    </div>
  );
}

/** 「轨迹」页签：用户、两轮模型夹着一次工具调用，第 2 轮的原始请求展开，新增的两项带底色。 */
export function TraceCard({ lesson, messages }: { lesson: Lesson; messages: Messages }) {
  const v = messages.site.visuals;
  const tr = messages.trace;
  const weather = previewWeather(v);
  const call = previewCall(v);
  const input = [{ role: 'user', content: v.previewUserMsg }, call, { type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(weather) }];
  const json = (val: unknown) => highlightJson('  ' + JSON.stringify(val));
  return (
    <div className="ui ui-lx lx lx-card lx-trace">
      <Tabs lesson={lesson} messages={messages} on="trace" />
      <div className="lx-trace__sum">
        {v.previewTraceSummary}
        <span className="lx-chip">1 get_weather</span>→<span className="lx-chip lx-chip--ok">2 {tr.chipAnswer}</span>
      </div>
      <div className="lx-flow">
        <div className="lx-node"><span className="lx-node__dot"><UserIcon {...ICON} size={12} /></span><div><b>{tr.user}</b><p>{v.previewUserMsg}</p></div></div>
        <div className="lx-node"><span className="lx-node__dot is-model"><BotIcon {...ICON} size={12} /></span><div>
          <b>{formatMessage(tr.roundTitle, { n: 1 })}</b><span className="lx-meta">{v.previewRound1Meta}</span><span className="lx-link">{tr.rawRequest}</span>
          <div className="lx-tool">
            <div className="lx-tool__head"><WrenchIcon {...ICON} size={12} /><code>get_weather</code>{v.previewCity}</div>
            <div className="lx-tool__row"><span>{tr.resultLabel}</span><code dir="ltr">{JSON.stringify(weather)}</code></div>
            <div className="lx-tool__back">{v.previewReturnedToModel}</div>
          </div>
        </div></div>
        <div className="lx-node"><span className="lx-node__dot is-ok"><BotIcon {...ICON} size={12} /></span><div>
          <b>{formatMessage(tr.roundTitle, { n: 2 })}</b><span className="lx-meta">{v.previewRound2Meta}</span><span className="lx-link">{tr.hideRawRequest}</span>
          <div className="lx-raw">
            <div className="lx-raw__head"><span className="lx-raw__in"><ArrowUpRightIcon {...ICON} size={12} /></span>{tr.sentToModel}<code>input</code><span className="lx-raw__meta">{formatMessage(tr.itemsCount, { count: 3 })}<i />{formatMessage(tr.addedItemsCount, { count: 2 })}</span></div>
            <pre dir="ltr">[{input.map((item, i) => <span key={i} className={i > 0 ? 'is-new' : undefined} dangerouslySetInnerHTML={{ __html: json(item) + (i < input.length - 1 ? ',' : '') }} />)}]</pre>
          </div>
          <div className="lx-answer">{v.previewAnswer}</div>
        </div></div>
      </div>
    </div>
  );
}
