import { lessons } from '@/lib/lessons/curriculum';

// 首页和课程介绍页上的套件片段：结业包的终端、mini pi 的一次运行、真实模型对话框。课时页本身的界面在 lesson-page.tsx。
// 类名 ui 让它们拿到套件片段的颜色变量（--u-*），其余样式在 public/site.css 的 .lab-* 里。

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
    <div className="ui ui-panel lx lab-dialog">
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
