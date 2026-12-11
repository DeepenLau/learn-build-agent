import type { ProvidedSource } from '../provided';

type Version = Extract<ProvidedSource, { kind: 'code' }>['versions'][number];
const tool = (...versions: Version[]): ProvidedSource => ({ kind: 'code', versions });
const sim = (desc: string): ProvidedSource => ({ kind: 'sim', desc });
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
    extras: [{ option: 'onText', from: 'loop-events', desc: '第二个参数，传了就把每一小段文字交给它，不再直接打印' }],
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
      { option: 'instructions', from: 'system-prompt', desc: '原样放进请求的系统提示词' },
      { option: 'transformContext', from: 'compaction', desc: '每次请求模型前先处理一遍 input' },
      { option: 'onMessage', from: 'session-jsonl', desc: '往 input 加一条消息就调用一次' },
    ],
  },
  runCommand: sim('runCommand(command, { signal }) 在模拟的 shell 里运行一条命令，返回 { exitCode, output }。'),
  confirm: sim('await confirm(question) 弹确认框，返回 true（同意）或 false（拒绝）。'),
  simulateTyping: sim('simulateTyping(message, afterModelCalls) 模拟用户在运行中打字。'),
  getSteeringMessages: sim('getSteeringMessages() 取出用户这期间打的消息，返回字符串数组。'),
  loadLongSession: sim('loadLongSession() 返回一段已经很长的对话，修过一轮价格，读过一大段构建日志。'),
};
