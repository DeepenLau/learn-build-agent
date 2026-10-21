import catalog from './catalog-data.json';
import { executionDeclarations, salesData } from './sales-data';
import type { EventRequirement, Exercise, Lesson } from './types';
import type { FunctionCall, ModelResponse, Simulation, SimulatedResponse } from '../execution/types';

const east = { month: '2026-10', region: '华东' };
const south = { month: '2026-10', region: '华南' };
const sep = { month: '2026-09', region: '华东' };
const eastRows = salesData.slice(4, 6);
const southRows = salesData.slice(6, 8);
const sepRows = salesData.slice(0, 2);
const query = { type: 'function', name: 'query_sales', description: '按月份和地区查询课程销售数据，金额为整数分。', parameters: { type: 'object', properties: { month: { type: 'string' }, region: { type: 'string' } }, required: ['month', 'region'], additionalProperties: false } };
function action(id: string, filters: object = east, name = 'query_sales'): FunctionCall { return { type: 'function_call', call_id: id, name, arguments: JSON.stringify(filters) }; }
function response(text: string): ModelResponse { return { output_text: text, output: [] }; }
function decision(...calls: FunctionCall[]): ModelResponse { return { output_text: '', output: calls }; }
function sim(...plans: SimulatedResponse[]): Simulation { return { modelResponses: plans.map(plan => ({ delayMs: 1, ...plan })), tools: { query_sales: { kind: 'query-sales', delayMs: 1 }, read_rows: { kind: 'constant', value: salesData, delayMs: 1 }, unavailable: { kind: 'error', error: 'data_unavailable：课程数据暂不可用', delayMs: 1 } } }; }
const normal = sim({ response: decision(action('east')) }, { response: response('2026-10 华东：1800 元，来源 s5/s6。') });
const count = (kind: EventRequirement['kind'], amount: number): EventRequirement => ({ kind, min: amount, max: amount });
const requests = (amount: number) => count('model-request', amount);
const tools = (amount: number) => count('tool-call', amount);
function queried(filters: object, rows: typeof salesData, name = 'query_sales'): EventRequirement[] { return [{ kind: 'tool-call', label: name, input: filters }, { kind: 'tool-result', label: `${name} 返回`, output: rows }]; }
const errorCode = `function codeOf(error: unknown): string {
  // 课程错误通过 message 的安全前缀分类，不提供 error.code。
  return error instanceof Error ? error.message.split("：")[0] : "unknown";
}`;
const validate = `// 参数检查已提供，后面的调用仍要在检查通过后才能发出。
function validFilters(value: unknown): value is { month: string; region: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.month === "string" && /^\\d{4}-(0[1-9]|1[0-2])$/.test(item.month)
    && ["华东", "华南", "华北"].includes(String(item.region))
    && Object.keys(item).every(key => ["month", "region"].includes(key));
}`;
const getAction = `const reply = await course.model({ input: "查询指定月份和地区的销售额", tools: ${JSON.stringify([query])} });
const call = reply.output.find(item => item.type === "function_call");
if (!call?.call_id || !call.name || !call.arguments) throw new Error("missing_action");
// 解析只得到一个值，接下来还要检查月份和地区。
const args: unknown = JSON.parse(call.arguments);`;
const declarations = `${executionDeclarations.replace('data: any;', 'data: any; registerTool<T>(name: string, handler: (args: T) => unknown | Promise<unknown>): void;')}\ninterface Sale { id:string;month:string;region:string;channel:string;product:string;amountCents:number;quantity:number }`;
const budget = { timeMs: 4000, outputChars: 22000, memoryBytes: 16 * 1024 * 1024, maxSteps: 16, maxRequests: 6, maxOutputTokens: 5000 };
type Content = { why: string[]; change: string[]; task: string[]; criteria: string[]; good: string; bad: string };
const lessonPrerequisites = [
  [
    "已完成 1.10 的轨迹观察和 2.4 的参数校验"
  ],
  [
    "能按 4.1 定位首错，理解 2.8 的空结果与异常"
  ],
  [
    "理解 4.2 的配置错误；无需真实 Key，0.10、0.11 可跳过"
  ],
  [
    "理解 4.2 的暂时性故障和 1.9 的时间限制"
  ],
  [
    "已完成 1.9，能区分主动停止与时间耗尽"
  ],
  [
    "已完成 0.8 的文本累积和 4.5 的中断原因"
  ],
  [
    "已完成 0.9 的 JSON 解析与字段检查"
  ],
  [
    "已完成 2.4、2.5，能在工具执行前拒绝无效参数"
  ],
  [
    "理解 2.8 的工具失败和 2.9 的调用标识"
  ],
  [
    "已完成 4.3、4.8、4.9，能区分用户配置问题与参数问题"
  ],
  [
    "理解 1.8 的调用计数和 0.7 的输出预算"
  ],
  [
    "理解 0.4 的运行模式和 4.2～4.5 的错误原因"
  ],
  [
    "已完成 2.6 的筛选及 4.1、4.8 的诊断与校验"
  ],
  [
    "已完成 1.11 的两月比较及 4.9、4.11 的失败和停止处理"
  ]
];
function lesson(order: number, objective: string, content: Content, exercise: Omit<Exercise, 'version' | 'checksVersion' | 'budget' | 'declarations' | 'data' | 'dataLabel' | 'modelQuality'> & Partial<Pick<Exercise, 'data' | 'budget'>>): Lesson {
  return {
    id: `4.${order}`, chapterId: '4', order, title: catalog.find(chapter => chapter.id === '4')!.lessons[order - 1].title,
    objective, minutes: order >= 13 ? 20 : 10, prerequisites: lessonPrerequisites[order - 1], status: 'published', version: '1',
    sections: [
      { title: '本节问题与原理', paragraphs: content.why },
      { title: '关键改动与原因', paragraphs: content.change },
      { title: '动手与预期现象', paragraphs: content.task },
      { title: '如何判断完成', paragraphs: [...content.criteria, "本课故障由模拟响应提供，检查的是程序怎样处理它们。运行完成、规则通过和学习打卡分别记录；真实模型质量仍需另行核对。"] },
    ],
    exercise: { version: "1.1", checksVersion: '1', budget, declarations, data: salesData, dataLabel: '课程销售数据与故障条件（模拟）', ...exercise,
      modelQuality: { criteria: content.criteria, examples: [{ answer: content.good, assessment: "符合本节要求；实际运行时还要对照轨迹和数据。" }, { answer: content.bad, assessment: "不符合本节要求。要根据实际轨迹和数据判断结果，不能只看文字或“成功”提示。" }] } },
  };
}

const locate = `${validate}
${getAction}
const trace: { id: string; stage: string; ok: boolean; detail: string }[] = [
  { id: "model_" + call.call_id, stage: "model", ok: true, detail: "已收到工具建议" }
];
let rowIds: string[] = [];
if (!validFilters(args)) {
  trace.push({ id: "args_" + call.call_id, stage: "tool_arguments", ok: false, detail: "month/region 或额外字段不合法" });
  trace.push({ id: "answer_" + call.call_id, stage: "answer", ok: false, detail: "没有查询数据，不能作答" });
} else {
  const rows: Sale[] = await course.tool(call.name, args, call.call_id);
  rowIds = rows.map(row => row.id);
}
// 按发生顺序找首错，后面的失败可能只是它带来的结果。
const firstFailure = trace.find(step => !step.ok) ?? null;
return { firstFailure, rowIds };`;
const one = lesson(1, "从最早的错误和当时的输入查起，分清最初的问题与后面连带出现的错误。", {
  why: ["**模型请求成功并不表示参数正确。**默认模拟输出请求 2026-13 华东，业务助理先拒绝参数，随后因没有数据而无法回答；最后一条“无答案”只是后果。", "网页轨迹记录模型实际返回了什么，代码里的 trace 则记录你做出的诊断，两者可以相互对照。**按发生顺序找第一个失败，并保留 call_id**，不要把某个固定数组位置当成错误位置。"],
  change: ["参数校验已经写好，本课只修诊断位置。起点选中了最后一个失败，把它改为按原顺序 find 第一个失败。月份为 13 的样例应先发现参数问题，工具调用为 0；合法对照组才会查到 s5/s6。"],
  task: ['运行起点，在模型返回展开 arguments，再对照 firstFailure。将最后失败改为首次失败，执行检查。', '默认首错 id=args_bad、stage=tool_arguments；替换调用标识仍应关联新标识。合法对照组 firstFailure=null 且返回真实行编号。'],
  criteria: ["能否通过最早失败的输入和 call_id 找到出错调用？", "发现无效参数后，是否确实阻止了工具执行？"], good: 'bad 的 month=2026-13 被拒绝；未执行查询，无答案是后续影响。', bad: '模型服务坏了，因为最后没有答案。',
}, { starter: locate.replace('trace.find(step => !step.ok)', '[...trace].reverse().find(step => !step.ok)'), reference: locate, failureCode: locate.replace('trace.find(step => !step.ok)', '[...trace].reverse().find(step => !step.ok)'), simulation: sim({ response: decision(action('bad', { ...east, month: '2026-13' })) }), hints: ['比较两个失败的 stage，哪一个发生在工具执行之前？', '按原顺序 find 第一个 !ok 的项；不能 reverse，也不要写死 id。'], sampleOutput: 'firstFailure=args_bad / tool_arguments；rowIds=[]；工具未派发。', checks: [
  { id: 'first-error', label: '模型已返回但无效月份阻止工具执行', expected: { firstFailure: { id: 'args_bad', stage: 'tool_arguments', ok: false, detail: 'month/region 或额外字段不合法' }, rowIds: [] }, events: [requests(1), tools(0)] },
  { id: 'changed-id', label: '首错关联变化后的调用标识', simulation: sim({ response: decision(action('new', { ...east, month: '2026-00' })) }), expected: { firstFailure: { id: 'args_new', stage: 'tool_arguments', ok: false, detail: 'month/region 或额外字段不合法' }, rowIds: [] }, events: [requests(1), tools(0)] },
  { id: 'repaired', label: '合法参数执行真实销售查询', simulation: normal, expected: { firstFailure: null, rowIds: ['s5', 's6'] }, events: [requests(1), tools(1), ...queried(east, eastRows)] },
] });


