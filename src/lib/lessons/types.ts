/** 平台注入课时代码的已提供函数和工具（顺序与 runner.ts、guest-runtime.ts 保持一致）。 */
export const PROVIDED_NAMES = [
  'getWeather',
  'getAirQuality',
  'tools',
  'runTool',
  'listTodos',
  'addTodo',
  'completeTodo',
  'deleteTodo',
  'todoTools',
  'allTools',
  'z',
  'sleep',
  'addTodoFlaky',
  'miniAgent',
  'Client',
  'StdioClientTransport',
  'McpServer',
  'serveStdio',
  'runAgent',
  'StateGraph',
  'START',
  'END',
  'SdkAgent',
  'runSdkAgent',
  // 《从零写一个 coding agent》：顺序与 coding/runtime.ts 里 __extendLessonRuntime 的 names 一致
  'fs',
  'path',
  'runCommand',
  'confirm',
  'simulateTyping',
  'getSteeringMessages',
  'readTool',
  'lsTool',
  'grepTool',
  'writeTool',
  'editTool',
  'bashTool',
  'agentLoop',
  'streamResponse',
  'loadLongSession',
  'buildSystemPrompt',
  'loadContextFiles',
  // 《从零写一个 Agent Harness》新增的已提供函数
  'createHarness',
  'parseFrontmatter',
  'buildSkillIndex',
  'toolCatalog',
  'createTools',
  'runProjectTests',
  'createOverlayFs',
  'protectPaths',
  'moduleTests',
  'stopGate',
  'doomLoopBreaker',
  'planMode',
  'createExitPlanTool',
  'createUpdatePlanTool',
  'planReminder',
  'loadSkills',
  'createLoadSkillTool',
  'spillLargeOutput',
  'readProjectFiles',
  'createMergeWorkersTool',
  'createReviewGate',
] as const;

export type ProvidedName = (typeof PROVIDED_NAMES)[number];

/** 轨迹里的一步：模型请求、工具调用，或平台中止。字段由沙箱里的模拟模型写入。 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TraceStep = { kind: 'model' | 'tool' | 'limit'; n: number; [key: string]: any };

export interface CheckContext {
  /** 学员代码导出的函数，按课时的 exports 列表取出。 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  exp: Record<string, any>;
  trace: () => TraceStep[];
  calls: () => number;
  /** 这次检查里 console.log 等输出的内容，t 是文本。 */
  logs: () => { k: string; t: string }[];
  /** 用 MCP 客户端连上 weather-server.js（E3 连学员自己写的服务），返回已连接的 Client。 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mcpClient: () => Promise<any>;
  /** 条件不成立时以 message 作为失败原因结束这条检查。 */
  expect: (condition: unknown, message: string) => void;
  /** 课程自己的检查工具，例如 coding agent 课里读写虚拟项目文件的函数；《从零写一个 Agent》里是 null。 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  course: any;
}

export interface Check {
  label: string;
  /** 在沙箱里执行；函数会被序列化，函数体只能使用 ctx。 */
  test: (ctx: CheckContext) => Promise<void>;
  /** 本地化后的检查函数源码（非 zh-CN 时由 applyLessonTranslation 生成）。 */
  src?: string;
}

/** 常见错误回归：对参考实现做一次替换，期望停在 fails 指定的检查。 */
export interface Mistake { name: string; replace: [string, string]; fails: string }

export interface Predict { q: string; options: string[]; answer: number; reveal: string }

export interface LessonData {
  num: string;
  chapter: string;
  title: string;
  goal: string;
  /** 以下三个字段是课程自己编写的 HTML 片段，只含 <code>。 */
  body: string[];
  task: string[];
  hints: string[];
  predict?: Predict;
  api: [string, string][];
  after: string;
  tryNext: string;
  file: string;
  provides: ProvidedName[];
  exports: string[];
  starter: string;
  practice: string;
  checks: Check[];
  mistakes?: Mistake[];
  /**
   * 用真实模型「运行」时，这一课最多请求几次模型，不填就是 REAL_CALL_CAP。
   * 至少留出参考实现在模拟模型下请求次数的两倍：真实模型常常多拆一步、多调一次工具。
   * 运行时限也按它放宽，见 realRunMs。
   */
  realCap?: number;
  /**
   * 运行学员自己的代码时建议用哪种模型，课文顶部提示一句，设置和建议不一致时运行按钮旁再提醒。不写就是两种都行。
   * 只是提示，不改变运行行为；起点代码一直用模拟模型，不受它影响。why 写一句原因，面向学员。
   */
  modelTip?: { prefer: 'mock' | 'real'; why: string };
  /** 这一课读写的会话文件（绝对路径）。写了就多一个「会话文件」页签，运行时边写边显示文件内容和渲染出的对话。 */
  sessionFile?: string;
  /** 这一课展示「Harness」页签，按轮次呈现学员代码放进 harness.state 的状态与前缀指标。 */
  harnessTab?: boolean;
  /** 「运行」学员代码时，confirm() 在页面上弹出真的确认框，由学员来点。起点代码和「提交」仍然用模拟用户。 */
  askUser?: boolean;
}

/** 站点上的课程。课时 id 只在一门课里唯一，路由和学习进度都按课程分开。 */
export const COURSE_IDS = ['build-agent', 'coding-agent', 'agent-harness'] as const;

export type CourseId = (typeof COURSE_IDS)[number];

export interface Lesson extends LessonData { id: string; course: CourseId }

export interface ChapterOutline {
  n: number | string;
  title: string;
  goal: string;
  /** [课号, 标题, 已上线课时的 id] */
  lessons: [string, string, string?][];
}
