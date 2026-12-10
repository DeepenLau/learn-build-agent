import type { ProvidedSource } from '../provided';

type Version = Extract<ProvidedSource, { kind: 'code' }>['versions'][number];
const tool = (...versions: Version[]): ProvidedSource => ({ kind: 'code', versions });
const sim = (desc: string): ProvidedSource => ({ kind: 'sim', desc });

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
  readTool: tool({ from: 'read-tool' }, { from: 'read-range', decl: ['MAX_LINES', 'readTool'] }),
  lsTool: tool({ from: 'ls-tool' }),
  grepTool: tool({ from: 'grep-tool' }),
  writeTool: tool({ from: 'write-tool' }),
  editTool: tool({ from: 'edit-tool' }, { from: 'edit-unique' }, { from: 'multi-edit' }),
  bashTool: tool({ from: 'bash-tool' }, { from: 'tail-output', decl: ['MAX_LINES', 'bashTool'] }, { from: 'bash-timeout', decl: ['MAX_LINES', 'bashTool'] }),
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