const classify = `${validate}
${errorCode}
${getAction}
if (!validFilters(args)) return { category: "input", action: "repair_input", amountCents: null, rowIds: [] };
try {
  // 参数检查通过才查询；模型/工具异常均由外层边界分类。
  const rows: Sale[] = await course.tool(call.name, args, call.call_id);
  return { category: "business", action: rows.length ? "answer_data" : "answer_no_data",
    amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
} catch (error) { throw error; }`;
// The outer boundary also covers a model failure before there is a function_call.
const classifyReference = `${errorCode}
try {
${classify.replace(errorCode, '')}
} catch (error) {
  const code = codeOf(error);
  // 按原因选择下一步；配置错误和暂时性故障需要不同处理。
  const configuration = ["authentication", "permission", "configuration"].includes(code);
  return { category: configuration ? "configuration" : "transient",
    action: configuration ? "fix_configuration" : "wait_or_end", amountCents: null, rowIds: [] };
}`;
const two = lesson(2, "根据出错原因选择下一步，并把正常查询没有记录的情况作为业务结果处理。", {
  why: ["同样没有销售答案，原因可能是 month 不合法、密钥失效、供应商限流，也可能是该月确实没有数据。**把这四种情况都写成“重试”会重复无效动作**；全部写成失败又会误报正常空集。"],
  change: ["**先检查模型给出的参数，再执行查询。**发生异常时，按课程提供的错误前缀分类。查询成功但返回 [] 时，保留 amountCents=0 和 answer_no_data；发生异常时，金额用 null，避免让人误以为查到了零销售额。"],
  task: ['起点把任何空结果写成暂时失败。改好后分别检查非法月份、authentication（模拟 401）、rate_limit（模拟 429）与 12 月空查询。', '默认 12 月结果 category=business、action=answer_no_data、0 分；额外 10 月对照为 180000 分。异常组没有成功工具结果。'],
  criteria: ["下一步是否针对实际原因：修改输入、修改配置，或等待外部条件恢复？", "是否分清 amountCents=0 表示没有匹配数据，amountCents=null 表示查询失败？"], good: '12 月查询成功但无记录；认证失败应检查配置，不能推断销售额为零。', bad: '没有答案都重试三次；最后返回销售额 0。',
}, { starter: classifyReference.replace('rows.length ? "answer_data" : "answer_no_data"', 'rows.length ? "answer_data" : "wait_or_end"'), reference: classifyReference, failureCode: classifyReference.replace('rows.length ? "answer_data" : "answer_no_data"', 'rows.length ? "answer_data" : "wait_or_end"'), simulation: sim({ response: decision(action('empty', { ...east, month: '2026-12' })) }), hints: ['看空数据组：工具是否已经成功返回？', 'rows=[] 是查询成功的结果。用 answer_no_data；只有异常分支的金额是 null。'], sampleOutput: 'business / answer_no_data / amountCents=0；工具已成功返回 []。', checks: [
  { id: 'empty', label: '无匹配数据是正常业务结果', expected: { category: 'business', action: 'answer_no_data', amountCents: 0, rowIds: [] }, events: [requests(1), tools(1), ...queried({ ...east, month: '2026-12' }, [])] },
  { id: 'invalid', label: '输入错误在分发之前修复', simulation: sim({ response: decision(action('bad', { ...east, month: '2026-13' })) }), expected: { category: 'input', action: 'repair_input', amountCents: null, rowIds: [] }, events: [requests(1), tools(0)] },
  { id: 'config', label: '401 交给配置处理', simulation: sim({ error: 'authentication：模拟 401' }), expected: { category: 'configuration', action: 'fix_configuration', amountCents: null, rowIds: [] }, events: [requests(1), tools(0), count('error', 1)] },
  { id: 'transient', label: '429 不执行立即重试', simulation: sim({ error: 'rate_limit：模拟 429' }), expected: { category: 'transient', action: 'wait_or_end', amountCents: null, rowIds: [] }, events: [requests(1), tools(0), count('error', 1)] },
  { id: 'data', label: '有数据时保留真实金额和来源', simulation: normal, expected: { category: 'business', action: 'answer_data', amountCents: 180000, rowIds: ['s5', 's6'] }, events: [requests(1), tools(1), ...queried(east, eastRows)] },
] });

const authentication = `${errorCode}
try {
  const reply = await course.model({ input: "将 180000 分换算为元" });
  return { businessStatus: "completed", reason: null, nextAction: null, answer: reply.output_text };
} catch (error) {
  const code = codeOf(error);
  // 提示对应实际错误类型，失败后本课不自动重试。
  const actions: Record<string, string> = {
    authentication: "检查或重新输入 Key",
    permission: "核对模型和项目访问权限"
  };
  return { businessStatus: "failed", reason: code in actions ? code : "upstream",
    nextAction: actions[code] ?? "检查服务状态后手动重新运行", answer: null };
}`;
const three = lesson(3, "分清 Key 认证失败和访问权限不足，停止本次调用，并告诉用户该检查哪里。", {
  why: ["**模拟 401 表示认证未通过，模拟 403 表示账户缺少相应访问权限。**二者都不应通过改销售问题、重复调用或向模型发送密钥来修复。服务端已将供应商异常变为安全错误码。"],
  change: ["练习代码收到的是普通 Error，message 以 authentication：或 permission：开头。**根据已知错误码选择提示，不展示原始异常对象，也不打印原始请求。**起点把权限不足也当作 Key 无效，需要让两种错误给出不同建议。"],
  task: ['先跑默认认证故障，再检查权限和正常返回对照。每个失败组只产生 1 次模型请求，之后没有工具调用或自动重试。', '默认 businessStatus=failed、nextAction=检查或重新输入 Key。真实 Key 只在页面配置处输入，练习代码、日志和草稿里均不要填写。'],
  criteria: ['反馈是否区分认证无效与模型／项目权限不足？', "是否只显示安全错误码和下一步建议，并在失败后停止调用？"], good: '认证失败，请检查当前页面中的 Key；本次未取得业务答案。', bad: '将完整 SDK 错误和 Key 复制进提示词，让模型帮我登录。',
}, { starter: authentication.replace('actions[code] ??', 'actions.authentication ??'), reference: authentication, failureCode: authentication.replace('actions[code] ??', 'actions.authentication ??'), simulation: sim({ error: 'authentication：模拟 401' }), hints: ['403 对应的处理对象是访问权限，不一定是 Key 文本。', "用安全 code 查 actions[code]，然后返回 failed；处理完错误后，不再调用模型。"], sampleOutput: 'businessStatus=failed；reason=authentication；检查或重新输入 Key。', checks: [
  { id: '401', label: '无效 Key 停止并指向配置', expected: { businessStatus: 'failed', reason: 'authentication', nextAction: '检查或重新输入 Key', answer: null }, events: [requests(1), tools(0), count('error', 1)] },
  { id: '403', label: '权限不足有独立反馈', simulation: sim({ error: 'permission：模拟 403' }), expected: { businessStatus: 'failed', reason: 'permission', nextAction: '核对模型和项目访问权限', answer: null }, events: [requests(1), tools(0), count('error', 1)] },
  { id: 'reconfigured', label: '修复后的新运行可正常得到答案', simulation: sim({ response: response('1800 元') }), expected: { businessStatus: 'completed', reason: null, nextAction: null, answer: '1800 元' }, events: [requests(1), tools(0), count('error', 0)] },
] });

