import { AlignLeftIcon, ArrowLeftIcon, ArrowRightIcon, ArrowUpRightIcon, BookOpenIcon, BotIcon, CheckIcon, EyeIcon, KeyboardIcon, KeyRoundIcon, PlayIcon, RotateCcwIcon, SendIcon, UserIcon, WrenchIcon } from 'lucide-react';
import { highlightJson, highlightLines, pendingLineHtml } from '@/components/lessons/highlight';
import { lessonOrder, lessons } from '@/lib/lessons/curriculum';
import { parsePractice } from '@/lib/lessons/practice';

// 首页上的课时页：照着真实课时页（lesson-workspace.tsx、code-editor.tsx、result-panel.tsx、trace-flow.tsx）
// 的结构和文案画的静态界面，内容全部取自 1.3 课（tool-result）。颜色用课时页自己的变量，在 public/site.css
// 的 .lx 里定义，跟着系统深浅色走，所以这里看到的就是打开课时页时的样子。
// 代码着色直接用课时页编辑器的 highlightLines / pendingLineHtml，它们输出的 Tailwind 类名在 .lx 里映射成同一组颜色。

const LESSON = lessons['tool-result'];
const WEATHER = { city: '杭州', temp: 18, condition: '小雨', updatedAt: '2026-12-06 08:00' };
const CALL = { type: 'function_call', call_id: 'call_1k7', name: 'get_weather', arguments: JSON.stringify({ city: '杭州' }) };
const ANSWER = '杭州现在小雨，18°C（数据更新于 08:00）。';

const ICON = { size: 14, strokeWidth: 2, 'aria-hidden': true } as const;

/** 顶栏的课时进度点：1.3 之前的都通过了，当前这一课带外圈，换章处空一点。 */
function ProgressDots() {
  const at = lessonOrder.indexOf(LESSON.id);
  return (
    <span className="lx-dots">
      {lessonOrder.map((id, i) => (
        <i key={id} className={`${i < at ? 'is-done' : ''}${i === at ? ' is-on' : ''}${i > 0 && lessons[id].chapter !== lessons[lessonOrder[i - 1]].chapter ? ' is-gap' : ''}`} />
      ))}
    </span>
  );
}

function TopBar() {
  return (
    <div className="lx-top">
      <span className="lx-brand">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" /></svg>Agent Lab
      </span>
      <span className="lx-crumb">{LESSON.chapter} / <b>{LESSON.num} {LESSON.title}</b></span>
      <ProgressDots />
      <span className="lx-switch"><i />真实模型<KeyRoundIcon {...ICON} size={13} /></span>
      <span className="lx-btn lx-btn--ghost lx-btn--sm"><ArrowLeftIcon {...ICON} />上一课</span>
      <span className="lx-btn lx-btn--sm lx-btn--outline">下一课<ArrowRightIcon {...ICON} /></span>
      <span className="lx-btn lx-btn--ghost lx-btn--sm"><BookOpenIcon {...ICON} />目录</span>
    </div>
  );
}

function LessonText({ passed }: { passed: boolean }) {
  // 提交后的样子只留课文顶部和「通过了」卡片，正文和要做的事在真实页面里要往上滚才看得到；文字用 div，不用 p（套件片段的约定）
  return (
    <div className="lx-lesson">
      <div className="lx-lesson__chapter">{LESSON.chapter} · {LESSON.num}</div>
      <div className="lx-lesson__title">{LESSON.title}</div>
      <div className="lx-goal">{LESSON.goal}</div>
      {passed ? (
        <div className="lx-done">
          <div className="lx-done__title">通过了</div>
          <div>{LESSON.after}</div>
          <div className="lx-done__next">再试试：{LESSON.tryNext}</div>
          <span className="lx-btn lx-btn--sm">下一课<ArrowRightIcon {...ICON} /></span>
        </div>
      ) : (
        <>
          {LESSON.body.map((html, i) => <div key={i} className="lx-p" dangerouslySetInnerHTML={{ __html: html }} />)}
          <div className="lx-lesson__h">要做的事</div>
          <ol>{LESSON.task.map((html, i) => <li key={i} dangerouslySetInnerHTML={{ __html: html }} />)}</ol>
          <div className="lx-details">这一课可以直接用的函数</div>
          <div className="lx-hint">要个提示（0/{LESSON.hints.length}）</div>
        </>
      )}
    </div>
  );
}

/**
 * 编辑器里的一段代码。typing：待写的行先是灰色占位，[data-step] 的那层是敲好的样子，
 * 外层的 data-ly-steps（public/assets/layout/layout.js）让它们一行行出现；passed：全部敲完。
 */
