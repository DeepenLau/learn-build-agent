import type { ChapterOutline, Lesson } from './types';
import { chapter0 } from './chapters/chapter-0';
import { chapter1 } from './chapters/chapter-1';
import { chapter2 } from './chapters/chapter-2';
import { chapter3 } from './chapters/chapter-3';
import { chapter4 } from './chapters/chapter-4';
import { chapter5 } from './chapters/chapter-5';
import { chapter6 } from './chapters/chapter-6';
import { chapter7 } from './chapters/chapter-7';
import { chapter8 } from './chapters/chapter-8';
import { chapterE } from './chapters/chapter-e';

// 课程目录：第三列是已上线课时的 id。
export const curriculum: ChapterOutline[] = [
  { n: 0, title: '模型是一个函数', goal: '会调用模型，知道模型能看到什么', lessons: [
    ['0.1', '调用一次模型，读出回复文字', 'first-call'],
    ['0.2', '用 instructions 规定回答方式', 'instructions'],
    ['0.3', '模型不会记住上一句', 'memory'],
    ['0.4', '回复被截断了怎么办', 'truncated'],
  ]},
  { n: 1, title: '让模型请求工具', goal: '模型说要调工具，程序去调，再把结果交回去', lessons: [
    ['1.1', '写一份模型看得懂的工具说明', 'tool-schema'],
    ['1.2', '读出模型想调用的工具和参数', 'read-call'],
    ['1.3', '把工具结果交回模型', 'tool-result'],
    ['1.4', '按名字分发到不同的工具', 'dispatch'],
    ['1.5', '一次回复里有两个工具调用', 'parallel-calls'],
    ['1.6', '参数不对时，把错误告诉模型', 'bad-args'],
  ]},
  { n: 2, title: 'Agent 循环', goal: '把一来一回放进循环，并让它一定能停下', lessons: [
    ['2.1', '把两次请求改成循环', 'loop'],
    ['2.2', '给循环装刹车', 'max-steps'],
    ['2.3', '记下每一步的轨迹', 'steps'],
    ['2.4', '工具抛异常时循环不能崩', 'tool-error'],
    ['2.5', '超时与主动停止', 'timeout'],
    ['2.6', '综合：拼出最小 Agent', 'mini-agent'],
  ]},
  { n: 3, title: '上下文', goal: '对话变长以后，决定每次给模型看哪些内容', lessons: [
    ['3.1', '估算一次请求有多长', 'estimate-tokens'],
    ['3.2', '滑动窗口：只留最近几轮', 'sliding-window'],
    ['3.3', '裁剪时别拆散工具调用和结果', 'pair-safe-trim'],
    ['3.4', '把早期对话压成摘要', 'summarize-history'],
    ['3.5', '综合：让"那明天呢"接得上', 'context-agent'],
  ]},
  { n: 4, title: '结构化输出', goal: '让程序能可靠地读懂模型的回答', lessons: [
    ['4.1', '要求模型按 JSON Schema 回答', 'json-schema-output'],
    ['4.2', '用 Zod 校验模型给的 JSON', 'zod-validate'],
    ['4.3', '校验失败时让模型改一次', 'repair-json'],
    ['4.4', '数字由程序算，模型只负责说', 'program-math'],
  ]},
  { n: 5, title: '出错与重试', goal: '分清哪些错误值得重试，重试不能带来副作用', lessons: [
    ['5.1', '分清能重试和不能重试的错误', 'classify-error'],
    ['5.2', '退避等待，读懂 retry-after', 'backoff-retry'],
    ['5.3', '重试时别让一条待办被加两次', 'idempotent-retry'],
    ['5.4', '综合：网络抖动时仍然答对', 'resilient-agent'],
  ]},
  { n: 6, title: '安全边界', goal: '模型会犯错，也会被骗，程序要守住边界', lessons: [
    ['6.1', '工具白名单与参数范围', 'tool-allowlist'],
    ['6.2', '删除待办前先问人', 'confirm-delete'],
    ['6.3', '工具结果里藏着指令', 'prompt-injection'],
    ['6.4', '只给 Agent 它需要的权限', 'least-privilege'],
    ['6.5', '综合：一条藏着指令的待办', 'safe-agent'],
  ]},
  { n: 7, title: '评测', goal: '用测试说清楚 Agent 变好还是变坏了', lessons: [
    ['7.1', '写第一个评测用例', 'first-eval'],
    ['7.2', '检查轨迹：调用了哪个工具、调了几次', 'trace-eval'],
    ['7.3', '让模型给回答打分', 'llm-judge'],
    ['7.4', '改提示词前后跑一遍回归', 'prompt-regression'],
  ]},
  { n: 8, title: '结业', goal: '只给需求和检查，不给步骤', lessons: [
    ['8.1', '给最小 Agent 接一个你自己设计的工具', 'graduation'],
  ]},
  { n: 'E', title: '选修（互不依赖）', goal: '真实模型、协议与框架', lessons: [
    ['E1', '换成真实模型：OpenAI 或 DeepSeek', 'real-model-config'],
    ['E2', '流式输出与中途取消', 'streaming'],
    ['E3', '手写 MCP：用 JSON-RPC 列出并调用工具', 'mcp-jsonrpc'],
    ['E4', '用 MCP SDK 连接一个服务', 'mcp-sdk'],
    ['E5', '先列计划再执行', 'plan-and-execute'],
    ['E6', '把子任务交给另一个 Agent', 'sub-agent'],
    ['E7', '检查点：中断后接着跑', 'checkpoints'],
    ['E8', '跨会话记住用户偏好', 'user-memory'],
    ['E9', '对照框架：LangGraph 与 Agents SDK 里的同一个循环', 'framework-loop'],
  ]},
];

const data = {
  ...chapter0,
  ...chapter1,
  ...chapter2,
  ...chapter3,
  ...chapter4,
  ...chapter5,
  ...chapter6,
  ...chapter7,
  ...chapter8,
  ...chapterE,
};

export const lessons: Record<string, Lesson> = Object.fromEntries(Object.entries(data).map(([id, lesson]) => [id, { ...lesson, id }]));

/** 已上线课时的学习顺序。 */
export const lessonOrder: string[] = curriculum.flatMap((chapter) => chapter.lessons.flatMap(([, , id]) => (id && lessons[id] ? [id] : [])));

export const getLesson = (id: string): Lesson | undefined => lessons[id];