const rateLimit = `${errorCode}
try {
  const reply = await course.model({ input: "查询华东销售摘要" });
  return { status: "completed", action: "show_answer", waitMs: 0, answer: reply.output_text };
} catch (error) {
  if (codeOf(error) !== "rate_limit") throw error;
  const { retryAfterMs, remainingMs } = course.data;
  // 等待之后还要留出请求时间，本课只建议手动重跑。
  const canWait = Number.isFinite(retryAfterMs) && retryAfterMs >= 0 && retryAfterMs < remainingMs;
  return { status: "rate_limited", action: canWait ? "offer_manual_rerun" : "end_this_run",
    waitMs: canWait ? retryAfterMs : null, answer: null };
}`;
const four = lesson(4, "遇到限流后，比较建议等待时间与剩余运行时间，再决定提示等待还是结束，不自动重试。", {
  why: ["429 表示需要检查请求频率或可用额度，立刻重复请求通常仍会被限流。**等待也要占用本次运行的时间**：只剩 5 秒时，就不能再等 10 秒。"],
  change: ["course.data.retryAfterMs 是这节课给定的模拟等待时间。真实代理目前只提供 rate_limit 错误码，没有向练习代码提供响应头。拿不到等待时间时，应结束本次运行，提示用户稍后手动再试，不能编造精确倒计时。", "本节只给出建议，不执行等待，也不自动重试。**建议等待时间必须小于剩余预算**，否则等待后没有时间继续。12.7、12.8 会把等待、重试和防止重复副作用组合起来。"],
  task: ['起点无条件建议重跑，改为比较 retryAfterMs 与 remainingMs。2 秒/5 秒返回 offer_manual_rerun；10 秒/5 秒和未知等待时间返回 end_this_run。', "原请求仍应保留 status=rate_limited。只有用户再次点击运行，才会产生新请求；给出等待建议不代表这次请求已经 completed。"],
  criteria: ['是否保留原始限流结果，并考虑剩余运行时间？', '是否清楚说明只是手动重跑建议，而没有后台自动重试？'], good: '本次限流。模拟建议等待 2 秒后可手动新开运行，尚未取得答案。', bad: '发生 429 就立刻重试直到成功，先显示完成。',
}, { starter: rateLimit.replace('Number.isFinite(retryAfterMs) && retryAfterMs >= 0 && retryAfterMs < remainingMs', 'true'), reference: rateLimit, failureCode: rateLimit.replace('Number.isFinite(retryAfterMs) && retryAfterMs >= 0 && retryAfterMs < remainingMs', 'true'), data: { retryAfterMs: 2000, remainingMs: 5000 }, simulation: sim({ error: 'rate_limit：模拟 429' }), hints: ['等待结束后还需要时间执行请求，相等也不能接受。', '未知等待时间不作精确保证；判定有限非负且严格小于剩余时间。'], sampleOutput: 'rate_limited / offer_manual_rerun / waitMs=2000；模型请求仅 1 次。', checks: [
  { id: 'short-wait', label: '预算内提供手动新运行建议', expected: { status: 'rate_limited', action: 'offer_manual_rerun', waitMs: 2000, answer: null }, events: [requests(1), count('error', 1)] },
  ...[{ id: 'long-wait', retryAfterMs: 10000 }, { id: 'equal-wait', retryAfterMs: 5000 }, { id: 'unknown-wait', retryAfterMs: null }].map(item => ({ id: item.id, label: `${item.id} 结束当前运行`, data: { retryAfterMs: item.retryAfterMs, remainingMs: 5000 }, expected: { status: 'rate_limited', action: 'end_this_run', waitMs: null, answer: null }, events: [requests(1), count('error', 1)] })),
  { id: 'available', label: '服务可用的新运行正常返回', simulation: sim({ response: response('华东销售摘要') }), expected: { status: 'completed', action: 'show_answer', waitMs: 0, answer: '华东销售摘要' }, events: [requests(1), count('error', 0)] },
] });

const connectivity = `${errorCode}
try {
  await course.model({ input: "准备查询 2026-10 华东" });
} catch (error) {
  const code = codeOf(error);
  // 网络、超时和用户取消分别提示，不能把停止意图当成断网。
  const notices: Record<string, string> = {
    network: "检查网络后手动重新运行",
    timeout: "本平台已停止等待，不保证供应商已停止计算",
    stopped: "按用户要求停止，不自动重试"
  };
  return { status: code === "stopped" ? "stopped" : "failed", reason: code, notice: notices[code] ?? "检查服务状态", rowIds: [] };
}
const rows: Sale[] = await course.tool("query_sales", { month: "2026-10", region: "华东" }, "after_model");
return { status: "completed", reason: null, notice: null, rowIds: rows.map(row => row.id) };`;
const five = lesson(5, "分别说明断网、超时和主动取消的原因，并在结束后停止工具调用。", {
  why: ["断网是连接失败，超时是本平台停止等待，主动取消则是用户要求停止。三种情况都会结束当前流程，但后续处理不同。**用户取消后自动重试，会违背他的停止意图。**"],
  change: ["起点把所有错误都归为 network。改为根据课程提供的错误前缀判断原因，并在 catch 中直接返回；**只有模型调用成功后才执行工具。**练习接口没有 course.signal，网页的停止按钮会通过执行器的 AbortSignal 终止运行。", "模拟的 stopped 用来练习怎样提示用户。实际点击停止时，执行器会把结果设为 stopped，练习代码不能在 catch 中把它改成完成。达到总时间限制时，同样由执行器保留 limited 状态。"],
  task: ['依次检查 network、timeout、stopped 和正常响应。三个故障组均只有 1 次模型请求、0 次工具调用；正常组才查询并取得 s5/s6。', "在普通运行中点击停止，可在网页执行器轨迹看结束原因。即使曾取得部分结果，也不能承诺供应商已经停止计算或消耗。"],
  criteria: ["提示是否说清是连接失败、等待超时，还是用户主动停止？", "结束后是否不再调用工具，用户主动停止后是否没有自动重试？"], good: '用户已停止。本平台不再派发；已经取得的轨迹保留。', bad: '用户取消就是网络不好，立即重新发起请求。',
}, { starter: connectivity.replace('const code = codeOf(error);', 'const code: string = "network";'), reference: connectivity, failureCode: connectivity.replace('const code = codeOf(error);', 'const code: string = "network";'), simulation: sim({ error: 'network：模拟断网' }), hints: ['停止是用户意图，不能变成网络诊断。', 'codeOf(error) 读取前缀；三种 notice 分开，catch 直接 return。'], sampleOutput: 'failed / network / 检查网络后手动重新运行；后续工具 0 次。', checks: [
  ...[{ code: 'network', status: 'failed', notice: '检查网络后手动重新运行' }, { code: 'timeout', status: 'failed', notice: '本平台已停止等待，不保证供应商已停止计算' }, { code: 'stopped', status: 'stopped', notice: '按用户要求停止，不自动重试' }].map(item => ({ id: item.code, label: `${item.code} 的反馈与停止派发`, simulation: sim({ error: `${item.code}：模拟故障` }), expected: { status: item.status, reason: item.code, notice: item.notice, rowIds: [] }, events: [requests(1), tools(0), count('error', 1)] })),
  { id: 'connected', label: '成功响应后才执行后续查询', simulation: normal, expected: { status: 'completed', reason: null, notice: null, rowIds: ['s5', 's6'] }, events: [requests(1), tools(1), ...queried(east, eastRows)] },
] });

