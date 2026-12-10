import { highlightJson } from '@/components/lessons/highlight';
import { curriculum, lessons } from '@/lib/lessons/curriculum';
import { practiceRows, tokenLine } from './code';

// 首页上的产品界面，全部取自 1.3 课（tool-result）在模拟模型下的真实内容：练习代码、检查项、轨迹和回答。
// 类名 ui 让它们拿到套件片段的颜色变量（--u-*），其余样式在 public/site.css 的 .lab-* 里。

const LESSON = lessons['tool-result'];
const WEATHER = { city: '杭州', temp: 18, condition: '小雨', updatedAt: '2026-12-06 08:00' };
const CALL = { type: 'function_call', call_id: 'call_1k7', name: 'get_weather', arguments: JSON.stringify({ city: '杭州' }) };
const ANSWER = '杭州现在小雨，18°C，出门注意天气变化。';

const Check = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 8.4 2.6 2.6 5.4-5.8" /></svg>
);
const Cross = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 4.5 7 7m0-7-7 7" /></svg>
);

/** 编辑器：前三行灰色占位已经敲完，第四行敲到一半，后面还是灰字。 */
function EditorRows({ done, partial }: { done: number; partial: string }) {
  const rows = practiceRows('tool-result', 'const result = getWeather');
  let seen = 0;
  return (
    <pre className="lab-code">
      {rows.map((row) => {
        if (!row.pending) return <span key={row.n} className="lab-ln" data-n={row.n} dangerouslySetInnerHTML={{ __html: tokenLine(row.text) || ' ' }} />;
        seen++;
        if (seen <= done) return <span key={row.n} className="lab-ln is-done" data-n={row.n} dangerouslySetInnerHTML={{ __html: tokenLine(row.text) }} />;
        const typed = seen === done + 1 ? partial : row.text.match(/^\s*/)![0];
        return (
          <span key={row.n} className="lab-ln is-todo" data-n={row.n}>
            <span dangerouslySetInnerHTML={{ __html: tokenLine(typed) }} />
            {seen === done + 1 && <i className="lab-caret" aria-hidden="true" />}
            <span className="lab-ghost">{row.text.slice(typed.length)}</span>
          </span>
        );
      })}
    </pre>
  );
}

export function HeroArt() {
  const total = practiceRows('tool-result', 'const result = getWeather').filter((r) => r.pending).length;
  return (
    <div className="hero__art span-6 start-7" data-fx="gradient-mesh" data-fx-seed="31" role="img" aria-label={`${LESSON.num} 课的编辑器：照着灰色占位代码敲，旁边是提交后的 4 项检查`}>
      <div className="ly-piece ly-piece--main ui lab-win" aria-hidden="true">
        <div className="lab-win__bar">
          <span className="ui-dots"><i /><i /><i /></span>
          <span className="lab-win__file">{LESSON.file}</span>
          <span className="ui-spacer" />
          <span className="lab-win__meta">照着灰色代码敲 · 3 / {total} 行</span>
        </div>
        <EditorRows done={3} partial="    call_id: call." />
        <div className="lab-win__foot">
          <span className="lab-key">运行 <kbd>⌘↵</kbd></span>
          <span className="lab-key lab-key--on">提交 <kbd>⌘⇧↵</kbd></span>
        </div>
      </div>
      <div className="ly-piece ly-piece--note ui lab-note" aria-hidden="true" data-ly-steps="700">
        <div className="lab-note__head"><b>提交 · {LESSON.checks.length} 项检查</b><span className="ui-chip ui-chip--accent" data-step data-step-at={LESSON.checks.length}>全部通过</span></div>
        {LESSON.checks.map((c) => (
          <div key={c.label} className="lab-note__line" data-step><i><Check /></i><span>{c.label}</span></div>
        ))}
      </div>
    </div>
  );
}

