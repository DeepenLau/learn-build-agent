import type { ProvidedSource } from '../provided';

type Version = Extract<ProvidedSource, { kind: 'code' }>['versions'][number];
const tool = (...versions: Version[]): ProvidedSource => ({ kind: 'code', versions });
const sim = (desc: string, code?: string): ProvidedSource => ({ kind: 'sim', desc, code });

/** 5.4 插话队列的简化版，逻辑和 coding/runtime.ts 一致；simulateTyping 和 getSteeringMessages 共用这一段。 */
const STEERING_SKETCH = `// 简化版，逻辑和课程里运行的一样（输出面板那行 [插话] 省略了）
// 这里没有真人在打字，就按"模型被请求过几次"决定消息什么时候到
let modelCalls = 0; // streamResponse 每请求一次模型加 1
let queue: { text: string; after: number }[] = [];

function simulateTyping(message: string, afterModelCalls = 1) {
  queue.push({ text: message, after: afterModelCalls });
}

function getSteeringMessages(): string[] {
  // 到期的取走，没到期的留在队列里
  const due = queue.filter((m) => modelCalls >= m.after);
  queue = queue.filter((m) => modelCalls < m.after);
  return due.map((m) => m.text);
}

// 真实的 Agent 里，界面收到用户输入就放进队列，取的时候全部取走：
// const steeringQueue: string[] = [];
// function steer(message: string) { steeringQueue.push(message); }
// function getSteeringMessages() { return steeringQueue.splice(0); }`;
/** 已提供的工具都带着 snippet 和 guidelines（4.1 拼系统提示词用），学员前面写的版本没有。取值和 coding/runtime.ts 里的工具一致。 */
const withPromptFields = (source: ProvidedSource, snippet: string, guidelines: string[]): ProvidedSource =>
  source.kind === 'code' ? { ...source, fields: { from: 'system-prompt', desc: '拼系统提示词用，snippet 是一句话用途，guidelines 是使用规则', values: { snippet, guidelines } } } : source;

/**
 * 《从 0 写一个 coding agent》里已提供的名字来自哪一课。课时页按这张表在文件栏下面列出已提供的函数，
 * 点开能看到它在来源课时的参考实现。fs、path 是 Node 模块，不列。
 */
export const codingProvided: Record<string, ProvidedSource> = {
  streamResponse: {
    kind: 'code',
    versions: [{ from: 'show-file' }],
    extras: [{
      option: 'onText', from: 'loop-events', desc: '第二个参数，传了就把每一小段文字交给它，不再直接打印',
      patches: [
        { line: /^async function streamResponse\(request: any\) \{$/, put: 'replace', comment: '多了第二个参数 onText', lines: ['async function streamResponse(request: any, onText?: (delta: string) => void) {'] },
        { line: /^\s*process\.stdout\.write\(event\.delta\);$/, put: 'replace', comment: '传了 onText 就交给它，不再直接打印', lines: ['if (onText) onText(event.delta);', 'else process.stdout.write(event.delta);'] },
        { line: /^\s*if \(response && response\.output_text\) process\.stdout\.write/, put: 'sub', from: /if \(response/, to: 'if (!onText && response' },
      ],
    }],
  },
  readTool: withPromptFields(tool({ from: 'read-tool' }, { from: 'read-range', decl: ['MAX_LINES', 'readTool'] }), '读取文件内容', ['看文件内容用 read，不要用 cat 或 sed']),
  lsTool: withPromptFields(tool({ from: 'ls-tool' }), '列出目录内容', []),
  grepTool: withPromptFields(tool({ from: 'grep-tool' }), '按内容搜索文件', []),
  writeTool: withPromptFields(tool({ from: 'write-tool' }), '新建或整个覆盖文件', ['write 只用来新建文件或整篇重写']),
  editTool: withPromptFields(tool({ from: 'edit-tool' }, { from: 'edit-unique' }, { from: 'multi-edit' }), '精确替换文件里的文字，一次可以改几处', [
    '改文件之前先用 read 看原文，oldText 要和原文一字不差',
    '同一个文件的几处修改放进一次 edit 调用',
  ]),
  bashTool: withPromptFields(
    tool({ from: 'bash-tool' }, { from: 'tail-output', decl: ['MAX_LINES', 'bashTool'] }, { from: 'bash-timeout', decl: ['MAX_LINES', 'bashTool'] }),
    '运行 shell 命令',
    ['可能一直不结束的命令（比如 dev server）要传 timeout'],
  ),
  buildSystemPrompt: tool({ from: 'system-prompt' }),
  loadContextFiles: tool({ from: 'agents-md' }),
  agentLoop: {
    kind: 'code',
    versions: [{ from: 'agent-loop' }, { from: 'read-agent' }, { from: 'tool-hook' }, { from: 'steering' }],
    extras: [
      {
        option: 'instructions', from: 'system-prompt', desc: '原样放进请求的系统提示词',
        type: 'instructions?: string;',
        patches: [{ line: /^\s*tools: schemas,$/, put: 'after', comment: '原样放进请求的系统提示词', lines: ['instructions: options.instructions,'] }],
      },
      {
        option: 'transformContext', from: 'compaction', desc: '每次请求模型前先处理一遍 input',
        type: 'transformContext?: (input: any[]) => Promise<any[]>;',
        patches: [
          { line: /^\s*const \{ tools, input, maxSteps = 20 \} = options;$/, put: 'replace', comment: 'input 改用 let，处理后的数组会换掉原来的', lines: ['let { tools, input, maxSteps = 20 } = options;'] },
          { line: /^\s*const response = await streamResponse\(\{$/, put: 'before', comment: '每次请求模型前，先交给 transformContext 处理一遍', lines: ['if (options.transformContext) input = await options.transformContext(input);'] },
        ],
      },
      {
        option: 'onMessage', from: 'session-jsonl', desc: '往 input 加一条消息就调用一次',
        type: 'onMessage?: (item: any) => void;',
        patches: [
          { line: /input\.push\(/, put: 'sub', from: /input\.push\(/, to: 'add(', every: true },
          {
            line: /^\s*(const|let) \{ tools, input, maxSteps = 20 \} = options;$/, put: 'after', comment: '往 input 加消息都改成调 add，每加一条就调用一次 onMessage',
            lines: ['const add = (...items: any[]) => {', '  input.push(...items);', '  for (const item of items) options.onMessage?.(item);', '};'],
          },
        ],
      },
    ],
  },
  runCommand: sim('runCommand(command, { signal }) 在模拟的 shell 里运行一条命令，返回 { exitCode, output }。'),
  confirm: sim('await confirm(question) 弹确认框，返回 true（同意）或 false（拒绝）。'),
  simulateTyping: sim('simulateTyping(message, afterModelCalls) 模拟用户在运行中打字。', STEERING_SKETCH),
  getSteeringMessages: sim('getSteeringMessages() 取出用户这期间打的消息，返回字符串数组。', STEERING_SKETCH),
  loadLongSession: sim('loadLongSession() 返回一段已经很长的对话，修过一轮价格，读过一大段构建日志。'),
};