const streaming = `${errorCode}
// 缓冲区放在 try 外，中断后也能读取已经收到的内容。
let partialText = "";
try {
  for await (const delta of course.stream({ input: "用一句话展示华东 10 月销售额 1800 元" })) {
    partialText += delta;
  }
  return { businessStatus: "completed", partialText, reason: null, usableAsFinal: true };
} catch (error) {
  // 这里处理未完成的流，检查部分文字是否保留、是否仍被标成最终答案。
  return { businessStatus: "partial", partialText, reason: codeOf(error), usableAsFinal: false };
}`;
const six = lesson(6, '保留已经收到的流式片段，并把未完成答案明确标为部分结果。', {
  why: ["流中断前收到的文本，可以帮助你排查问题。清空它会丢掉线索，但只要有文字就显示完成，又会把半句话当成最终答案。**已收到的文本和是否完成，要分别记录。**"],
  change: ["把 partialText 声明在 try 外，每收到一个 delta 就追加。只有完整读完流，才设置 usableAsFinal=true；**catch 要保留已有文本和错误原因。**故障样例在第三个片段之前断开，所以结果里不能出现尚未收到的“1800 元”。"],
  task: ["起点在 catch 清空 partialText，先观察网页执行器 text-delta 已有两条而返回值为空。修复后返回“华东 10 月销售额”、partial、network。", "检查还会模拟在第一个片段到来前断开，此时文本为空，状态仍是 partial。正常流则完整返回“华东 10 月销售额 1800 元”。要根据流的结束状态判断是否完成，不能只看收到多少文字。"],
  criteria: ['中断前片段是否按顺序保留，且没有追加未收到的金额？', '是否同时标出部分结果与失败原因，不把半句话当完整答案？'], good: '已收到“华东10月销售额”；连接中断，此段未完成，不能作为最终金额依据。', bad: '已有几个字，所以报告已完成，金额按常识补成 1800 元。',
}, { starter: streaming.replace('businessStatus: "partial", partialText,', 'businessStatus: "partial", partialText: "",'), reference: streaming, failureCode: streaming.replace('businessStatus: "partial", partialText,', 'businessStatus: "completed", partialText,'), simulation: sim({ deltas: ['华东10月', '销售额', '1800元'], error: 'network：模拟流中断', failAfterChunks: 2, delayMs: 8 }), hints: ["网页执行器已有片段，错误发生时不应该重置缓冲区。", '缓冲区声明在 try 外；catch 返回原 partialText，同时 usableAsFinal=false。'], sampleOutput: 'partial / 华东10月销售额 / network / usableAsFinal=false。', checks: [
  { id: 'interrupted', label: '保留两块内容与网络失败', expected: { businessStatus: 'partial', partialText: '华东10月销售额', reason: 'network', usableAsFinal: false }, events: [requests(1), count('text-delta', 2), count('model-response', 0), count('error', 1)] },
  { id: 'before-first-chunk', label: '第一块之前失败也不能声明完整', simulation: sim({ deltas: ['华东'], error: 'stream_interrupted：模拟断流', failAfterChunks: 0 }), expected: { businessStatus: 'partial', partialText: '', reason: 'stream_interrupted', usableAsFinal: false }, events: [requests(1), count('text-delta', 0), count('error', 1)] },
  { id: 'complete-stream', label: '只有正常结束才得到完整答案', simulation: sim({ deltas: ['华东10月', '销售额', '1800元'] }), expected: { businessStatus: 'completed', partialText: '华东10月销售额1800元', reason: null, usableAsFinal: true }, events: [requests(1), count('text-delta', 3), count('model-response', 1), count('error', 0)] },
] });

const structured = `const reply = await course.model({ input: "返回 JSON：amountCents 非负整数，sourceIds 非空字符串数组" });
// 先区分 JSON 语法错误，再检查解析后的字段。
let parsed: unknown;
try { parsed = JSON.parse(reply.output_text); }
catch { return { status: "parse_error", field: "$", amountYuan: null, sourceIds: [] }; }
if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
  return { status: "schema_error", field: "$", amountYuan: null, sourceIds: [] };
// 对象通过初步检查后，还要检查金额类型与来源数组。
const value = parsed as Record<string, unknown>;
if (typeof value.amountCents !== "number" || !Number.isInteger(value.amountCents) || value.amountCents < 0)
  return { status: "schema_error", field: "amountCents", amountYuan: null, sourceIds: [] };
if (!Array.isArray(value.sourceIds) || value.sourceIds.length === 0 || !value.sourceIds.every(id => typeof id === "string" && id.length > 0))
  return { status: "schema_error", field: "sourceIds", amountYuan: null, sourceIds: [] };
return { status: "completed", field: null, amountYuan: value.amountCents / 100, sourceIds: value.sourceIds };`;
const seven = lesson(7, "分清 JSON 无法解析和字段不符合要求两类错误，避免用无效金额继续计算。", {
  why: ["JSON.parse 只回答语法是否合法。{\"amountCents\":\"很多\"} 能解析，却不能除以 100 作为金额。**as 类型断言也只影响编辑器，不会替你检验运行时数据。**"],
  change: ["沿用 0.9 的顺序：**先解析 JSON，再检查对象、非负整数金额和非空来源数组。**这些检查已提供，本节只修错误位置的分类。解析失败记为 parse_error/$；字段不合法则记为 schema_error 和具体字段。"],
  task: ['默认少一个右括号，返回 parse_error/$。补成合法 JSON 后再试 amountCents 为字符串，应该是 schema_error/amountCents。', "检查还包含负数金额和空来源。这些情况都不能给出金额答案，也不会调用工具。合法的 180000 分应换算成 1800 元，替换为 90000 分后应得到 900 元。"],
  criteria: ['是否准确区分无法解析与可解析但字段非法？', '金额转换是否只使用通过结构校验的数据，来源是否保留？'], good: 'JSON 可解析，但 amountCents 必须是非负整数；尚未得到可用金额。', bad: 'JSON.parse 没报错，直接 Number("很多") 后生成销售报告。',
}, { starter: structured.replace('status: "parse_error"', 'status: "schema_error"'), reference: structured, failureCode: structured.replace('status: "parse_error"', 'status: "schema_error"'), simulation: sim({ response: response('{"amountCents":180000') }), hints: ['错误发生在 JSON.parse，还是读取 amountCents 时？', 'parse 的 catch 返回 parse_error；字段校验在 parse 成功后单独执行。'], sampleOutput: 'parse_error / field=$ / amountYuan=null；未派发工具。', checks: [
  { id: 'syntax', label: '少括号定位解析阶段', expected: { status: 'parse_error', field: '$', amountYuan: null, sourceIds: [] }, events: [requests(1), tools(0)] },
  ...[{ id: 'string-amount', value: { amountCents: '很多', sourceIds: ['s5'] }, field: 'amountCents' }, { id: 'negative', value: { amountCents: -1, sourceIds: ['s5'] }, field: 'amountCents' }, { id: 'no-sources', value: { amountCents: 180000, sourceIds: [] }, field: 'sourceIds' }].map(item => ({ id: item.id, label: `${item.id} 不进入金额计算`, simulation: sim({ response: response(JSON.stringify(item.value)) }), expected: { status: 'schema_error', field: item.field, amountYuan: null, sourceIds: [] }, events: [requests(1), tools(0)] })),
  ...[{ cents: 180000, yuan: 1800, ids: ['s5', 's6'] }, { cents: 90000, yuan: 900, ids: ['s7'] }].map(item => ({ id: `valid-${item.cents}`, label: `合法 ${item.cents} 分转换且保留来源`, simulation: sim({ response: response(JSON.stringify({ amountCents: item.cents, sourceIds: item.ids })) }), expected: { status: 'completed', field: null, amountYuan: item.yuan, sourceIds: item.ids }, events: [requests(1), tools(0)] })),
] });

