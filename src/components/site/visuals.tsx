import type { Messages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';

// 首页和课程介绍页上的套件片段：结业包的终端、mini pi 的一次运行、真实模型对话框。课时页本身的界面在 lesson-page.tsx。

/** 结业包在本地跑检查：bun checks.ts 逐条打印 8.1 的检查结果。 */
export function ChecksTerminal({ messages, labels }: { messages: Messages; labels: string[] }) {
  const v = messages.site.visuals;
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
          <div className="ui-term__ln ui-term__meter" data-term-out data-term-meter><span className="ui-term__bar" style={{ ['--p' as string]: 1 }}><i /></span><span className="ui-term__count" data-term-count>{formatMessage(v.checksOf, { done: labels.length, total: labels.length })}</span></div>
          {labels.map((label) => (
            <div key={label} className="ui-term__ln ui-term__log" data-term-out data-term-step>
              <svg className="ui-term__tick" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.4 2.8 2.8 6.2-6.4" /></svg><span className="ui-term__path">{label}</span>
            </div>
          ))}
          <div className="ui-term__ln ui-term__gap" data-term-out aria-hidden="true" />
          <div className="ui-term__ln ui-term__done" data-term-out data-term-done><span className="ui-term__ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 8.3 2.4 2.4 4.6-5" /></svg></span><b>{formatMessage(v.checksTotal, { total: labels.length, passed: labels.length })}</b></div>
          <div className="ui-term__ln ui-term__cmd" data-term-next><span className="ui-term__cwd">~/<span className="ui-term__up">code/</span>my-mini-agent</span><span className="ui-term__sig">$</span><span className="ui-term__typed" /><i className="ui-term__caret" aria-hidden="true" /></div>
        </div>
      </div>
    </div>
  );
}

const BUNDLE_NAMES = ['mini-agent.ts', 'runtime.ts', 'checks.ts', 'README.md'] as const;

export function BundlePanel({ messages }: { messages: Messages }) {
  const v = messages.site.visuals;
  return (
    <div className="ui ui-panel lab-bundle">
      <div className="lab-out__head"><b>my-mini-agent.zip</b><span>{formatMessage(v.bundleFileCount, { count: BUNDLE_NAMES.length })}</span></div>
      <ul className="lab-bundle__files">
        {BUNDLE_NAMES.map((name, i) => <li key={name}><code>{name}</code><span>{v.bundleFiles[i]}</span></li>)}
      </ul>
      <pre className="lab-bundle__cmd"><span className="c">{v.bundleCommentMock}</span>{'\n'}bun mini-agent.ts{'\n\n'}<span className="c">{v.bundleCommentReal}</span>{'\n'}OPENAI_API_KEY=<span className="s">{v.bundleApiKeyPlaceholder}</span> bun mini-agent.ts</pre>
    </div>
  );
}

/** 常见问题旁的示意：课时页顶栏「真实模型」打开的对话框，文案和预设照 real-model-dialog.tsx 与 real-model.ts。 */
export function RealModelPanel({ messages }: { messages: Messages }) {
  const rm = messages.realModel;
  return (
    <div className="ui ui-panel lx lab-dialog">
      <div className="lab-dialog__title">{rm.dialogTitle}</div>
      <div className="lab-dialog__field">
        <div className="lab-dialog__label"><span>{rm.baseUrlLabel}</span><span className="lab-dialog__chip is-on">OpenAI</span><span className="lab-dialog__chip">DeepSeek</span></div>
        <div className="lab-dialog__input" dir="ltr">https://api.openai.com/v1</div>
      </div>
      <div className="lab-dialog__field">
        <div className="lab-dialog__label"><span>{rm.apiKeyLabel}</span></div>
        <div className="lab-dialog__input lab-dialog__input--key" dir="ltr">••••••••••••••••</div>
      </div>
      <div className="lab-dialog__field">
        <div className="lab-dialog__label"><span>{rm.modelLabel}</span></div>
        <div className="lab-dialog__input" dir="ltr">gpt-4.1-mini</div>
      </div>
      <div className="lab-dialog__foot"><span className="lab-key">{rm.testConnection}</span><span className="lab-key lab-key--on">{rm.save}</span></div>
    </div>
  );
}

/** coding agent 课程介绍页的首屏：mini pi 修好 shop 项目测试的一次运行，步骤和结业课 7.1 的模拟运行一致。 */
export function CodingSessionPanel({ messages }: { messages: Messages }) {
  const v = messages.site.visuals;
  const session: [string, string, string][] = [
    ['bash', 'npm test', v.codingNoteFail],
    ['read', 'src/price.js', ''],
    ['edit', 'src/price.js', v.codingNoteEdit2],
    ['read', 'src/cart.js', ''],
    ['edit', 'src/cart.js', v.codingNoteEdit1],
    ['bash', 'npm test', v.codingNotePass],
  ];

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
          <div className="ui-term__ln ui-term__cmd"><span className="ui-term__cwd">~/<span className="ui-term__up">workspace/</span>shop</span><span className="ui-term__sig">$</span><span className="ui-term__typed">mini-pi &quot;{v.codingPrompt}&quot;</span></div>
          {session.map(([tool, target, note], i) => (
            <div key={i} className="ui-term__ln">
              <span className="ui-term__key">{tool}</span><span className="ui-term__path">{target}</span>{note ? <span className="ui-term__n">{note}</span> : null}
            </div>
          ))}
          <div className="ui-term__ln ui-term__gap" aria-hidden="true" />
          <div className="ui-term__ln ui-term__done"><span className="ui-term__ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 8.3 2.4 2.4 4.6-5" /></svg></span><b>{v.codingDone}</b></div>
        </div>
      </div>
    </div>
  );
}