function Code({ from, typing, rows }: { from: string; typing: boolean; rows?: number }) {
  const source = LESSON.practice.split('\n').map((l) => (l.startsWith('@@') ? l.slice(2) : l));
  const { pending } = parsePractice(LESSON.practice);
  const a = source.findIndex((l) => l.includes(from));
  const b = source.findIndex((l, i) => i > a && l === '}');
  const lit = highlightLines(source.join('\n'));
  let k = 0;
  return (
    <pre className="lx-code">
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

/** 文件栏右边的进度：敲到第几行由 CSS 计数器数出来，进度条的宽度按 data-k 算好写在 <style> 里。 */
function FileBar({ typing, total }: { typing: boolean; total: number }) {
  return (
    <div className="lx-file">
      <span className="lx-file__name">{LESSON.file}</span>
      <span className="lx-file__right">
        {typing && <span className="lx-prog" data-total={total} />}
        <span className="lx-prog-done">写完了，点「提交」检查</span>
        <span className="lx-bar"><i /></span>
        <span className="lx-btn lx-btn--ghost lx-btn--xs">隐藏灰色提示</span>
        <KeyboardIcon {...ICON} />
      </span>
    </div>
  );
}

function Toolbar({ status }: { status: string }) {
  return (
    <div className="lx-tools">
      <span className="lx-btn lx-btn--outline"><PlayIcon {...ICON} />运行<kbd>⌘↵</kbd></span>
      <span className="lx-btn"><SendIcon {...ICON} />提交<kbd>⌘⇧↵</kbd></span>
      <span className="lx-tools__status">{status}</span>
      <span className="lx-btn lx-btn--ghost"><PlayIcon {...ICON} />运行起点代码</span>
      <span className="lx-btn lx-btn--ghost lx-wide"><EyeIcon {...ICON} />看起点</span>
      <span className="lx-btn lx-btn--ghost lx-wide"><AlignLeftIcon {...ICON} />格式化</span>
      <span className="lx-btn lx-btn--ghost lx-wide"><RotateCcwIcon {...ICON} />重置</span>
    </div>
  );
}

function Tabs({ on, checked = true }: { on: '输出' | '轨迹' | '检查'; checked?: boolean }) {
  return (
    <div className="lx-tabs">
      {(['输出', '轨迹', '检查'] as const).map((t) => (
        <span key={t} className={t === on ? 'is-on' : undefined}>{t}{t === '检查' && checked && <em>{LESSON.checks.length}/{LESSON.checks.length}</em>}</span>
      ))}
    </div>
  );
}

function Checks() {
  return (
    <div className="lx-checks">
      <div className="lx-checks__all">全部通过</div>
      {LESSON.checks.map((c) => <div key={c.label} className="lx-checks__row"><CheckIcon {...ICON} />{c.label}</div>)}
    </div>
  );
}

/** 完整的课时页窗口。typing：首屏用，照着灰色代码一行行敲；passed：提交后，检查全部通过。 */
export function LessonWindow({ state, className = '' }: { state: 'typing' | 'passed'; className?: string }) {
  const typing = state === 'typing';
  const total = parsePractice(LESSON.practice).pending.filter(Boolean).length;
  // 敲到第 k 行时进度条的宽度；后面的规则覆盖前面的，所以最后一条成立的就是当前进度
  const css = typing
    ? Array.from({ length: total }, (_, i) => `.lx-win--typing:has([data-k="${i + 1}"]:not(.is-off)) .lx-bar>i{width:${((i + 1) / total) * 100}%}`).join('') +
      `.lx-win--typing:has([data-k="${total}"]:not(.is-off)) .lx-file{--lx-prog:none;--lx-prog-done:inline;--lx-bar:var(--lx-agent)}`
    : '';
  return (
    <div className={`ui ui-lx lx lx-win lx-win--${state} ${className}`} aria-hidden="true" data-ly-steps={typing ? '420' : undefined} data-ly-hold={typing ? '2200' : undefined}>
      {typing && <style>{css}</style>}
      <TopBar />
      <div className="lx-body">
        <LessonText passed={!typing} />
        <div className="lx-main">
          <div className="lx-editor">
            <Code from="// 1. 把模型发出的调用" typing={typing} rows={typing ? undefined : 7} />
            <FileBar typing={typing} total={total} />
          </div>
          <Toolbar status={typing ? '运行不计次数，可以先跑跑看' : ''} />
          {typing ? <><Tabs on="输出" checked={false} /><div className="lx-empty">这里显示 console.log 的内容。</div></> : <><Tabs on="检查" /><Checks /></>}
        </div>
      </div>
    </div>
  );
}

/** 结果区的「输出」页签：起点代码跑出来，用户拿到的是一串 JSON。 */
export function OutputCard() {
  return (
    <div className="ui ui-lx lx lx-card">
      <Tabs on="输出" checked={false} />
      <div className="lx-out">
        <div className="lx-out__label">运行起点代码</div>
        <pre className="lx-json" dangerouslySetInnerHTML={{ __html: highlightJson(JSON.stringify(WEATHER)) }} />
      </div>
    </div>
  );
}

/** 编辑器里正在敲的一段：前几行敲对了，这一行敲错了两个字，后面还是灰字。 */
export function TypingCard() {
  const source = LESSON.practice.split('\n').map((l) => (l.startsWith('@@') ? l.slice(2) : l));
  const { pending } = parsePractice(LESSON.practice);
  const a = source.findIndex((l) => l.includes('// 2. 再放一条工具结果'));
  const lit = highlightLines(source.join('\n'));
  const wrongAt = a + 4;
  return (
    <div className="ui ui-lx lx lx-card">
      <div className="lx-file"><span className="lx-file__name">{LESSON.file}</span></div>
      <pre className="lx-code">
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
export function ChecksCard() {
  const [first, second, ...rest] = LESSON.checks;
  return (
    <div className="ui ui-lx lx lx-card">
      <Tabs on="检查" checked={false} />
      <div className="lx-checks">
        <div className="lx-checks__all is-bad">通过 1 项，没通过 1 项</div>
        <div className="lx-checks__row"><CheckIcon {...ICON} />{first.label}</div>
        <div className="lx-checks__row is-bad"><span className="lx-x" />{second.label}</div>
        <p className="lx-checks__why">call_id 是 &quot;call_1&quot;，模型那条调用的 call_id 是 &quot;call_1k7&quot;。</p>
        {rest.map((c) => <div key={c.label} className="lx-checks__row is-wait"><span className="lx-o" />{c.label}</div>)}
      </div>
    </div>
  );
}

/** 「轨迹」页签：用户、两轮模型夹着一次工具调用，第 2 轮的原始请求展开，新增的两项带底色。 */
export function TraceCard() {
  const input = [{ role: 'user', content: '杭州今天天气怎么样？' }, CALL, { type: 'function_call_output', call_id: CALL.call_id, output: JSON.stringify(WEATHER) }];
  const json = (v: unknown) => highlightJson('  ' + JSON.stringify(v));
  return (
    <div className="ui ui-lx lx lx-card lx-trace">
      <Tabs on="轨迹" />
      <div className="lx-trace__sum">请求模型 2 次 · 工具调用 1 次<span className="lx-chip">1 get_weather</span>→<span className="lx-chip lx-chip--ok">2 回答</span></div>
      <div className="lx-flow">
        <div className="lx-node"><span className="lx-node__dot"><UserIcon {...ICON} size={12} /></span><div><b>用户</b><p>杭州今天天气怎么样？</p></div></div>
        <div className="lx-node"><span className="lx-node__dot is-model"><BotIcon {...ICON} size={12} /></span><div>
          <b>第 1 轮 · 模型</b><span className="lx-meta">input 1 项 · 约 3 token</span><span className="lx-link">原始请求</span>
          <div className="lx-tool">
            <div className="lx-tool__head"><WrenchIcon {...ICON} size={12} /><code>get_weather</code>杭州</div>
            <div className="lx-tool__row"><span>结果</span><code>{JSON.stringify(WEATHER)}</code></div>
            <div className="lx-tool__back">↳ 交回模型，第 2 轮能看到</div>
          </div>
        </div></div>
        <div className="lx-node"><span className="lx-node__dot is-ok"><BotIcon {...ICON} size={12} /></span><div>
          <b>第 2 轮 · 模型</b><span className="lx-meta">input 3 项 · 约 24 token · 新增 2</span><span className="lx-link">收起原始请求</span>
          <div className="lx-raw">
            <div className="lx-raw__head"><span className="lx-raw__in"><ArrowUpRightIcon {...ICON} size={12} /></span>发给模型<code>input</code><span className="lx-raw__meta">3 项<i />新增 2 项</span></div>
            <pre>[{input.map((item, i) => <span key={i} className={i > 0 ? 'is-new' : undefined} dangerouslySetInnerHTML={{ __html: json(item) + (i < input.length - 1 ? ',' : '') }} />)}]</pre>
          </div>
          <div className="lx-answer">{ANSWER}</div>
        </div></div>
      </div>
    </div>
  );
}