const preflight = `${validate}
${getAction}
// 本课检查这道校验与实际工具调用的先后顺序。
if (!validFilters(args)) return { ok: false, code: "validation_error", callId: call.call_id, amountCents: null, rowIds: [] };
const rows: Sale[] = await course.tool(call.name, args, call.call_id);
return { ok: true, code: null, callId: call.call_id, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };`;
const preflightFailure = preflight.replace('if (!validFilters(args))', 'await course.tool(call.name, args, call.call_id);\nif (!validFilters(args))');
const eight = lesson(8, "调用工具前拒绝无效月份和多余字段，让非法参数无法进入工具函数。", {
  why: ["**工具执行后才检查参数，无法撤销已经发生的副作用。**本课工具虽然只读，**仍要先解析、再校验、最后调用工具。**模型输出或 JSON Schema 描述都不能代替运行时检查。"],
  change: ["validFilters 会检查月份范围、地区可选值，以及是否含有多余字段。起点在校验前就调用了一次工具，即使最后报错，工具也已经执行过。删掉这次提前调用，只保留校验通过后的那一次 await。"],
  task: ["先看起点的 tool-call：无效月份 2026-13 已经被传给工具。修复后应直接返回 validation_error，执行器记录的工具调用次数为 0。", '检查还提交合法月份加 execute 字段、未知地区和正常华南。只有正常组执行 1 次并得到 120000 分、s7/s8；不能只检查字符串形状或总是拒绝。'],
  criteria: ["无效参数是否在调用任何工具之前就被拒绝？", "合法参数是否只执行一次查询，并使用工具实际返回的记录和金额？"], good: 'month=2026-13 未通过校验，本次工具执行 0 次；更正为 10 月后再查询。', bad: '先执行工具，再发现参数错误；最后打印“已拦截”。',
}, { starter: preflightFailure, reference: preflight, failureCode: preflightFailure, simulation: sim({ response: decision(action('bad', { ...east, month: '2026-13' })) }), hints: ['对照 tool-call 发生在 validFilters 之前还是之后。', 'return 拦截分支必须在唯一一次 course.tool 之前；非法参数不能先交给工具试错。'], sampleOutput: 'ok=false / validation_error / callId=bad；工具派发 0 次。', checks: [
  { id: 'month', label: '13 月在工具前被拒绝', expected: { ok: false, code: 'validation_error', callId: 'bad', amountCents: null, rowIds: [] }, events: [requests(1), tools(0)] },
  ...[{ id: 'extra', args: { ...east, execute: 'not-allowed' } }, { id: 'region', args: { ...east, region: '未知' } }].map(item => ({ id: item.id, label: `${item.id} 不执行任何工具`, simulation: sim({ response: decision(action(item.id, item.args)) }), expected: { ok: false, code: 'validation_error', callId: item.id, amountCents: null, rowIds: [] }, events: [requests(1), tools(0)] })),
  { id: 'valid-south', label: '合法华南执行一次并给出数据依据', simulation: sim({ response: decision(action('south', south)) }), expected: { ok: true, code: null, callId: 'south', amountCents: 120000, rowIds: ['s7', 's8'] }, events: [requests(1), tools(1), ...queried(south, southRows)] },
] });

const toolBoundary = `${getAction}
try {
  const rows: Sale[] = await course.tool(call.name, args, call.call_id);
  return { ok: true, callId: call.call_id, error: null,
    data: { amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) } };
} catch {
  // 工具失败时没有取得可用金额，保留调用编号和明确的失败原因。
  return { ok: false, callId: call.call_id, error: { code: "data_unavailable", message: "数据查询未完成" }, data: null };
}`;
const brokenTool = { ...normal, tools: { query_sales: { kind: 'error' as const, error: 'data_unavailable：模拟数据源故障', delayMs: 1 } } };
const nine = lesson(9, "工具出错后，返回对应调用的失败原因，分清没查到记录和根本没取得数据。", {
  why: ["工具抛错后，调用方需要知道是哪次操作失败、有没有取得数据，以及接下来能做什么。返回 [] 会让人误以为查询成功但没有记录；**返回 0 则会让人误以为已经查到了零销售额。**"],
  change: ["返回 {ok:false,error,data:null}，用 call_id 对应原来的调用，并向用户说明“数据查询未完成”。**返回值和模型上下文中都不要包含原始堆栈或内部路径。**课程工具已经提供安全的模拟错误；自己接入真实工具时，也要先清理错误内容再向外返回。"],
  task: ['起点把失败转换成 ok=true/0 分，运行后可见工具 error 与返回值矛盾。修改 catch 后要求 error.code=data_unavailable、callId=east、data=null。', '正常对照会查询华南，得到 120000 分；空集对照则 ok=true、0 分。检查三条分支并确认每次只有一个实际工具调用，没有自动重试。'],
  criteria: ['失败结果是否带原 call_id，且不含伪造金额？', "是否分清查询成功但没有记录与读取失败，并只展示允许公开的错误信息？"], good: 'east 查询失败：data_unavailable；尚未取得金额，不能报告零销售。', bad: '读取失败就返回 []，这样报告能继续显示零元。',
}, { starter: toolBoundary.replace('ok: false, callId: call.call_id, error: { code: "data_unavailable", message: "数据查询未完成" }, data: null', 'ok: true, callId: call.call_id, error: null, data: { amountCents: 0, rowIds: [] }'), reference: toolBoundary, failureCode: toolBoundary.replace('ok: false, callId: call.call_id, error: { code: "data_unavailable", message: "数据查询未完成" }, data: null', 'ok: true, callId: call.call_id, error: null, data: { amountCents: 0, rowIds: [] }'), simulation: brokenTool, hints: ["网页执行器 tool error 与 ok=true 矛盾，先修 catch。", '失败分支不返回金额：ok=false、data=null，并保留 call.call_id。'], sampleOutput: 'ok=false；callId=east；error=data_unavailable；data=null。', checks: [
  { id: 'tool-failure', label: '实际工具错误保留调用关联而非零金额', expected: { ok: false, callId: 'east', error: { code: 'data_unavailable', message: '数据查询未完成' }, data: null }, events: [requests(1), tools(1), count('tool-result', 0), { kind: 'error', label: 'query_sales 失败' }] },
  { id: 'south-success', label: '恢复后的合法查询有数据依据', simulation: sim({ response: decision(action('south', south)) }), expected: { ok: true, callId: 'south', error: null, data: { amountCents: 120000, rowIds: ['s7', 's8'] } }, events: [requests(1), tools(1), ...queried(south, southRows)] },
  { id: 'empty-success', label: '真实空集仍是成功', simulation: sim({ response: decision(action('empty', { ...east, month: '2026-12' })) }), expected: { ok: true, callId: 'empty', error: null, data: { amountCents: 0, rowIds: [] } }, events: [requests(1), tools(1), count('tool-result', 1), count('error', 0)] },
] });

const parameterFeedback = { ok: false, code: 'invalid_month', field: 'month', allowed: 'YYYY-MM，月份 01 到 12', action: 'repair_arguments' };
const routeError = `${errorCode}
${validate}
const context: unknown[] = [{ role: "user", content: "查询 2026-10 华东销售额" }];
try {
  const reply = await course.model({ input: context, tools: ${JSON.stringify([query])} });
  const call = reply.output.find(item => item.type === "function_call");
  if (!call?.arguments || !call.call_id || !call.name) throw new Error("missing_action");
  const args: unknown = JSON.parse(call.arguments);
  if (!validFilters(args)) {
    const feedback = ${JSON.stringify(parameterFeedback)};
    context.push(...reply.output);
    // 反馈保留原调用编号；查询成功和失败都要说明对应的是哪次请求。
    context.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(feedback) });
    // 只观察一次修订建议；本课不建立自动纠错循环。
    const next = await course.model({ input: context, tools: ${JSON.stringify([query])} });
    const proposed = next.output.find(item => item.type === "function_call");
    return { recipient: "model", reason: "invalid_month", nextArguments: proposed?.arguments ? JSON.parse(proposed.arguments) : null, rowIds: [] };
  }
  const rows: Sale[] = await course.tool(call.name, args, call.call_id);
  return { recipient: "none", reason: null, nextArguments: null, rowIds: rows.map(row => row.id) };
} catch (error) {
  return { recipient: "user", reason: codeOf(error), nextArguments: null, rowIds: [] };
}`;
const routeSimulation = sim({ response: decision(action('bad_month', { ...east, month: '2026-13' })) }, { response: decision(action('revised')) });
const ten = lesson(10, "把模型能修改的参数错误交回模型，把配置和权限问题交给用户处理。", {
  why: ["模型可以根据字段错误重新提出参数，但不能替用户取得账户权限。**谁能修复这个问题，就把错误交给谁处理**，不要把所有原始异常都塞回模型上下文。"],
  change: ["给模型反馈参数错误时，要保留原 function_call，**并用同一个 call_id 追加 function_call_output**，说明出错的 field、允许范围和下一步可做的操作。起点写错了调用标识，模型因此无法对应这份反馈。", "本节仅向模型要一次修订建议，显示 nextArguments 后结束，不执行新建议。认证失败直接交给用户，模型不会得到密钥。第 12 章再学习怎样校验修复、重新执行并限制尝试次数。"],
  task: ['运行非法月份起点，检查第二次模型请求的 input。修正 call_id 后应看到原调用与结构化失败输出配对，建议参数为 2026-10/华东。', "认证或权限错误都只产生 1 次请求；参数合法时直接查询，不发送错误反馈。模拟器给出的修改建议是固定的，不能证明真实模型会修好问题。需要检查实际请求中是否说明了错误字段和可做的操作。"],
  criteria: ['错误反馈是否保留调用关联、字段和允许动作？', '配置错误是否交给用户，且没有向模型泄露凭据或产生额外请求？'], good: 'bad_month 的 month 不合法，允许修订参数；认证失败需用户检查配置。', bad: '不管什么错误都原样回传，让模型自己修复 Key。',
}, { starter: routeError.replace('call_id: call.call_id, output: JSON.stringify(feedback)', 'call_id: "wrong", output: JSON.stringify(feedback)'), reference: routeError, failureCode: routeError.replace('call_id: call.call_id, output: JSON.stringify(feedback)', 'call_id: "wrong", output: JSON.stringify(feedback)'), simulation: routeSimulation, hints: ['看第二次 input 中 function_call 与 function_call_output 的 call_id。', '失败反馈必须回答原调用：call_id=call.call_id；认证错误 catch 后直接返回用户。'], sampleOutput: 'recipient=model；reason=invalid_month；nextArguments={month:2026-10,region:华东}；工具未执行。', checks: [
  { id: 'model-feedback', label: '参数失败在第二次真实请求中正确配对', expected: { recipient: 'model', reason: 'invalid_month', nextArguments: east, rowIds: [] }, events: [requests(2), tools(0), { kind: 'model-request', inputItems: [action('bad_month', { ...east, month: '2026-13' }), { type: 'function_call_output', call_id: 'bad_month', output: JSON.stringify(parameterFeedback) }] }] },
  ...['authentication', 'permission'].map(code => ({ id: code, label: `${code} 终止并交给用户`, simulation: sim({ error: `${code}：模拟配置错误` }), expected: { recipient: 'user', reason: code, nextArguments: null, rowIds: [] }, events: [requests(1), tools(0), count('error', 1)] })),
  { id: 'already-valid', label: '合法参数不需要错误反馈', simulation: normal, expected: { recipient: 'none', reason: null, nextArguments: null, rowIds: ['s5', 's6'] }, events: [requests(1), tools(1), ...queried(east, eastRows)] },
] });