/** 课时列表：第 0 章和第 1 章。1.3 之前已通过，片段的循环从 1.3 起一节节写完、通过。 */
const SIDE = ['模型', '工具', '循环', '上下文'];
export function LessonListPane() {
  const rows = curriculum.slice(0, 2).flatMap((c) => c.lessons);
  return (
    <div className="ui ui-panel ui-win" data-ui="window" data-open="未开始" data-work="在写" data-done="已通过">
      <div className="ui-win__bar">
        <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="ui-win__crumb">课程目录 <i>/</i> <b>从零写一个 Agent</b></span>
        <span className="ui-spacer" />
      </div>
      <div className="ui-win__body">
        <nav className="ui-win__side" aria-hidden="true">
          <span className="ui-win__nav is-on">必修<em>39</em></span>
          <span className="ui-win__nav">选修<em>8</em></span>
          <span className="ui-win__label">章节</span>
          {SIDE.map((t, n) => <span key={t} className="ui-win__nav"><span className="ui-win__hash">{n}</span>{t}</span>)}
        </nav>
        <div className="ui-win__main">
          <div className="ui-win__cols" aria-hidden="true"><span>课时</span><span>标题</span><span>状态</span><span>时长</span></div>
          <ul className="ui-win__rows">
            {rows.map(([num, title]) => {
              const done = num < '1.3';
              return (
                <li key={num} className="ui-win__row" data-row>
                  <span className="ui-avatar lab-num" data-tone={done ? 1 : 4}>{num.split('.')[0]}</span>
                  <span className="ui-win__who">{num}</span>
                  <span className="ui-win__sub">{title}</span>
                  <span className={`ui-win__st${done ? ' is-done' : ''}`} data-st>{done ? '已通过' : '未开始'}</span>
                  <span className="ui-win__age">5 分钟</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** 打开的课时文件：runAgent 全文，这一课要写的三处依次高亮，下面写着每一处做什么。 */
export function LessonFilePane() {
  const rows = practiceRows('tool-result', 'async function runAgent');
  // 每一处要写的第一行，配上它上面那行注释（去掉编号）作为说明
  const marks = new Map<number, string>();
  rows.forEach((r, i) => {
    if (r.pending && !rows[i - 1]?.pending) marks.set(r.n, rows[i - 1].text.replace(/^\s*\/\/\s*\d+\.\s*/, ''));
  });
  const first = [...marks.keys()][0];
  return (
    <div className="ui ui-panel ui-code" data-ui="code">
      <div className="ui-code__tabs">
        <span className="ui-code__tab is-on"><i className="ui-code__lang">TS</i>{LESSON.file}</span>
        <span className="ui-code__tab"><i className="ui-code__lang">TS</i>runtime.ts</span>
        <span className="ui-spacer" />
        <span className="ui-chip ui-chip--plain ui-code__chip" data-code-chip>3 处要写</span>
      </div>
      <pre className="ui-code__pre"><code>{rows.map((r) => (
        <span key={r.n} className={`ui-code__ln${r.n === first ? ' is-mark' : ''}`} data-n={r.n} data-note={marks.has(r.n) && r.n !== first ? marks.get(r.n) : undefined} dangerouslySetInnerHTML={{ __html: (tokenLine(r.text) || ' ') + '\n' }} />
      ))}</code></pre>
      <div className="ui-code__hint" data-code-hint><span className="ui-dot" /><span data-code-text>{marks.get(first)}</span></div>
    </div>
  );
}

/** 三步卡片里的三块界面。 */
export function StarterOutput() {
  return (
    <div className="ui ui-panel lab-out">
      <div className="lab-out__head"><b>输出</b><span>起点代码</span></div>
      <p className="lab-out__cmd">{'$ runAgent("杭州今天天气怎么样？")'}</p>
      <pre className="lab-json" dangerouslySetInnerHTML={{ __html: highlightJson(JSON.stringify(WEATHER, null, 2)) }} />
      <p className="lab-out__note">用户拿到的是一串原始数据。</p>
    </div>
  );
}

export function TypingPanel() {
  const rows = practiceRows('tool-result', '// 2. 再放一条工具结果');
  return (
    <div className="ui ui-panel lab-type">
      <pre className="lab-code">
        {rows.slice(0, 9).map((row, i) => {
          if (i === 0 || i > 4) return <span key={row.n} className={`lab-ln${i > 4 && row.pending ? ' is-todo' : ''}`} data-n={row.n}>{i > 4 && row.pending ? <span className="lab-ghost">{row.text}</span> : <span dangerouslySetInnerHTML={{ __html: tokenLine(row.text) }} />}</span>;
          if (i < 4) return <span key={row.n} className="lab-ln is-done" data-n={row.n} dangerouslySetInnerHTML={{ __html: tokenLine(row.text) }} />;
          const right = '    output: JSON.stringify(res';
          return (
            <span key={row.n} className="lab-ln is-todo is-wrong" data-n={row.n}>
              <span dangerouslySetInnerHTML={{ __html: tokenLine(right) }} /><span className="lab-wrong">tul</span><i className="lab-caret" aria-hidden="true" /><span className="lab-ghost">{row.text.slice(right.length + 3)}</span>
            </span>
          );
        })}
      </pre>
    </div>
  );
}

export function ChecksPanel() {
  const [first, second, ...rest] = LESSON.checks;
  return (
    <div className="ui ui-panel lab-checks">
      <div className="lab-checks__row is-ok"><i><Check /></i><span>{first.label}</span></div>
      <div className="lab-checks__row is-bad"><i><Cross /></i><span>{second.label}</span></div>
      <p className="lab-checks__why">call_id 是 &quot;call_1&quot;，模型那条调用的 call_id 是 &quot;call_1k7&quot;。</p>
      {rest.map((c) => <div key={c.label} className="lab-checks__row is-wait"><i /><span>{c.label}</span></div>)}
    </div>
  );
}

/** 执行轨迹：两轮模型请求夹着一次工具调用，第 2 轮展开 input，标 + 的两项是这一课 push 进去的。 */
export function TracePanel() {
  const input = [
    { item: { role: 'user', content: '杭州今天天气怎么样？' }, added: false },
    { item: CALL, added: true },
    { item: { type: 'function_call_output', call_id: CALL.call_id, output: JSON.stringify(WEATHER) }, added: true },
  ];
  return (
    <div className="ui ui-panel lab-trace">
      <div className="lab-trace__tabs"><span>输出</span><span className="is-on">轨迹</span><span>检查</span></div>
      <div className="lab-trace__step"><span className="lab-tag">模型 #1</span><span>input 1 项 → 请求工具 <code>get_weather</code></span></div>
      <div className="lab-trace__step lab-trace__step--tool"><span className="lab-tag lab-tag--tool">工具</span><span><code>getWeather</code> → 18°C · 小雨</span></div>
      <div className="lab-trace__step"><span className="lab-tag">模型 #2</span><span>input 3 项 <b className="lab-plus">+2</b> → 回复文字</span></div>
      <div className="lab-trace__open">
        <p className="lab-trace__label">发给模型的 input</p>
        {input.map(({ item, added }, i) => (
          <div key={i} className={`lab-trace__item${added ? ' is-added' : ''}`}>
            <span className="lab-trace__mark">{added ? '+' : i}</span>
            <pre dangerouslySetInnerHTML={{ __html: highlightJson(JSON.stringify(item)) }} />
          </div>
        ))}
        <p className="lab-trace__label">模型返回</p>
        <div className="lab-trace__answer">{ANSWER}</div>
      </div>
    </div>
  );
}

/** 结业包在本地跑检查：bun checks.ts 逐条打印 8.1 的检查结果。 */
export function ChecksTerminal() {
  const labels = lessons.graduation.checks.map((c) => c.label);
  return (
    <div className="ui ui-panel ui-term" data-ui="terminal-run">
      <div className="ui-term__head">
        <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="ui-term__title">my-mini-agent</span>
        <span className="ui-meta">zsh</span>
        <span className="ui-spacer" />
      </div>
      <div className="ui-term__screen" data-term-screen>
        <div className="ui-term__track" data-term-track>
          <div className="ui-term__ln ui-term__cmd"><span className="ui-term__cwd">~/<span className="ui-term__up">code/</span>my-mini-agent</span><span className="ui-term__sig">$</span><span className="ui-term__typed" data-term-cmd>bun checks.ts</span></div>
          <div className="ui-term__ln ui-term__meter" data-term-out data-term-meter><span className="ui-term__bar" style={{ ['--p' as string]: 1 }}><i /></span><span className="ui-term__count" data-term-count>{labels.length} of {labels.length} 项</span></div>
          {labels.map((label) => (
            <div key={label} className="ui-term__ln ui-term__log" data-term-out data-term-step>
              <svg className="ui-term__tick" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.4 2.8 2.8 6.2-6.4" /></svg><span className="ui-term__path">{label}</span>
            </div>
          ))}
          <div className="ui-term__ln ui-term__gap" data-term-out aria-hidden="true" />
          <div className="ui-term__ln ui-term__done" data-term-out data-term-done><span className="ui-term__ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 8.3 2.4 2.4 4.6-5" /></svg></span><b>共 {labels.length} 项检查，通过 {labels.length} 项。</b></div>
          <div className="ui-term__ln ui-term__cmd" data-term-next><span className="ui-term__cwd">~/<span className="ui-term__up">code/</span>my-mini-agent</span><span className="ui-term__sig">$</span><span className="ui-term__typed" /><i className="ui-term__caret" aria-hidden="true" /></div>
        </div>
      </div>
    </div>
  );
}

/** 结业包：通过 8.1 后下载的四个文件，和在本地运行它的命令（内容见 src/lib/lessons/export/bundle.ts）。 */
const BUNDLE = [
  ['mini-agent.ts', '你的最小 Agent 主文件'],
  ['runtime.ts', '模型客户端和天气、待办工具'],
  ['checks.ts', '和网页上 8.1 一致的行为检查'],
  ['README.md', '本地运行和切换真实模型的说明'],
];

export function BundlePanel() {
  return (
    <div className="ui ui-panel lab-bundle">
      <div className="lab-out__head"><b>my-mini-agent.zip</b><span>4 个文件</span></div>
      <ul className="lab-bundle__files">
        {BUNDLE.map(([name, desc]) => <li key={name}><code>{name}</code><span>{desc}</span></li>)}
      </ul>
      <pre className="lab-bundle__cmd"><span className="c"># 模拟模型，不需要密钥</span>{'\n'}bun mini-agent.ts{'\n\n'}<span className="c"># 换成真实模型</span>{'\n'}OPENAI_API_KEY=<span className="s">你的密钥</span> bun mini-agent.ts</pre>
    </div>
  );
}

/** 常见问题旁的示意：课时页顶栏「真实模型」打开的对话框，文案和预设照 real-model-dialog.tsx 与 real-model.ts。 */
export function RealModelPanel() {
  return (
    <div className="ui ui-panel lab-dialog">
      <div className="lab-dialog__title">用真实模型运行</div>
      <div className="lab-dialog__field">
        <div className="lab-dialog__label"><span>服务地址（baseURL）</span><span className="lab-dialog__chip is-on">OpenAI</span><span className="lab-dialog__chip">DeepSeek</span></div>
        <div className="lab-dialog__input">https://api.openai.com/v1</div>
      </div>
      <div className="lab-dialog__field">
        <div className="lab-dialog__label"><span>API Key</span></div>
        <div className="lab-dialog__input lab-dialog__input--key">••••••••••••••••</div>
      </div>
      <div className="lab-dialog__field">
        <div className="lab-dialog__label"><span>模型（model）</span></div>
        <div className="lab-dialog__input">gpt-4.1-mini</div>
      </div>
      <div className="lab-dialog__foot"><span className="lab-key">测试连接</span><span className="lab-key lab-key--on">保存</span></div>
    </div>
  );
}

/** coding agent 课程介绍页的首屏：mini pi 修好 shop 项目测试的一次运行，步骤和结业课 7.1 的模拟运行一致。 */
const SESSION = [
  ['bash', 'npm test', '4 条没过'],
  ['read', 'src/price.js', ''],
  ['edit', 'src/price.js', '替换 2 处'],
  ['read', 'src/cart.js', ''],
  ['edit', 'src/cart.js', '替换 1 处'],
  ['bash', 'npm test', '7 条通过'],
];

export function CodingSessionPanel() {
  return (
    <div className="ui ui-panel ui-term">
      <div className="ui-term__head">
        <span className="ui-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="ui-term__title">shop</span>
        <span className="ui-meta">mini pi</span>
        <span className="ui-spacer" />
      </div>
      <div className="ui-term__screen">
        <div className="ui-term__track">
          <div className="ui-term__ln ui-term__cmd"><span className="ui-term__cwd">~/<span className="ui-term__up">workspace/</span>shop</span><span className="ui-term__sig">$</span><span className="ui-term__typed">mini-pi &quot;npm test 挂了，帮我修好&quot;</span></div>
          {SESSION.map(([tool, target, note], i) => (
            <div key={i} className="ui-term__ln">
              <span className="ui-term__key">{tool}</span><span className="ui-term__path">{target}</span>{note ? <span className="ui-term__n">{note}</span> : null}
            </div>
          ))}
          <div className="ui-term__ln ui-term__gap" aria-hidden="true" />
          <div className="ui-term__ln ui-term__done"><span className="ui-term__ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 8.3 2.4 2.4 4.6-5" /></svg></span><b>改了 2 个文件，npm test 全部通过。</b></div>
        </div>
      </div>
    </div>
  );
}