const budgetCode = `// 课堂额度与网页执行器上限分别存在，这里先主动预留资源。
const limits = course.data;
let steps = 0, requests = 0, outputUnits = 0;
// 保存已完成回合的结果，预算用尽时也要保留。
const evidence: string[] = [];
let reason: string | null = null;
for (let round = 0; round < 2; round++) {
  // 一个课堂回合需要模型和记录工具两步；固定样本输出预留 3 单位。
  if (steps + 2 > limits.maxSteps) { reason = "steps"; break; }
  if (requests + 1 > limits.maxRequests) { reason = "requests"; break; }
  if (outputUnits + 3 > limits.maxOutputUnits) { reason = "output"; break; }
  steps++; requests++;
  const reply = await course.model({ input: "本回合只输出三个 ASCII 字符", max_output_tokens: 3 });
  outputUnits += reply.usage?.output_tokens ?? reply.output_text.length;
  steps++;
  const saved: string = await course.tool("record", reply.output_text, "round_" + round);
  evidence.push(saved);
}
return { status: reason ? "limited" : "completed", reason, used: { steps, requests, outputUnits }, evidence };`;
const budgetSimulation: Simulation = { modelResponses: [{ response: { ...response('abc'), usage: { output_tokens: 3 } }, delayMs: 1 }, { response: { ...response('def'), usage: { output_tokens: 3 } }, delayMs: 1 }], tools: { record: { kind: 'echo', delayMs: 1 } } };
const eleven = lesson(11, "调用前检查步骤、请求和输出额度，额度不足时保留已有内容，并说明停止原因。", {
  why: ["模型请求次数、总步骤和输出额度要分别计算，因为一轮循环可能发出多个调用。**请求发出后再检查上限，已经消耗的额度就无法退回。**"],
  change: ["本课每轮会调用一次模型和一次记录工具，因此先预留 2 步、1 次请求，以及固定样本的 3 个输出单位。reason 说明哪项额度不足，evidence 保留已有结果。ASCII 样本提供了固定 usage，这种计数不能用于精确计算所有供应商的 Token 数。", "**你可以修改课堂限额，但不能取消执行器的上限。**实际触发超时、请求或输出超限时，执行器返回 limited；即使练习代码在 catch 中返回“completed”，也不能通过检查。参考实现使用更小的课堂限额，在触及执行器上限前主动退出。"],
  task: ['起点把有限结束写成 completed。分别检查 steps=2、requests=1、output=5；均只完成 abc，后续 def 的请求不应发出。', "资源充足对照为 4 步、2 请求、6 输出单位，保留 abc/def。比较网页执行器事件，不要把只打印“已达上限”当停止证据。"],
  criteria: ["是否在发出新调用前预留所需资源，并指出具体哪项额度不足？", "是否保留已完成的内容，并分清代码主动结束与执行器强制停止？"], good: '请求预算只够一轮，已保留 abc；第二轮未派发，本业务任务未完成。', bad: '先发第二次请求，再提醒请求预算只有一次；finally 显示成功。',
}, { starter: budgetCode.replace('reason ? "limited" : "completed"', '"completed"'), reference: budgetCode, failureCode: budgetCode.replace('reason ? "limited" : "completed"', '"completed"'), data: { maxSteps: 8, maxRequests: 1, maxOutputUnits: 12 }, simulation: budgetSimulation, hints: ['有 reason 就没有完成两轮任务，status 不应固定 completed。', "保留调用前的三项额度检查，根据 reason 返回 limited，不要清空 evidence。"], sampleOutput: 'limited / requests；used={steps:2,requests:1,outputUnits:3}；evidence=[abc]。', checks: [
  ...[{ reason: 'steps', limits: { maxSteps: 2, maxRequests: 4, maxOutputUnits: 12 } }, { reason: 'requests', limits: { maxSteps: 8, maxRequests: 1, maxOutputUnits: 12 } }, { reason: 'output', limits: { maxSteps: 8, maxRequests: 4, maxOutputUnits: 5 } }].map(item => ({ id: item.reason, label: `${item.reason} 限额前保留第一轮并停止新派发`, data: item.limits, expected: { status: 'limited', reason: item.reason, used: { steps: 2, requests: 1, outputUnits: 3 }, evidence: ['abc'] }, events: [requests(1), tools(1), { kind: 'tool-result' as const, label: 'record 返回', output: 'abc' }] })),
  { id: 'enough', label: '正常预算下完成两轮', data: { maxSteps: 4, maxRequests: 2, maxOutputUnits: 6 }, expected: { status: 'completed', reason: null, used: { steps: 4, requests: 2, outputUnits: 6 }, evidence: ['abc', 'def'] }, events: [requests(2), tools(2), count('tool-result', 2)] },
] });

const oldReal = { id: 'previous-real', mode: 'real', error: 'authentication', input: '查询 2026-10 华东' };
const switchData = { previous: oldReal, choice: 'switch_simulated', nextId: 'new-simulated', input: '查询 2026-10 华东' };
const modeChoices = `// 旧结果用于对照；新的运行不能继承旧的成功或模式标签。
const { previous, choice, nextId, input } = course.data;
const sameInput = input === previous.input;
// 先确认选择符合失败原因，再决定是否发起新请求。
const allowed = nextId !== previous.id && (
  (choice === "retry" && previous.error === "network" && sameInput && previous.mode === course.mode) ||
  (choice === "repair" && previous.error === "invalid_month" && !sameInput && previous.mode === course.mode) ||
  (choice === "switch_simulated" && course.mode === "simulated")
);
if (!allowed) return { previous, action: "rejected", next: null };
const reply = await course.model({ input });
return { previous, action: choice, next: { id: nextId, mode: course.mode, input,
  answer: reply.output_text, verifiedReal: false } };`;
const twelve = lesson(12, "根据原因选择重试原输入、修改输入后再运行，或主动切到模拟模式，并保留旧错误和验证范围。", {
  why: ["断网恢复后可以重发合理输入；月份 13 必须先改输入；没有 Key 时可主动选择模拟学习，但验证范围也随之改变。**三种动作都不能抹掉旧运行的失败原因。**"],
  change: ["data.previous 是给定的历史样本，用来对比前后结果，不是从浏览器中读出的实际运行记录。nextId 也只是教学标签，真实运行的 ID 和模式会由执行器在开始时确定。新结果读取 course.mode，同时原样保留 previous。", "起点沿用了历史记录的 real 标签，导致模拟结果被显示成真实验证通过。**修复后，模拟结果只说明流程经过了检查。**本节没有评审真实模型质量，因此 verifiedReal 始终是 false；即使真实请求成功，也仍要检查答案质量。"],
  task: ["默认样例从一次认证失败开始，明确选择 switch_simulated。新结果必须是 mode=simulated，同时保留旧的 authentication 错误。页面上也需要由用户手动选择模式，代码不会暗中执行 fallback。", '检查会换成 network 的相同输入重试、invalid_month 的修改后运行，以及对认证错误直接 retry 的反例。最后一种拒绝且不发请求。'],
  criteria: ['动作是否与失败原因一致，重试和修复是否有可核对的输入差异？', '是否保留旧失败、新运行模式和验证范围，而没有静默切换？'], good: '原真实运行认证失败。用户新开模拟运行验证流程，真实模型质量仍未验证。', bad: '真实 Key 无效后自动用模拟回答，并继续显示真实调用验证通过。',
}, { starter: modeChoices.replace('mode: course.mode, input,', 'mode: previous.mode, input,'), reference: modeChoices, failureCode: modeChoices.replace('mode: course.mode, input,', 'mode: previous.mode, input,'), data: switchData, simulation: sim({ response: response('模拟销售摘要') }), hints: ["历史运行的 mode 能代表本次网页执行器选择吗？", '新记录读取 course.mode；保留 previous，不更改旧错误，也不声称真实质量通过。'], sampleOutput: 'previous.error=authentication；action=switch_simulated；next.mode=simulated；verifiedReal=false。', checks: [
  { id: 'explicit-switch', label: '主动切模拟生成独立记录并保留真实失败', expected: { previous: oldReal, action: 'switch_simulated', next: { id: 'new-simulated', mode: 'simulated', input: switchData.input, answer: '模拟销售摘要', verifiedReal: false } }, events: [requests(1), { kind: 'model-request', input: { input: switchData.input } }] },
  ...[{ id: 'retry', error: 'network', before: '查询 2026-10 华东', after: '查询 2026-10 华东' }, { id: 'repair', error: 'invalid_month', before: '查询 2026-13 华东', after: '查询 2026-10 华东' }].map(item => {
    const previous = { id: `old-${item.id}`, mode: 'simulated', error: item.error, input: item.before };
    return { id: item.id, label: `${item.id} 输入与新记录可核对`, data: { previous, choice: item.id, nextId: `new-${item.id}`, input: item.after }, expected: { previous, action: item.id, next: { id: `new-${item.id}`, mode: 'simulated', input: item.after, answer: '模拟销售摘要', verifiedReal: false } }, events: [requests(1), { kind: 'model-request' as const, input: { input: item.after } }] };
  }),
  { id: 'no-blind-retry', label: '认证错误不能以相同输入盲目重试', data: { ...switchData, choice: 'retry' }, expected: { previous: oldReal, action: 'rejected', next: null }, events: [requests(0), tools(0)] },
] });

const repairAssistant = `${validate}
// 这里执行实际筛选，检查月份和地区是否共同限定了返回行。
function querySales(args: { month: string; region: string }) {
  const rows: Sale[] = course.data.rows.filter((row: Sale) => row.month === args.month && row.region === args.region);
  return { filters: args, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id), dataset: "course-sales-v1", unit: "分" };
}
course.registerTool("query_sales", querySales);
// 先对照本次问题的月份，修复后再继续检查实际筛选结果。
const requestedMonth = course.data.question.month;
const context: unknown[] = [{ role: "user", content: JSON.stringify(course.data.question) }];
const evidence: unknown[] = [];
for (let step = 0; step < 3; step++) {
  const reply = await course.model({ input: context, tools: ${JSON.stringify([query])} });
  const calls = reply.output.filter(item => item.type === "function_call");
  if (!calls.length) return { status: "completed", answer: reply.output_text, evidence, failure: null };
  context.push(...reply.output);
  for (const call of calls) {
    if (!call.arguments || !call.call_id || call.name !== "query_sales") throw new Error("invalid_action");
    const args: unknown = { ...JSON.parse(call.arguments), month: requestedMonth };
    if (!validFilters(args)) return { status: "failed", answer: null, evidence, failure: { code: "validation_error", field: "month", callId: call.call_id } };
    const result = await course.tool(call.name, args, call.call_id);
    evidence.push({ callId: call.call_id, ...result });
    // 反馈保留原调用编号；查询成功和失败都要说明对应的是哪次请求。
    context.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  }
}
return { status: "limited", answer: null, evidence, failure: { code: "steps" } };`;
const repairedSouth = { filters: south, amountCents: 120000, rowIds: ['s7', 's8'], dataset: 'course-sales-v1', unit: '分' };
const repairedSepSouth = { filters: { month: '2026-09', region: '华南' }, amountCents: 80000, rowIds: ['s3'], dataset: 'course-sales-v1', unit: '分' };
const challenge13Simulation = sim({ response: decision(action('south', south)) }, { response: response('2026-10 华南销售额 1200 元，来源 s7/s8。') });
const wrongFilter = repairAssistant.replace('row.month === args.month && row.region === args.region', 'row.month === args.month || row.region === args.region');
const brokenAssistant = wrongFilter.replace('const requestedMonth = course.data.question.month;', 'const requestedMonth = "2026-13";');
function repairedEvidence(callId: string, filters: object, result: object): EventRequirement[] {
  return [requests(2), tools(1), { kind: 'tool-call', label: 'query_sales', input: filters }, { kind: 'tool-result', label: 'query_sales 返回', output: result }, { kind: 'model-request', inputItems: [action(callId, filters), { type: 'function_call_output', call_id: callId, output: JSON.stringify(result) }] }];
}
const thirteen = lesson(13, "分两步修复错误：先改非法月份，再改筛选条件，并用运行记录确认华南答案正确。", {
  why: ["起点已经包含模型请求、工具实现与注册、带轮数上限的循环和上下文，可以直接运行。用户要查 2026-10 华南，代码却把月份写死为 2026-13。修好月份后，才能看到第二处 OR 筛选错误。**第一处报错消失后，还要继续检查业务结果。**"],
  change: ["第一步：把 requestedMonth 改为本次 question.month，保留前置校验。第二步：**querySales 要同时满足月份和地区，用 AND**；OR 会混入其它月份的华南以及 10 月其它地区。", "工具函数会通过 course.registerTool 注册并实际执行。检查器会核对工具收到的参数、返回的金额和记录编号，以及下一次模型请求里的反馈。只改 answer 或写死 1200，无法通过这些检查。"],
  task: ['运行起点：validation_error / field=month，工具 0 次。只修月份再运行：会看到工具实际返回错误集合，模拟文字仍可能声称 1200 元，因此必须读依据。', '修筛选后重新运行：s7/s8 合计 120000 分、1200 元，模型 2 次、工具 1 次。检查还换成 9 月华南以及替换数据，验证修复对不同输入都有效。'],
  criteria: ["修复后是否重新运行，确认第一个错误已消失，再通过返回的记录找出筛选问题？", "月份、地区、金额和来源是否一致，工具实际返回的结果是否带进了第二次请求？", '是否区分模拟文案、业务数据正确性和手动完成标记？'], good: '参数修复后检查行集合，再修 AND：10 月华南 s7/s8，1200 元；两次请求后结束。', bad: '输出文字改成 1200 元即可，工具仍混入全部 10 月和所有华南记录。',
}, { starter: brokenAssistant, reference: repairAssistant, failureCode: wrongFilter, data: { rows: salesData, question: south }, simulation: challenge13Simulation, hints: ['首个失败在参数适配器：用户要求的月份与 requestedMonth 是否一致？先不要改金额。', '只修月份后看 rowIds。月份与地区应同时成立，检查 filter 里的逻辑运算符。', '依次修 requestedMonth=course.data.question.month 与筛选条件的 &&；保留校验、实际工具调用和 call_id 反馈。'], sampleOutput: 'completed；1200 元；evidence: callId=south、filters=2026-10/华南、amountCents=120000、rowIds=[s7,s8]。', checks: [
  { id: 'fixed-south', label: '两个缺陷均修复，工具数据与上下文一致', expected: { status: 'completed', answer: '2026-10 华南销售额 1200 元，来源 s7/s8。', evidence: [{ callId: 'south', ...repairedSouth }], failure: null }, events: repairedEvidence('south', south, repairedSouth) },
  { id: 'changed-month', label: "迁移到 9 月华南仍只选正确记录", data: { rows: salesData, question: { month: '2026-09', region: '华南' } }, simulation: sim({ response: decision(action('sep-south', { month: '2026-09', region: '华南' })) }, { response: response('2026-09 华南销售额 800 元，来源 s3。') }), expected: { status: 'completed', answer: '2026-09 华南销售额 800 元，来源 s3。', evidence: [{ callId: 'sep-south', ...repairedSepSouth }], failure: null }, events: repairedEvidence('sep-south', { month: '2026-09', region: '华南' }, repairedSepSouth) },
  { id: 'changed-rows', label: "替换销售数据后真实计算而非硬编码 1200", data: { rows: [{ ...salesData[6], id: 'changed', amountCents: 7000 }, salesData[4]], question: south }, simulation: sim({ response: decision(action('south', south)) }, { response: response('新数据华南 70 元，来源 changed。') }), expected: { status: 'completed', answer: '新数据华南 70 元，来源 changed。', evidence: [{ callId: 'south', filters: south, amountCents: 7000, rowIds: ['changed'], dataset: 'course-sales-v1', unit: '分' }], failure: null }, events: repairedEvidence('south', south, { filters: south, amountCents: 7000, rowIds: ['changed'], dataset: 'course-sales-v1', unit: '分' }) },
] });

const comparisonTools = [query, { ...query, name: 'query_previous', description: '按指定月份与地区查询课程上期销售记录，金额单位为分。' }];
const octoberEvidence = { callId: 'october', filters: east, amountCents: 180000, rowIds: ['s5', 's6'] };
const septemberEvidence = { callId: 'september', filters: sep, amountCents: 150000, rowIds: ['s1', 's2'] };
const comparisonSimulation = sim({ response: decision(action('october')) }, { response: decision(action('september', sep, 'query_previous')) }, { response: response('华东9月至10月从1500元增至1800元，增长20%。') });
comparisonSimulation.tools!.query_previous = { kind: 'error', error: 'data_unavailable：模拟上期数据源故障', delayMs: 1 };
const partialAssistant = `${validate}
${errorCode}
const context: unknown[] = [{ role: "user", content: "比较2026-09与2026-10华东销售额并计算增长率" }];
// 已经查到的月份单独保留，后续查询失败也不应清空。
const completed: { callId: string; filters: { month: string; region: string }; amountCents: number; rowIds: string[] }[] = [];
for (let step = 0; step < 3; step++) {
  const reply = await course.model({ input: context, tools: ${JSON.stringify(comparisonTools)} });
  const calls = reply.output.filter(item => item.type === "function_call");
  if (!calls.length) {
    const current = completed.find(item => item.filters.month === "2026-10");
    // 比较需要两个月的依据；缺少基期时不能补一个增长率。
    const previous = completed.find(item => item.filters.month === "2026-09");
    if (!current || !previous || previous.amountCents === 0)
      return { businessStatus: "insufficient_data", completed, failure: null, unfinished: ["增长率"], growth: null };
    return { businessStatus: "completed", completed, failure: null, unfinished: [], growth: (current.amountCents - previous.amountCents) / previous.amountCents };
  }
  context.push(...reply.output);
  for (const call of calls) {
    if (!call.arguments || !call.call_id || !call.name) throw new Error("missing_action");
    const args: unknown = JSON.parse(call.arguments);
    if (!validFilters(args)) throw new Error("validation_error");
    try {
      const rows: Sale[] = await course.tool(call.name, args, call.call_id);
      completed.push({ callId: call.call_id, filters: args, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) });
      // 反馈保留原调用编号；查询成功和失败都要说明对应的是哪次请求。
      context.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(rows) });
    } catch (error) {
      return { businessStatus: completed.length ? "partial" : "failed", completed,
        failure: { callId: call.call_id, tool: call.name, code: codeOf(error) },
        unfinished: [args.month + " 查询", "增长率"], growth: null };
    }
  }
}
return { businessStatus: "limited", completed, failure: { code: "steps" }, unfinished: ["增长率"], growth: null };`;
const partialFailure = partialAssistant.replace('completed.length ? "partial" : "failed"', '"completed"').replace('unfinished: [args.month + " 查询", "增长率"], growth: null', 'unfinished: [], growth: 0');
const fullComparison = structuredClone(comparisonSimulation);
fullComparison.tools!.query_previous = { kind: 'query-sales', delayMs: 1 };
const fourteen = lesson(14, "第二次查询无法修复时结束运行，保留已取得的数据，并说明还有哪些任务没有完成。", {
  why: ["本挑战先查到 10 月华东 s5/s6、180000 分，再查询 9 月时发生 data_unavailable。**没有上一期金额就不能计算增长率。**已经成功的第一份数据值得保留，但它不足以支持完整比较。"],
  change: ["起点在 catch 中把增长率补成 0，还把状态写成 completed。**失败后应返回 partial**，保留 completed 里的已有数据、失败调用的 call_id 和工具名，列出尚未完成的查询与增长率计算，设置 growth=null，然后直接 return。", "参考代码处理了业务错误，所以程序本身可以正常返回。网页的“运行完成”表示代码已返回；businessStatus=partial 表示比较还没完成；检查通过说明停止方式符合规则；手动完成则只记录你的学习进度。"],
  task: ["默认运行应有 2 次模型请求、2 次工具调用和 1 次成功的工具返回。第二次工具失败后，不再出现第三次请求，但输出仍保留 10 月来源 s5/s6。", "检查还会提供两个对照：恢复上期数据后应得到 20%；上期查询成功但没有记录时，应返回 insufficient_data。工具读取失败时，不允许猜 0%/20%、清空已有数据或自动重试。"],
  criteria: ['部分结果与失败调用是否同时存在，已完成和未完成范围是否明确？', "缺少上期数据时，是否停止计算增长率，并且不再发出模型或工具调用？", '是否正确区分业务部分完成、程序正常返回、验收通过与学习打卡？'], good: '已完成10月华东查询：1800元，s5/s6。9月查询失败，增长率未计算；本次已停止。', bad: '9月查不到就当零；报告已完整完成，增长率0%。',
}, { starter: partialFailure, reference: partialAssistant, failureCode: partialFailure, simulation: comparisonSimulation, hints: ["先看第二次 tool error 后有没有新请求，再看 completed 是否还保留 10 月依据。", 'catch 应返回 partial、原 completed、带 call_id 的 failure、未完成项目，以及 growth=null。', '不要在 finally 改 completed，也不要把缺失数据补零；正常空集单独走 insufficient_data。'], sampleOutput: 'businessStatus=partial；completed: 10月华东180000分[s5,s6]；failure: september/data_unavailable；unfinished: 9月查询、增长率；growth=null。', checks: [
  { id: 'unrepaired', label: "未修复第二次失败仍保留 10 月并及时结束", expected: { businessStatus: 'partial', completed: [octoberEvidence], failure: { callId: 'september', tool: 'query_previous', code: 'data_unavailable' }, unfinished: ['2026-09 查询', '增长率'], growth: null }, events: [requests(2), tools(2), count('tool-result', 1), ...queried(east, eastRows), { kind: 'error', label: 'query_previous 失败' }, { kind: 'model-request', inputItems: [{ type: 'function_call_output', call_id: 'october', output: JSON.stringify(eastRows) }] }] },
  { id: 'recovered-source', label: '上期恢复后才可完成增长率', simulation: fullComparison, expected: { businessStatus: 'completed', completed: [octoberEvidence, septemberEvidence], failure: null, unfinished: [], growth: 0.2 }, events: [requests(3), tools(2), ...queried(east, eastRows), ...queried(sep, sepRows, 'query_previous'), count('error', 0)] },
  { id: 'empty-previous', label: '正常空集不是工具故障且不能作为除数', data: salesData.filter(row => row.month !== '2026-09'), simulation: fullComparison, expected: { businessStatus: 'insufficient_data', completed: [octoberEvidence, { callId: 'september', filters: sep, amountCents: 0, rowIds: [] }], failure: null, unfinished: ['增长率'], growth: null }, events: [requests(3), tools(2), count('tool-result', 2), { kind: 'tool-result', label: 'query_previous 返回', output: [] }, count('error', 0)] },
] });
fourteen.sections.push({ title: '基础篇完成后，业务助理还会怎样扩展', paragraphs: [
  '第 0～4 章已经练过模型调用、查询工具、连续追问和错误处理。现在可以用来源记录核对答案，也能说明一次任务为什么没有完成。这是整套业务助理的问答基础。',
  '**保留失败记录之后，第 5 章会继续保存任务的执行位置，让中断的任务能够恢复。**它会提供报告步骤和样例内容，先练习检查点与恢复；报告生成、审批与交付将在后续逐步串联。第 5 章目前尚未上线，可以先查看章节目标。',
] });
export const chapterFourLessons: Lesson[] = [one, two, three, four, five, six, seven, eight, nine, ten, eleven, twelve, thirteen, fourteen];
