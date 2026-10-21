import catalog from './catalog-data.json';
import { executionDeclarations, salesData } from './sales-data';
import type { Exercise, EventRequirement, Lesson, LessonSection, ModelQuality } from './types';
import type { FunctionCall, ModelResponse, Simulation } from '../execution/types';

const question = '2026-10 华东销售额是多少？';
const east = { month: '2026-10', region: '华东' };
const south = { month: '2026-10', region: '华南' };
const north = { month: '2026-10', region: '华北' };
const september = { month: '2026-09', region: '华东' };
const eastRows = [salesData[4], salesData[5]];
const southRows = [salesData[6], salesData[7]];
const northRows = [salesData[8], salesData[9]];
const septemberRows = [salesData[0], salesData[1]];
const queryTool = {
  type: 'function', name: 'query_sales', description: '按月份和地区读取课程销售记录，金额单位为分。',
  strict: true,
  parameters: { type: 'object', properties: { month: { type: 'string' }, region: { type: 'string' } }, required: ['month', 'region'], additionalProperties: false },
};
const prelude = `// 这是给模型看的工具说明，工具函数本身已由课程提供。
const tools = ${JSON.stringify([queryTool], null, 2)};
const question = ${JSON.stringify(question)};
`;
const instructions = '只查询用户指定的月份与地区。调用 query_sales 获得数据后才回答，金额由分换算为元，保留来源记录编号。不编造数据。';
const requestCode = `await course.model({ input: context, tools, instructions: ${JSON.stringify(instructions)} })`;
const declarations = `${executionDeclarations}
interface Sale { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number }
`;
const budget = { timeMs: 4000, outputChars: 16000, memoryBytes: 16 * 1024 * 1024, maxSteps: 16, maxRequests: 5, maxOutputTokens: 4000 };
function call(id: string, filters = east): FunctionCall {
  return { type: 'function_call', call_id: id, name: 'query_sales', arguments: JSON.stringify(filters) };
}
function decision(...calls: FunctionCall[]): ModelResponse { return { output_text: '', output: calls }; }
function answer(text: string): ModelResponse { return { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] }; }
function simulation(...responses: ModelResponse[]): Simulation {
  return { modelResponses: responses.map(response => ({ response, delayMs: 5 })), tools: { query_sales: { kind: 'query-sales', delayMs: 5 } } };
}
const normal = simulation(decision(call('call_east')), answer('2026-10 华东销售额为 1800 元，依据 s5、s6。'));
const alternate = simulation(decision(call('call_south', south)), answer('2026-10 华南销售额为 1200 元，依据 s7、s8。'));
const requests = (count: number): EventRequirement => ({ kind: 'model-request', min: count, max: count });
const toolCalls = (count: number): EventRequirement => ({ kind: 'tool-call', min: count, max: count });
function queried(filters: object, rows: typeof salesData): EventRequirement[] {
  return [{ kind: 'tool-call', label: 'query_sales', input: filters }, { kind: 'tool-result', label: 'query_sales 返回', output: rows }];
}
function feedback(id: string, filters: typeof east, rows: typeof salesData): EventRequirement {
  return { kind: 'model-request', inputItems: [
    call(id, filters), { type: 'function_call_output', call_id: id, output: JSON.stringify(rows) },
  ] };
}
function quality(criteria: string[], good: string, bad: string): ModelQuality {
  return { criteria, examples: [{ answer: good, assessment: "符合本节要求，数字和条件能在执行轨迹中核对。" }, { answer: bad, assessment: "不符合本节要求，需要对照轨迹找出缺失的条件或数据。模拟检查通过不代表真实模型的回答可靠。" }] };
}
const lessonPrerequisites = [
  [
    "已体验 0.1，并完成 0.5 的单次请求；真实调用选做课可跳过"
  ],
  [
    "看过 1.1 的工具执行；能阅读 try/catch"
  ],
  [
    "掌握 0.5 的请求和 0.9 的 JSON 字段检查"
  ],
  [
    "能按 1.3 读取 function_call，并区分 1.2 的成功和失败"
  ],
  [
    "能按 1.3 解析工具参数，并按 1.4 判断是否需要工具"
  ],
  [
    "已完成 1.5，能取得工具返回和原 call_id"
  ],
  [
    "已完成 1.4～1.6，能判断行动、执行工具并回传结果"
  ],
  [
    "已完成 1.7 的有限循环，理解 0.7 的请求预算"
  ],
  [
    "已完成 1.8，能在下一轮之前检查是否继续"
  ],
  [
    "已完成 1.6～1.9，能对应调用、结果与结束原因"
  ],
  [
    "已完成 1.5～1.10；能核对查询条件和来源"
  ],
  [
    "已完成 1.6～1.8，能检查反馈并限制请求次数"
  ]
];
function lesson(order: number, objective: string, sections: LessonSection[], exercise: Omit<Exercise, 'version' | 'checksVersion' | 'budget' | 'declarations' | 'data' | 'dataLabel'> & Partial<Pick<Exercise, 'budget'>>): Lesson {
  const entry = catalog.find(chapter => chapter.id === '1')!.lessons[order - 1];
  return {
    id: `1.${order}`, chapterId: '1', order, title: entry.title, objective,
    prerequisites: lessonPrerequisites[order - 1],
    minutes: order === 11 ? 20 : 10, status: 'published', version: order === 1 ? '2' : '1', sections,
    exercise: { version: order === 1 ? "2.1" : "1.1", checksVersion: '1', budget, declarations, data: salesData, dataLabel: '销售数据（整数分）', ...exercise },
  };
}

const observationReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
const response = ${requestCode};
// 工具调用在 output 中，不能只读取展示用的 output_text。
const action = response.output.find(item => item.type === "function_call");
if (!action?.name || !action.arguments || !action.call_id) throw new Error("missing_action");
const rows: Sale[] = await course.tool(action.name, JSON.parse(action.arguments), action.call_id);
context.push(...response.output);
// 结果使用原调用编号，模型才能知道它对应哪一次查询。
context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
return {
  observation: question,
  decision: action.name,
  action: { rowIds: rows.map(row => row.id), amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0) },
  feedback: context
};`;
const observationFailure = observationReference.replace('await course.tool(action.name, JSON.parse(action.arguments), action.call_id)', '[]');
const one = lesson(1, "运行一轮已经写好的查询，把用户问题、模型建议、工具结果和回传内容对应起来。", [
  { title: '一个问题为什么需要四个阶段', paragraphs: ["用户问“2026-10 华东销售额是多少”时，程序只收到了问题，还没有查到数据。模型可能建议调用 query_sales，但**提出查询建议，不等于已经拿到查询结果**。程序执行工具后，才会得到 s5、s6；把结果放进上下文，下一轮才能用上。", "本节先运行完整起点，把 observation、decision、action、feedback 四份内容对应起来，不要求自己补工具调用。工具描述、执行和结果回传都已写好；1.3～1.6 会逐步拆开。模拟替代模型输出，查询仍会实际执行。"] },
  { title: "观察结果怎样进入下一轮输入", paragraphs: ["运行后展开 feedback，找到用户问题、模型的调用请求和工具结果。**call_id 用来说明这份结果对应哪一次调用，不是商品编号。**现在先确认三者能对应起来，1.6 再练习回传代码。"], code: "context.push(...response.output);\n// 结果使用原调用编号，模型才能知道它对应哪一次查询。\ncontext.push({ type: \"function_call_output\", call_id: action.call_id, output: JSON.stringify(rows) });" },
  { title: "动手核对四个阶段", paragraphs: ["直接运行起点，展开模型返回，确认其中的 function_call 是查询请求。再看 action 与 feedback：默认应有 s5、s6，合计 180000 分，用户问题也仍在。暂时不需要修改 tools 或 rows 的计算。", '检查练习会换成华南决策，期待 s7、s8 与 120000 分。完成条件是请求 1 次、工具执行 1 次、反馈含原调用及实际结果；把“已查询”打印到控制台不能替代这些行为。'] },
  { title: '本轮结束后还缺什么', paragraphs: ["这一轮只准备好供模型继续使用的信息，还没有生成最终业务回答。1.2 先分清运行状态，1.3～1.5 再分别读取决策和执行工具，1.6 才发送带反馈的第二次请求。"] },
], {
  starter: observationReference, reference: observationReference, failureCode: observationFailure,
  hints: ["对照 observation、decision、action、feedback，找到同一次查询在各处留下的信息。", "起点已经完整。展开轨迹里的模型返回和 query_sales 返回，检查条件、记录与 call_id 是否对应；不用先改循环或工具定义。"],
  simulation: normal, sampleOutput: '观察：2026-10 华东销售额是多少？ → 决策：query_sales → 行动：s5、s6 / 180000 分 → 反馈：原调用与工具结果',
  modelQuality: quality(['是否把查询建议与已取得的数据分开描述？', '是否保留问题和工具结果的关联？'], '模型建议查询；程序已取得 s5、s6，可进入下一轮观察。', '模型说查询完成，所以销售额已经确定。'),
  checks: [
    { id: 'east-cycle', label: '实际完成华东的一轮观察与反馈', expected: { observation: question, decision: 'query_sales', action: { rowIds: ['s5', 's6'], amountCents: 180000 }, feedback: [{ role: 'user', content: question }, call('call_east'), { type: 'function_call_output', call_id: 'call_east', output: JSON.stringify(eastRows) }] }, events: [requests(1), toolCalls(1), ...queried(east, eastRows)] },
    { id: 'changed-decision', label: '响应改成华南时，行动与反馈随之变化', simulation: alternate, expected: { observation: question, decision: 'query_sales', action: { rowIds: ['s7', 's8'], amountCents: 120000 }, feedback: [{ role: 'user', content: question }, call('call_south', south), { type: 'function_call_output', call_id: 'call_south', output: JSON.stringify(southRows) }] }, events: [requests(1), toolCalls(1), ...queried(south, southRows)] },
  ],
});

const stateReference = `type Status = "idle" | "running" | "completed" | "failed";
const transitions: Status[] = ["idle"];
// 业务状态描述任务是否成功，和网页是否正常返回分别判断。
let runStatus: Status = "running";
transitions.push(runStatus);
let amountCents: number | null = null;
let error: string | null = null;
try {
  const rows: Sale[] = await course.tool("query_sales", { month: "2026-10", region: "华东" }, "state_query");
  amountCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
  runStatus = "completed";
} catch (cause) {
  runStatus = "failed";
  error = cause instanceof Error ? cause.message : String(cause);
}
// 核对业务状态与错误是否一致，程序返回不等于查询成功。
transitions.push(runStatus);
return { status: runStatus, transitions, amountCents, error };`;
const stateFailure = stateReference.replace('transitions.push(runStatus);\nreturn', 'runStatus = "completed";\ntransitions.push(runStatus);\nreturn');
const two = lesson(2, "用不同状态记录成功结果和失败原因，分清程序结束与任务成功。", [
  { title: '把结束原因放进结果', paragraphs: ['同样是代码不再执行，可能是得到了结果，也可能是工具报错。用空答案或一个 finished 布尔值会丢失这个区别。本节只调用已知查询，不让模型参与状态判断。', "idle 表示尚未开始，running 表示正在运行，**completed 和 failed 分别表示成功与失败，不能同时成立**。还没取得金额时，amountCents 保持 null。工具失败时返回 0，会让人误以为查询成功，只是销售额为零。"] },
  { title: '成功赋值必须在成功路径内', paragraphs: ["起点在 try/catch 后又把状态设成 completed，把 catch 中记下的失败覆盖了。删掉这次赋值，**只在工具成功返回、金额计算完成后设置成功状态。**finally 用来清理资源，不能用来判断业务是否成功。"], code: 'try {\n  // 取得并处理结果后：runStatus = "completed"\n} catch (cause) {\n  // runStatus = "failed"; 保留原因\n}' },
  { title: '动手比较两条转换路径', paragraphs: ['先运行正常查询，预期 idle → running → completed，amountCents 为 180000。点击检查练习，工具故障样例必须得到 idle → running → failed、data_unavailable，且金额仍为 null。', "检查会确认工具确实执行过，而且失败时没有成功的工具返回。只在结果里填写 completed，并不能通过检查。这一节先处理状态被错误覆盖的问题，第四章再详细介绍错误分类。"] },
  { title: '对照网页里的运行状态', paragraphs: ["return 对象里的 status 表示你写的业务流程是否成功。网页的“运行完成”只表示练习代码正常返回了对象，所以对象里的 status 仍可能是 failed。网页执行器还会记录“已停止／超限”；1.9 会继续比较这两层状态。"] },
], {
  starter: stateFailure, reference: stateReference, failureCode: stateFailure,
  hints: ['故障检查的 error 已保留，却仍显示 completed；检查 catch 后发生了什么。', '删除 try/catch 之后无条件完成的赋值。仅在成功路径设置 completed，catch 设置 failed。'],
  simulation: { modelResponses: [], tools: { query_sales: { kind: 'query-sales', delayMs: 5 } } },
  sampleOutput: '{ "status": "completed", "transitions": ["idle","running","completed"], "amountCents": 180000, "error": null }',
  checks: [
    { id: 'completed', label: '已取得结果才进入 completed', expected: { status: 'completed', transitions: ['idle', 'running', 'completed'], amountCents: 180000, error: null }, events: [requests(0), toolCalls(1), ...queried(east, eastRows)] },
    { id: 'failed', label: '工具失败保持 failed 与 null 金额', simulation: { modelResponses: [], tools: { query_sales: { kind: 'error', error: 'data_unavailable', delayMs: 5 } } }, expected: { status: 'failed', transitions: ['idle', 'running', 'failed'], amountCents: null, error: 'data_unavailable' }, events: [toolCalls(1), { kind: 'tool-result', min: 0, max: 0 }, { kind: 'error', label: 'query_sales 失败' }] },
    { id: 'empty-is-success', label: '合法空查询是完成，金额 0 与失败不同', data: [], expected: { status: 'completed', transitions: ['idle', 'running', 'completed'], amountCents: 0, error: null }, events: [toolCalls(1), { kind: 'tool-result', output: [] }] },
  ],
});

const decisionReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context = [{ role: "user", content: question }];
const response = ${requestCode};
// 工具调用在 output 中，不能只读取展示用的 output_text。
const action = response.output.find(item => item.type === "function_call");
if (!action?.name || !action.arguments || !action.call_id) throw new Error("missing_decision");
return { name: action.name, arguments: JSON.parse(action.arguments), callId: action.call_id };`;
const decisionFailure = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context = [{ role: "user", content: question }];
const response = ${requestCode};
return { answer: response.output_text };`;
const three = lesson(3, '发出包含问题与工具描述的一次模型请求，读取行动建议而不执行它。', [
  { title: "先让模型选择下一步", paragraphs: ["**把当前情况和可用工具交给模型，读取它建议的下一步行动。**这一节先做好一次决策，后面再执行工具、加入循环。分开检查后，更容易判断是选错了工具，还是工具执行出了问题。", "本节传给模型的 tools 已经写好，说明 query_sales 的名称、作用和参数。保留这段配置，只修改读取响应的部分；第 2 章再学习怎样设计工具描述。这里读取 function_call，不执行工具。"] },
  { title: '从 output 中寻找结构化行动', paragraphs: ["output_text 只包含文本。工具调用位于 output 中，带有 name、arguments 和 call_id；**arguments 是 JSON 字符串，解析后才能作为对象使用。**起点只返回文字，所以漏掉了工具调用建议。"], code: "// 工具调用在 output 中，不能只读取展示用的 output_text。\nconst action = response.output.find(item => item.type === \"function_call\");\nif (!action?.arguments) throw new Error(\"missing_decision\");\nconst args = JSON.parse(action.arguments);" },
  { title: "动手读取一次行动建议", paragraphs: ['把返回值改成 { name, arguments, callId }。默认预期 query_sales、2026-10／华东以及 call_east。执行轨迹应只有一次模型请求与返回，没有工具调用。', "检查会更换返回的地区和调用编号，也会确认请求带上了用户问题与工具定义。因此，返回值要读取本次响应，不能写死 call_east。本节只请求模型一次，find 之后不需要递归调用。"] },
  { title: '判断建议的质量', paragraphs: ['模拟响应固定给出工具建议，不能证明真实模型总会选择正确。切换真实模式后，核对月份、地区是否忠实、是否选择已提供的工具。没有调用项应明确失败，下一节才引入最终答案分支。'] },
], {
  starter: decisionFailure, reference: decisionReference, failureCode: decisionFailure,
  hints: ['展开模型返回，比较 output_text 与 output 内的 function_call。', '查找 function_call，校验名称、参数与 call_id 后返回；解析 arguments，不执行工具。'],
  simulation: normal, sampleOutput: '{ "name": "query_sales", "arguments": { "month": "2026-10", "region": "华东" }, "callId": "call_east" }',
  modelQuality: quality(['建议是否只使用开放的 query_sales？', '月份和地区是否与用户问题一致？', '是否避免声称尚未执行的查询已经完成？'], '请求查询 2026-10 华东，等待工具结果。', '已查到华南 1200 元，可以直接结束。'),
  checks: [
    { id: 'one-decision', label: '问题与工具描述进入唯一请求，返回行动建议', expected: { name: 'query_sales', arguments: east, callId: 'call_east' }, events: [requests(1), toolCalls(0), { kind: 'model-request', input: { tools: [queryTool] }, inputItems: [{ role: 'user', content: question }] }] },
    { id: 'changed-call', label: '读取变化的参数与 call_id', simulation: alternate, expected: { name: 'query_sales', arguments: south, callId: 'call_south' }, events: [requests(1), toolCalls(0)] },
  ],
});

const branchReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context = [{ role: "user", content: question }];
const response = ${requestCode};
// 先判断是否还有工具要执行，再判断有没有可交付的文本。
const calls = response.output.filter(item => item.type === "function_call");
if (calls.length > 0) return { status: "continue", callIds: calls.map(item => item.call_id) };
if (response.output_text.trim()) return { status: "completed", answer: response.output_text };
return { status: "failed", error: "no_action_or_answer" };`;
const branchFailure = branchReference.replace('if (response.output_text.trim()) return { status: "completed", answer: response.output_text };\nreturn { status: "failed", error: "no_action_or_answer" };', 'return { status: "completed", answer: response.output_text || "完成" };');
const four = lesson(4, "分别处理工具调用、最终答案和无效空响应，给每种情况返回正确状态。", [
  { title: '没有工具调用不等于任务完成', paragraphs: ["模型可能返回工具调用、可读答案，也可能只返回非文本上下文项。单纯检查 output 长度，无法判断是否有可交付的答案。**需要先找 function_call，再判断去掉空白后的 output_text**，最后处理没有行动也没有答案的情况。", "如果响应同时含“我来查询”与调用项，先进入继续分支。**那段文字是过程说明，不能抢先触发完成。**"] },
  { title: '让空响应暴露问题', paragraphs: ["起点使用 output_text || “完成”，会在模型没有给出答案时补上成功文案。把这个分支改为 failed / no_action_or_answer，后面才能继续检查是响应格式、请求条件还是预算出了问题。"], code: 'if (calls.length) return { status: "continue", callIds: calls.map(call => call.call_id) };\nif (response.output_text.trim()) return { status: "completed", answer: response.output_text };\nreturn { status: "failed", error: "no_action_or_answer" };' },
  { title: '动手跑完三路与一个混合响应', paragraphs: ['运行起点通常能进入 continue，因此单次运行看不出缺陷。检查练习还会提供最终文本、纯空白响应与“文字加调用”的响应。最终文本应原样保留，空响应应失败，混合响应应继续。', "所有样例都只请求模型一次，不执行工具。只有 completed 分支可以带上答案。检查要确认状态与实际结果一致，给空结果补一个非空字符串不能算完成。"] },
  { title: '终止判断的范围', paragraphs: ["本节只检查是否有可用文本，还没有判断答案的数据依据。金额和来源是否正确，会在 1.11 结合工具结果检查。空响应出现后，本节会结束运行，不自动重试，以免反复发送无效请求。"] },
], {
  starter: branchFailure, reference: branchReference, failureCode: branchFailure,
  hints: ['查看空响应那一项的 actual：“完成”是谁加上的？', '删除默认成功文案。先判断调用，再判断 trim 后的文本，最后返回明确失败原因。'],
  simulation: normal, sampleOutput: '{ "status": "continue", "callIds": ["call_east"] }',
  modelQuality: quality(['过程说明是否被误当成最终答复？', '无可用文本时是否承认尚未得到答案？', '最终金额是否仍有可核对依据？'], '当前需要查询数据，下一步执行 call_east。', '模型返回空内容；任务已完成，销售额是零。'),
  checks: [
    { id: 'continue', label: '调用项进入继续分支', expected: { status: 'continue', callIds: ['call_east'] }, events: [requests(1), toolCalls(0)] },
    { id: 'final-text', label: '保留最终文字而不再执行工具', simulation: simulation(answer('华东为 1800 元。')), expected: { status: 'completed', answer: '华东为 1800 元。' }, events: [requests(1), toolCalls(0)] },
    { id: 'empty', label: '只有空白或非文本项时明确失败', simulation: simulation({ output_text: '  ', output: [{ type: 'reasoning', id: 'reasoning_only' }] }), expected: { status: 'failed', error: 'no_action_or_answer' }, events: [requests(1), toolCalls(0)] },
    { id: 'mixed', label: '有过程文字的工具调用仍应继续', simulation: simulation({ output_text: '我来查询。', output: [call('mixed_south', south)] }), expected: { status: 'continue', callIds: ['mixed_south'] }, events: [requests(1), toolCalls(0)] },
  ],
});

const queryReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context = [{ role: "user", content: question }];
const response = ${requestCode};
// 工具调用在 output 中，不能只读取展示用的 output_text。
const action = response.output.find(item => item.type === "function_call");
if (action?.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("unsupported_action");
const filters = JSON.parse(action.arguments);
if (typeof filters.month !== "string" || typeof filters.region !== "string") throw new Error("invalid_filters");
const rows: Sale[] = await course.tool(action.name, filters, action.call_id);
return {
  filters, unit: "分",
  amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0),
  rowIds: rows.map(row => row.id)
};`;
const queryFailure = queryReference.replace('const filters = JSON.parse(action.arguments);', 'const filters = { month: "2026-10", region: "华东" };');
const five = lesson(5, "按模型给出的参数调用销售查询工具，用返回记录计算金额，并保留来源编号。", [
  { title: '调用已提供的工具，先不实现工具框架', paragraphs: ["课程已经提供 query_sales 工具。它读取右侧同一份十二条销售记录，按 month、region 等条件筛选。你需要取出模型给的参数，再调用这个工具。第 2 章会介绍如何注册工具、严格检查参数。", "**金额以整数分保存**，180000 分对应 1800 元。起点已经写好金额累计和来源提取，本节只练习把这次模型给出的 filters 传入工具；2.6、2.7 再拆开筛选与聚合。"] },
  { title: '删除固定条件，沿用这一轮的参数', paragraphs: ["起点把查询地区写死为华东，所以默认样例能过，换成华南或华北就会出错。解析 action.arguments 得到 filters，检查必要字段的类型，再传给执行器。执行器还会拒绝非法月份和多余的筛选字段。"], code: 'const filters = JSON.parse(action.arguments);\nconst rows: Sale[] = await course.tool(action.name, filters, action.call_id);' },
  { title: '动手查三个地区与一份空数据', paragraphs: ['默认华东应返回 s5、s6，总额 180000 分；华南应为 s7、s8 / 120000 分；华北应为 s9、s10 / 90000 分。检查器切换模型决策，要求实际 tool-call 输入也跟着变化。', "空数据合法返回 0 与 []。若查询失败则会抛错，**不要用 catch 返回 [] 把故障变成零销售额。**完成条件包括筛选条件、金额、单位、行号和一次真实工具调用。"] },
  { title: '核对参数比核对句子更早', paragraphs: ["模型可能选错地区，而程序照着错误参数完成了查询。本节自动检查只验证代码有没有按模型决策执行。使用真实模型时，还要对照用户原问题，检查月份和地区是否选对；1.11 会把这两部分一起验收。"] },
], {
  starter: queryFailure, reference: queryReference, failureCode: queryFailure,
  hints: ['华东通过但其他地区失败，说明查询条件可能写死了。', '从 action.arguments 解析 filters，并把同一对象传给 course.tool；金额与行号从 rows 计算。'],
  simulation: normal, sampleOutput: '{ "filters": { "month": "2026-10", "region": "华东" }, "unit": "分", "amountCents": 180000, "rowIds": ["s5","s6"] }',
  modelQuality: quality(['查询地区与月份是否对应原问题？', '金额单位与来源记录是否明确？', '空数据与工具异常是否被区别表达？'], '按 2026-10 华东条件读取 s5、s6，共 180000 分。', '查询失败，说明这个地区没有销售。'),
  checks: [
    { id: 'east', label: '华东 180000 分来自 s5/s6', expected: { filters: east, unit: '分', amountCents: 180000, rowIds: ['s5', 's6'] }, events: [requests(1), toolCalls(1), ...queried(east, eastRows)] },
    { id: 'south', label: '华南决策实际查询华南', simulation: alternate, expected: { filters: south, unit: '分', amountCents: 120000, rowIds: ['s7', 's8'] }, events: [requests(1), toolCalls(1), ...queried(south, southRows)] },
    { id: 'north', label: '华北决策得到不同金额和行号', simulation: simulation(decision(call('call_north', north))), expected: { filters: north, unit: '分', amountCents: 90000, rowIds: ['s9', 's10'] }, events: [requests(1), toolCalls(1), ...queried(north, northRows)] },
    { id: 'empty', label: '正常空数据返回 0 与空来源', data: [], expected: { filters: east, unit: '分', amountCents: 0, rowIds: [] }, events: [requests(1), toolCalls(1), ...queried(east, [])] },
  ],
});

const feedbackReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
const response = ${requestCode};
// 工具调用在 output 中，不能只读取展示用的 output_text。
const action = response.output.find(item => item.type === "function_call");
if (action?.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("missing_call");
const rows: Sale[] = await course.tool(action.name, JSON.parse(action.arguments), action.call_id);
context.push(...response.output);
// 结果使用原调用编号，模型才能知道它对应哪一次查询。
context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
const final = ${requestCode};
if (!final.output_text.trim()) throw new Error("no_answer");
return { answer: final.output_text, rowIds: rows.map(row => row.id) };`;
const feedbackFailure = feedbackReference.replace('call_id: action.call_id, output:', 'call_id: "wrong_call", output:');
const six = lesson(6, "在下一次请求中带上原始工具调用和结果，并用同一个 call_id 把两者对应起来。", [
  { title: '模型不能看到你程序里的局部变量', paragraphs: ["工具拿到 rows 后，模型不会自动知道 rows 的值。**第二次请求需要显式携带上下文。**只发送一个 180000，既没有金额单位，也无法知道它对应哪次查询。", "Responses 用 call_id 把工具调用和结果对应起来：**先保留模型原始 function_call，再追加 type 为 function_call_output 的条目**。把工具结果转成字符串，填入这个条目的 output。"] },
  { title: '保留原项，再追加结果', paragraphs: ["下一次请求要保留完整的 response.output，结果也要使用原来的调用标识。起点把结果标成了 wrong_call，无法对应原调用。模拟器虽然仍可能给出正确答案，检查器却会从实际请求中发现这个错误。"], code: "context.push(...response.output);\n// 结果使用原调用编号，模型才能知道它对应哪一次查询。\ncontext.push({ type: \"function_call_output\", call_id: action.call_id, output: JSON.stringify(rows) });\nconst final = await course.model({ input: context, tools });" },
  { title: '动手在第二次请求里找证据', paragraphs: ['运行起点，观察为什么“输出有 1800 元”仍不能通过检查。修正 call_id，展开第二个模型请求，确认有原用户问题、call_east 和同标识的结果；结果包含 s5、s6 的原始金额。', '完成条件是恰好两个模型请求、一个真实查询、第二次请求的调用与结果配对，以及答复来源来自本次 rows。检查会更换调用标识、地区和模型答复，不能靠固定一份文本通过。'] },
  { title: '接口配对与答案质量分别检查', paragraphs: ["模拟器按预设顺序返回内容，即使上下文写错，也可能继续给出答案。检查器因此会读取执行器记录的实际请求，核对调用和结果是否配对。供应商能否接收这些内容、最终答案是否准确，还需要真实调用验证；不同供应商支持的上下文项目也可能不同。"] },
], {
  starter: feedbackFailure, reference: feedbackReference, failureCode: feedbackFailure,
  hints: ['对照第一个模型返回的 call_id 与第二个模型请求内结果的 call_id。', '结果必须复用 action.call_id，同时保留 ...response.output；output 取 JSON.stringify(rows)。'],
  simulation: normal, sampleOutput: '{ "answer": "2026-10 华东销售额为 1800 元，依据 s5、s6。", "rowIds": ["s5","s6"] }',
  modelQuality: quality(['最终数字能否追溯到这次 function_call_output？', '条件、金额单位与来源是否完整？', '是否把模拟流程通过与真实供应商已验证分开？'], '2026-10 华东销售额为 1800 元，依据本次查询的 s5、s6。', '180000 元，来源是模型记忆。'),
  checks: [
    { id: 'paired-east', label: '第二次请求真实携带 call_east 与 s5/s6', expected: { answer: '2026-10 华东销售额为 1800 元，依据 s5、s6。', rowIds: ['s5', 's6'] }, events: [requests(2), toolCalls(1), ...queried(east, eastRows), feedback('call_east', east, eastRows)] },
    { id: 'paired-south', label: '变化的调用标识、结果与答复仍正确配对', simulation: alternate, expected: { answer: '2026-10 华南销售额为 1200 元，依据 s7、s8。', rowIds: ['s7', 's8'] }, events: [requests(2), toolCalls(1), ...queried(south, southRows), feedback('call_south', south, southRows)] },
  ],
});

const loopReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
// 循环上限已提供；本课还要检查得到答案时能否立即结束。
const maxSteps = 3; // 课堂循环轮数；网页还会独立限制请求、时间和输出。
let toolCount = 0;
for (let step = 1; step <= maxSteps; step++) {
  const response = ${requestCode};
  context.push(...response.output);
  // 调用项和最终文本走不同分支，先处理尚未执行的调用。
  const calls = response.output.filter(item => item.type === "function_call");
  if (calls.length === 0) {
    if (!response.output_text.trim()) throw new Error("no_action_or_answer");
    return { status: "completed", answer: response.output_text, steps: step, toolCount };
  }
  for (const action of calls) {
    if (action.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("unsupported_action");
    const rows: Sale[] = await course.tool(action.name, JSON.parse(action.arguments), action.call_id);
    toolCount++;
    // 这份结果沿用原调用编号，下一轮才能与查询对应。
    context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
  }
}
return { status: "limited", reason: "max_steps", steps: maxSteps, toolCount };`;
const loopFailure = loopReference.replace('return { status: "completed", answer: response.output_text, steps: step, toolCount };', 'console.log(response.output_text);\n    continue; // 故障：拿到答案仍请求下一轮。');
const seven = lesson(7, "把模型请求、工具执行和结果反馈放进有轮数上限的循环，得到答案后退出。", [
  { title: '让同一份上下文进入下一轮', paragraphs: ["前一节手写了两次请求，现在把“请求 → 判断 → 行动 → 反馈”放进 for 循环。**context 在循环外建立**，因此第二轮能看到第一轮工具结果；如果每轮重建 context，模型会反复面对最初的问题。", "每轮先保留 response.output。有调用时执行工具并补回结果；**没有调用且有有效文本，就返回答案并结束。**本节先观察一个查询；遍历多个调用的代码已经提供，2.10 再检查多个调用和部分失败。循环外的 max_steps 表示未在轮数上限内完成。"] },
  { title: '结束条件与上限缺一不可', paragraphs: ["起点拿到答案后只打印文字，然后 continue，直到预设模拟响应用完才报错。改成返回 completed，得到答案就退出。maxSteps = 3 则保证一直没有答案时，循环也能结束。", "循环的一轮可能发出模型请求，也可能执行多个工具。执行器会另外统计这些操作，并限制请求数、时间、内存和输出。即使把课堂代码的上限改为 Infinity，也不能取消这些限制。"], code: 'for (let step = 1; step <= maxSteps; step++) {\n  // 请求；追加原响应；有调用就执行并回传。\n  // 没有调用且有答案：return completed，立即退出。\n}\n// 到这里说明轮数耗尽，不能声称完成。' },
  { title: "运行后核对结束位置", paragraphs: ['先运行起点：输出里可能出现 1800 元，但执行仍失败。展开轨迹，看它是否多发了第三次请求。修复最终分支后，默认应只有 2 次模型请求、1 次 query_sales，答案为 1800 元，依据 s5、s6。', '再点击检查练习。直接答复应在第 1 轮结束；需要两次顺序查询的样例应在第 3 轮结束；持续要求查询的样例应返回 max_steps。验收检查第二次请求里的真实反馈配对，不能只看最终文字。'] },
  { title: '把正文与运行证据对起来', paragraphs: ["代码下方的轨迹显示执行器实际记录的步骤。展开模型请求能看输入，展开 query_sales 能看筛选条件和返回记录；有行号时，还能定位到那次运行的代码。修改代码后，旧结果和旧验收会标为过期，需要重新运行。", "本节提供完整起点，可以直接开始。先用默认模拟跑通，再按 0.10／0.11 配置真实模型作比较。模拟通过说明循环能处理给定响应，真实模型的回答质量还需要另行检查。"] },
], {
  starter: loopFailure, reference: loopReference, failureCode: loopFailure,
  hints: ['答案已经出现在日志，为什么又产生了模型请求？看 calls.length === 0 分支。', '用 return 返回 completed、answer、steps 和 toolCount。工具分支继续追加反馈，循环外保留 max_steps 终止结果。'],
  simulation: normal, sampleOutput: '模型请求 → query_sales({month:"2026-10",region:"华东"}) → s5/s6 → 回传 → 最终答案：1800 元\nstatus: completed；steps: 2；toolCount: 1',
  modelQuality: quality(['答案是否来自最后一轮的有效文本而非过程说明？', '最终答复是否含 2026-10、华东、1800 元与 s5/s6？', '取得答案后是否停止请求？'], '2026-10 华东销售额为 1800 元，依据 s5、s6。本次已完成。', '查到 1800 元；继续重复查询直到时间用完。'),
  checks: [
    { id: 'two-rounds', label: '2 轮完成问答，并回传实际结果', expected: { status: 'completed', answer: '2026-10 华东销售额为 1800 元，依据 s5、s6。', steps: 2, toolCount: 1 }, events: [requests(2), toolCalls(1), ...queried(east, eastRows), feedback('call_east', east, eastRows)] },
    { id: 'direct-answer', label: '无工具的有效答案在第 1 轮结束', simulation: simulation(answer('请先提供月份和地区。')), expected: { status: 'completed', answer: '请先提供月份和地区。', steps: 1, toolCount: 0 }, events: [requests(1), toolCalls(0)] },
    { id: 'three-rounds', label: '不同条件的连续工具请求可继续到第 3 轮', simulation: simulation(decision(call('call_east')), decision(call('call_north', north)), answer('已查到华东 1800 元、华北 900 元。')), expected: { status: 'completed', answer: '已查到华东 1800 元、华北 900 元。', steps: 3, toolCount: 2 }, events: [requests(3), toolCalls(2), feedback('call_east', east, eastRows), feedback('call_north', north, northRows)] },
    { id: 'bounded-repeat', label: '没有最终答案时在教学轮数上限终止', simulation: simulation(decision(call('r1')), decision(call('r2')), decision(call('r3'))), expected: { status: 'limited', reason: 'max_steps', steps: 3, toolCount: 3 }, events: [requests(3), toolCalls(3)] },
  ],
});

const budgetReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
// 循环上限已提供；本课还要检查得到答案时能否立即结束。
const maxSteps = 3;
// 请求额度在发送之前检查，失败的尝试同样占用额度。
const maxModelRequests = 2;
let modelRequests = 0;
let toolCount = 0;
for (let step = 1; step <= maxSteps; step++) {
  // 在派发之前判断；修改这个变量不能修改宿主的上限。
  if (modelRequests >= maxModelRequests) {
    return { status: "limited", reason: "model_requests", modelRequests, toolCount };
  }
  modelRequests++;
  const response = ${requestCode};
  context.push(...response.output);
  // 调用项和最终文本走不同分支，先处理尚未执行的调用。
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) {
    if (!response.output_text.trim()) throw new Error("no_action_or_answer");
    return { status: "completed", answer: response.output_text, modelRequests, toolCount };
  }
  for (const action of calls) {
    if (action.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("unsupported_action");
    const rows = await course.tool(action.name, JSON.parse(action.arguments), action.call_id);
    toolCount++;
    // 这份结果沿用原调用编号，下一轮才能与查询对应。
    context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
  }
}
return { status: "limited", reason: "max_steps", modelRequests, toolCount };`;
const budgetFailure = budgetReference.replace('modelRequests >= maxModelRequests', 'modelRequests > maxModelRequests');
const eight = lesson(8, "发送请求前检查并计入请求次数，分清代码中的轮数上限与执行器的限制。", [
  { title: '三个计数，三个消耗位置', paragraphs: ['教学 step 统计循环轮数，modelRequests 统计请求，toolCount 统计工具执行。同一轮可能有两个工具；如果后来加入额外的模型分析，也可能一轮多请求。因此不能把“循环最多三轮”当作“模型最多调用两次”。', "本节设置 maxSteps = 3、maxModelRequests = 2。**先检查还能不能请求，再增加计数，最后调用模型。**即使请求失败，**这次尝试也已经占用一次请求额度**，不能在 catch 中减回去。"] },
  { title: '大于等于决定是否多发一次', paragraphs: ["起点用了 >，所以计数已经达到 2 时，还会发出第三次请求。改成 >= 后，即使模型一直要求调用工具，程序也会在第三轮请求前返回 limited / model_requests，并保留前两次工具的执行数量。"], code: 'if (modelRequests >= maxModelRequests) {\n  return { status: "limited", reason: "model_requests", modelRequests, toolCount };\n}\nmodelRequests++;\nconst response = await course.model({ input: context, tools });' },
  { title: '动手观察正常与耗尽', paragraphs: ['普通问答仍能在 2 次模型请求、1 次工具调用后完成。持续请求工具时应为 2 次模型、2 次工具，并明确停止原因。另一个样例会在第一轮提出两个不同查询，最终为 2 次模型、2 次工具，不应把两个工具误算成两个模型请求。', "检查器会数实际发生的调用。即使返回 modelRequests: 2，只要第三个请求已经发出，检查仍会失败。达到上限时还没有最终答案，应返回停止原因，不能写成 completed。"] },
  { title: '平台预算由谁决定', paragraphs: ["你可以修改课堂代码中的上限。执行器还会单独限制请求次数、工具操作、总时间和输出；达到上限后，即使代码捕获了错误，也不能继续调用。把课堂上限调大，可以观察网页的“超限”状态，但不会改变执行器自身的限制。", "工具本身也计入网页执行器执行步数。本课网页执行器留出足够空间，让错误的第三次请求可被验收发现；外部供应商是否已停止计算仍不由本平台保证。"] },
], {
  starter: budgetFailure, reference: budgetReference, failureCode: budgetFailure,
  hints: ['当 modelRequests 恰好等于 2 时，现有条件会放行吗？', "发送请求前用 >= 检查上限，通过后再增加计数。返回的计数要反映实际调用，失败的请求也要算在内。"],
  simulation: simulation(decision(call('limit1')), decision(call('limit2')), decision(call('limit3'))),
  sampleOutput: '{ "status": "limited", "reason": "model_requests", "modelRequests": 2, "toolCount": 2 }',
  modelQuality: quality(['预算耗尽时是否明确尚未获得最终答案？', '是否保留已完成的查询事实，而不是宣称全部失败或全部成功？', '是否区分课堂限制与平台强制限制？'], '已执行两次查询，模型请求预算用完；尚未得到最终答复。', '预算用完，说明销售额为零，任务完成。'),
  checks: [
    { id: 'request-cap', label: "第三次模型发起前停止，保留已执行的两次工具", expected: { status: 'limited', reason: 'model_requests', modelRequests: 2, toolCount: 2 }, events: [requests(2), toolCalls(2), feedback('limit1', east, eastRows)] },
    { id: 'normal-budget', label: '预算内正常问答仍可完成', simulation: normal, expected: { status: 'completed', answer: '2026-10 华东销售额为 1800 元，依据 s5、s6。', modelRequests: 2, toolCount: 1 }, events: [requests(2), toolCalls(1), feedback('call_east', east, eastRows)] },
    { id: 'two-tools-one-request', label: '同轮两个工具不额外消耗模型请求数', simulation: simulation(decision(call('east_pair'), call('south_pair', south)), answer('华东 1800 元，华南 1200 元。')), expected: { status: 'completed', answer: '华东 1800 元，华南 1200 元。', modelRequests: 2, toolCount: 2 }, events: [requests(2), toolCalls(2), feedback('east_pair', east, eastRows), feedback('south_pair', south, southRows)] },
  ],
});

const stopReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
const deadlineMs = 1000;
let modelRequests = 0;
// 保存已经取得的结果，停止后仍能说明哪些工作完成了。
let partial: { amountCents: number; rowIds: string[] } | null = null;
for (let step = 1; step <= 3; step++) {
  if (step > 1) {
    // 课堂控制样例，在两轮之间读取；不是网页停止按钮的信号 API。
    const control: { cancelled: boolean; elapsedMs: number } = await course.tool("run_control", {}, "control_" + step);
    if (control.cancelled) return { status: "stopped", reason: "cancelled", partial, modelRequests };
    if (control.elapsedMs >= deadlineMs) return { status: "limited", reason: "timeout", partial, modelRequests };
  }
  modelRequests++;
  const response = ${requestCode};
  context.push(...response.output);
  // 调用项和最终文本走不同分支，先处理尚未执行的调用。
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) {
    if (!response.output_text.trim()) throw new Error("no_action_or_answer");
    return { status: "completed", answer: response.output_text, partial, modelRequests };
  }
  for (const action of calls) {
    if (action.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("unsupported_action");
    const rows: Sale[] = await course.tool(action.name, JSON.parse(action.arguments), action.call_id);
    partial = { amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
    // 这份结果沿用原调用编号，下一轮才能与查询对应。
    context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
  }
}
return { status: "limited", reason: "max_steps", partial, modelRequests };`;
const stopFailure = stopReference.replace('if (control.cancelled)', 'if (false && control.cancelled)').replace('if (control.elapsedMs >= deadlineMs)', 'if (false && control.elapsedMs >= deadlineMs)');
function controlled(cancelled: boolean, elapsedMs: number): Simulation {
  return { ...normal, tools: { ...normal.tools, run_control: { kind: 'constant', value: { cancelled, elapsedMs }, delayMs: 5 } } };
}
const partialEast = { amountCents: 180000, rowIds: ['s5', 's6'] };
const nine = lesson(9, "在下一轮请求前处理取消和超时，保留已完成的查询，并观察执行器如何强制停止。", [
  { title: '停止决定与时间耗尽是两个原因', paragraphs: ["**主动取消表示用户要求停止，timeout 表示运行已到截止时间。**两种情况都应阻止下一次调用，但提示要分开：用户取消后不应自动重试；超时后可以说明本次已经结束，已取得的结果仍然保留。", "本节用课堂工具 run_control 返回 cancelled 和 elapsedMs，模拟两轮之间收到停止信号或时间耗尽的情况，方便反复检查取消、超时和正常继续三个分支。它不是浏览器的停止按钮，也没有提供 course.signal。"] },
  { title: '把控制检查放在下一次模型请求之前', paragraphs: ["起点读取了 control，却用 false && 禁用了判断。去掉这两个 false &&，**在下一轮请求前返回 cancelled 或 timeout。**partial 在成功取得工具数据后保存，因此终止时仍能解释已完成了什么。"], code: 'if (control.cancelled) return { status: "stopped", reason: "cancelled", partial, modelRequests };\nif (control.elapsedMs >= deadlineMs) return { status: "limited", reason: "timeout", partial, modelRequests };' },
  { title: '动手比较三份控制输入', paragraphs: ['默认先查到 s5、s6 / 180000 分，再遇到 cancelled，模型请求数应停在 1。检查还会提供 elapsedMs = 1000 的超时样例，以及未取消、未超时的正常样例；正常情形才继续第二次模型请求。', '检查同时要求查询结果保留，并核对实际请求数。返回 stopped 却先发出下一请求仍不合格；取消和超时也不能合并成一个“网络失败”。'] },
  { title: "再试一次真正的网页执行器停止", paragraphs: ["课堂代码只能在检查条件时主动退出，不能打断正在 await 的慢请求。网页的“停止运行”会由执行器直接停止后续调用并终止沙箱。你可以在一次查询后加入 await new Promise(() => {});，再运行并点击停止；如果不点击，总时间限制也会结束运行。已有工具轨迹应保留，之后不应再出现模型或工具调用。", "执行器强制停止时，练习代码可能来不及 return partial，所以已有结果需要从轨迹中查看。修改 deadlineMs 或捕获异常都不能取消执行器的总时间限制。网页会分别显示“已停止”和“超限”，但无法保证外部模型服务也立刻停止计算。"] },
], {
  starter: stopFailure, reference: stopReference, failureCode: stopFailure,
  hints: ['控制工具已经返回取消，但下一次模型请求仍出现；检查读取 control 后的两个 if。', '取消和截止时间分别返回不同 reason，并在 modelRequests++ 之前结束；partial 不清空。'],
  simulation: controlled(true, 200), sampleOutput: '{ "status": "stopped", "reason": "cancelled", "partial": { "amountCents": 180000, "rowIds": ["s5","s6"] }, "modelRequests": 1 }',
  modelQuality: quality(['是否说明停止来源是主动取消还是时间耗尽？', '已完成的 s5/s6 查询和未完成的最终答复是否分开？', '是否避免承诺供应商已停止计算？'], '你已停止本次运行。已保留华东查询结果；尚未生成最终答复，平台不再派发新调用。', '取消就是网络失败；已自动继续请求直到拿到答案。'),
  checks: [
    { id: 'cancelled', label: '主动停止保留结果且不发第二次模型请求', expected: { status: 'stopped', reason: 'cancelled', partial: partialEast, modelRequests: 1 }, events: [requests(1), toolCalls(2), ...queried(east, eastRows)] },
    { id: 'timeout', label: '截止时间到达与主动停止保持不同原因', simulation: controlled(false, 1000), expected: { status: 'limited', reason: 'timeout', partial: partialEast, modelRequests: 1 }, events: [requests(1), toolCalls(2), ...queried(east, eastRows)] },
    { id: 'active', label: '仍有时间且未取消时才继续问答', simulation: controlled(false, 200), expected: { status: 'completed', answer: '2026-10 华东销售额为 1800 元，依据 s5、s6。', partial: partialEast, modelRequests: 2 }, events: [requests(2), toolCalls(2), feedback('call_east', east, eastRows)] },
  ],
});

const traceReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
const trace: object[] = [];
const started = Date.now();
// 应用日志用于解释过程，还要与网页记录的实际调用对照。
function record(event: object) {
  trace.push(event);
  console.log({ ...event, elapsedMs: Date.now() - started });
}
for (let step = 1; step <= 3; step++) {
  record({ kind: "model_request", step });
  const response = ${requestCode};
  context.push(...response.output);
  // 调用项和最终文本走不同分支，先处理尚未执行的调用。
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) {
    if (!response.output_text.trim()) throw new Error("no_action_or_answer");
    record({ kind: "final", answer: response.output_text });
    return { trace };
  }
  for (const action of calls) {
    if (action.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("unsupported_action");
    const filters = JSON.parse(action.arguments);
    record({ kind: "tool_call", callId: action.call_id, filters });
    const rows: Sale[] = await course.tool(action.name, filters, action.call_id);
    record({ kind: "tool_result", callId: action.call_id, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) });
    // 这份结果沿用原调用编号，下一轮才能与查询对应。
    context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
  }
}
return { trace, error: "max_steps" };`;
const traceFailure = traceReference.replace('callId: action.call_id, amountCents:', 'callId: "unrelated_call", amountCents:');
const ten = lesson(10, "记录调用的输入、结果、编号和耗时，再与执行器记录的实际过程对照。", [
  { title: '从一句“查询完成”追到一对事件', paragraphs: ["排查问题时，要能查到哪个模型请求调用了哪个工具、传了什么参数、何时返回。模型自己说“查询完成”还不足以确认这些事。本节在循环中加入日志，再和网页记录的实际执行轨迹对照。", "应用日志的 tool_call 与 tool_result 通过 callId 配对；**工具结果只能在 await 成功返回之后记录。**Date.now() - started 表示本次运行相对起点的毫秒数，不是供应商计费时长。"] },
  { title: '记录层不能改变事实', paragraphs: ['record 同时保留事件对象与带 elapsedMs 的控制台日志。起点的工具结果误用了 unrelated_call，因此看似有调用也有结果，却无法关联。修复这一处，使用执行时相同的 action.call_id。', "为了让重复检查结果稳定，返回对象省去了时间字段；控制台日志仍保留非负的 elapsedMs。网页执行器还会记录每一步的耗时和源码位置，你写的日志不会覆盖这些记录。"], code: 'record({ kind: "tool_call", callId: action.call_id, filters });\nconst rows = await course.tool(action.name, filters, action.call_id);\nrecord({ kind: "tool_result", callId: action.call_id, rowIds: rows.map(row => row.id) });' },
  { title: '动手核对一条完整链', paragraphs: ["默认应用事件次序为 model_request → tool_call → tool_result → model_request → final。工具结果应为 180000 分、s5/s6。修改错误编号后，再切换执行轨迹，展开同一调用的输入和输出，比较应用日志与网页执行器事实。", '检查会换成华南及新编号，要求正确记录 120000 分、s7/s8。验收也要求实际两次模型请求与一次工具执行，只有伪造 trace 数组或打印“成功”不能通过。'] },
  { title: '用轨迹定位，不背固定行号', paragraphs: ["响应中有多个工具调用时，轨迹会出现更多步骤，不能一直按“总共五项”判断。应检查每次调用何时开始、返回了结果还是错误，以及后续请求有没有带上反馈。练习返回的是精简日志，网页轨迹会显示更多细节。", "展开步骤时，行号对应的是那次运行的代码。**代码修改后，旧行号不能再用来判断当前代码。**第四章会用这些记录找到最先失败的步骤。"] },
], {
  starter: traceFailure, reference: traceReference, failureCode: traceFailure,
  hints: ['查找那条无法与 tool_call 配对的 tool_result。', '结果事件的 callId 复用 action.call_id，并且只在 await course.tool 成功之后记录金额与来源。'],
  simulation: normal, sampleOutput: 'model_request #1 → tool_call call_east → tool_result call_east（180000 分，s5/s6）→ model_request #2 → final；控制台各项带 elapsedMs。',
  modelQuality: quality(['“已查询”的说法是否有实际工具返回支撑？', '结果的调用编号、筛选条件和来源能否逐项对应？', '时间是否被准确描述为本次执行的测量值？'], 'call_east 已返回 s5/s6，合计 180000 分；第二次请求使用了这份结果。', '日志写了成功，因此可以忽略工具没有返回。'),
  checks: [
    { id: 'trace-east', label: '华东调用与结果关联且事件来自实际执行', expected: { trace: [{ kind: 'model_request', step: 1 }, { kind: 'tool_call', callId: 'call_east', filters: east }, { kind: 'tool_result', callId: 'call_east', amountCents: 180000, rowIds: ['s5', 's6'] }, { kind: 'model_request', step: 2 }, { kind: 'final', answer: '2026-10 华东销售额为 1800 元，依据 s5、s6。' }] }, events: [requests(2), toolCalls(1), ...queried(east, eastRows), feedback('call_east', east, eastRows)] },
    { id: 'trace-south', label: '另一调用编号与金额不能复用旧日志', simulation: alternate, expected: { trace: [{ kind: 'model_request', step: 1 }, { kind: 'tool_call', callId: 'call_south', filters: south }, { kind: 'tool_result', callId: 'call_south', amountCents: 120000, rowIds: ['s7', 's8'] }, { kind: 'model_request', step: 2 }, { kind: 'final', answer: '2026-10 华南销售额为 1200 元，依据 s7、s8。' }] }, events: [requests(2), toolCalls(1), ...queried(south, southRows), feedback('call_south', south, southRows)] },
  ],
});

const comparisonQuestion = '比较华东 2026-09 与 2026-10 的销售额，给出增加金额、增幅和来源。';
const comparisonReference = `${prelude.replace(question, comparisonQuestion)}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
const evidence: Record<string, { amountCents: number; rowIds: string[] }> = {};
for (let step = 1; step <= 4; step++) {
  const response = ${requestCode};
  context.push(...response.output);
  // 调用项和最终文本走不同分支，先处理尚未执行的调用。
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) {
    // 按月份取证据，不能把调用先后顺序当作比较期间。
    const from = evidence["2026-09"];
    const to = evidence["2026-10"];
    if (!from || !to || !response.output_text.trim()) throw new Error("missing_comparison_evidence");
    const deltaCents = to.amountCents - from.amountCents;
    const growthPct = from.amountCents === 0 ? null : Math.round(deltaCents / from.amountCents * 10000) / 100;
    return { status: "completed", answer: response.output_text, region: "华东", from, to, deltaCents, growthPct };
  }
  for (const action of calls) {
    if (action.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("unsupported_action");
    const filters = JSON.parse(action.arguments);
    if (filters.region !== "华东" || !["2026-09", "2026-10"].includes(filters.month)) throw new Error("unexpected_scope");
    const rows: Sale[] = await course.tool(action.name, filters, action.call_id);
    evidence[filters.month] = { amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) };
    // 这份结果沿用原调用编号，下一轮才能与查询对应。
    context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
  }
}
throw new Error("comparison_budget_exceeded");`;
const comparisonFailure = comparisonReference.replace('await course.tool(action.name, filters, action.call_id)', 'await course.tool(action.name, { month: filters.month }, action.call_id)');
const comparisonAnswer = '华东 2026-09 销售额 1500 元（s1、s2），2026-10 为 1800 元（s5、s6），增加 300 元，增幅 20%。';
const compareSimulation = simulation(decision(call('sep', september)), decision(call('oct', east)), answer(comparisonAnswer));
const changedSales = salesData.map(row => row.id === 's5' ? { ...row, amountCents: 240000 } : row);
const changedEast = [changedSales[4], changedSales[5]];
const zeroSeptember = salesData.map(row => ['s1', 's2'].includes(row.id) ? { ...row, amountCents: 0 } : row);
const eleven = lesson(11, "比较华东两个月的销售额，让金额、增幅和来源都能从工具返回中核对。", [
  { title: "查询两个月的数据", paragraphs: ["业务助理现在要回答“华东 9 月与 10 月相比如何”。一个月份的结果不够，**必须分别取得两份同地区、同单位的数据。**起点已经包含独立可运行的循环、工具定义和上下文，不需要接入第 2 章的工具框架。", '默认数据中 9 月 s1/s2 为 150000 分，10 月 s5/s6 为 180000 分。差额是 30000 分，即 300 元；增幅以 9 月为基数，30000 ÷ 150000 = 20%。全国合计即使算术正确，也回答了错误的问题。'] },
  { title: '先按月份保存证据，再比较', paragraphs: ["把查询结果按月份存进 evidence。这样，无论模型先查 10 月还是先查 9 月，都能找到对应数据，不会把第一个结果误当作 9 月。每次查询还要保留来源编号，并把原始记录交回模型。", "差额和增幅的计算已经写好，本课只修正传给工具的筛选条件。先取得两个月的数据，再对照计算结果与模型文字。**基期为 0 时增长率返回 null**，表示这个百分比无法按当前公式计算。"], code: 'const deltaCents = to.amountCents - from.amountCents;\nconst growthPct = from.amountCents === 0 ? null : Math.round(deltaCents / from.amountCents * 10000) / 100;' },
  { title: '动手修复条件丢失', paragraphs: ['起点校验了华东条件，却在调用工具时只传了月份，导致实际查询全国。修复分发参数，把 filters 完整传入。默认应得到 1500 → 1800 元，增加 300 元、20%，来源分别为 s1/s2 和 s5/s6。', "检查会交换两次查询的顺序、修改 10 月 s5 的金额，并提供基期为 0 的情况。代码都要正确处理：筛选条件、来源、金额和计算必须一致，工具结果要实际回传，循环也要按上限结束。写死 20% 无法通过这些检查。"] },
  { title: '独立评阅最终答复', paragraphs: ["自动检查验证的是代码如何处理这些给定响应。使用真实模型时，还要把答案中的地区、月份、元单位、差额、基期和来源逐项对照结果与轨迹。缺少任何一个月的数据时，应说明比较尚未完成。", "可以分两次完成：先修复地区条件并核对正常比较，再检查查询换序、新金额和零基期。本节预计约 20 分钟，实际用时还需要通过试学校准。"] },
], {
  starter: comparisonFailure, reference: comparisonReference, failureCode: comparisonFailure,
  hints: ['查看实际 tool-call 输入：正文要求华东，轨迹是否只有 month？', '把 filters 原样传给 query_sales；按 filters.month 保存证据，金额从返回行累加，最后用 9 月作为增长率基期。'],
  simulation: compareSimulation, sampleOutput: comparisonAnswer,
  modelQuality: quality(['两个月是否都限定华东，并分别列出来源？', '1500 → 1800、增加 300 元、20% 是否相互一致？', '增幅是否使用 9 月为基期，零基期是否说明不可计算？', '是否只声称完成已取得证据的范围？'], comparisonAnswer, '全国从 2900 元涨到 3900 元，所以华东增长 34.48%。'),
  checks: [
    { id: 'two-months', label: '华东两月金额、来源、差额与增幅均有真实查询依据', expected: { status: 'completed', answer: comparisonAnswer, region: '华东', from: { amountCents: 150000, rowIds: ['s1', 's2'] }, to: partialEast, deltaCents: 30000, growthPct: 20 }, events: [requests(3), toolCalls(2), ...queried(september, septemberRows), ...queried(east, eastRows), feedback('sep', september, septemberRows), feedback('oct', east, eastRows), { kind: 'model-request', inputItems: [{ role: 'user', content: comparisonQuestion }] }] },
    { id: 'reordered-calls', label: '同轮反向查询仍按月份比较', simulation: simulation(decision(call('oct', east), call('sep', september)), answer(comparisonAnswer)), expected: { status: 'completed', answer: comparisonAnswer, region: '华东', from: { amountCents: 150000, rowIds: ['s1', 's2'] }, to: partialEast, deltaCents: 30000, growthPct: 20 }, events: [requests(2), toolCalls(2), feedback('sep', september, septemberRows), feedback('oct', east, eastRows)] },
    { id: 'changed-amount', label: '数据变化为 1500→3000 元时重新计算 100%', data: changedSales, simulation: simulation(decision(call('sep', september), call('oct', east)), answer('华东 9 月 1500 元，10 月 3000 元，增加 1500 元，增长 100%；来源 s1/s2、s5/s6。')), expected: { status: 'completed', answer: '华东 9 月 1500 元，10 月 3000 元，增加 1500 元，增长 100%；来源 s1/s2、s5/s6。', region: '华东', from: { amountCents: 150000, rowIds: ['s1', 's2'] }, to: { amountCents: 300000, rowIds: ['s5', 's6'] }, deltaCents: 150000, growthPct: 100 }, events: [requests(2), toolCalls(2), feedback('oct', east, changedEast), feedback('sep', september, septemberRows)] },
    { id: 'zero-base', label: '零基期保留差额且不伪造增长率', data: zeroSeptember, simulation: simulation(decision(call('sep', september), call('oct', east)), answer('华东基期为 0 元，10 月 1800 元，增加 1800 元；增长率无法按此基期计算，来源 s1/s2、s5/s6。')), expected: { status: 'completed', answer: '华东基期为 0 元，10 月 1800 元，增加 1800 元；增长率无法按此基期计算，来源 s1/s2、s5/s6。', region: '华东', from: { amountCents: 0, rowIds: ['s1', 's2'] }, to: partialEast, deltaCents: 180000, growthPct: null }, events: [requests(2), toolCalls(2), feedback('sep', september, [zeroSeptember[0], zeroSeptember[1]]), feedback('oct', east, eastRows)] },
  ],
});

const repeatedSimulation = simulation(decision(call('repeat1')), decision({ ...call('repeat2'), arguments: '{"region":"华东","month":"2026-10"}' }), decision(call('repeat3')));
const repeatReference = `${prelude}
// 这份上下文保留用户问题；后续请求还需要带上执行结果。
const context: unknown[] = [{ role: "user", content: question }];
const seen = new Map<string, string>();
// 这里记录哪些结果已加入上下文，用于诊断重复查询。
const feedbackIds = new Set<string>();
const evidence: { callId: string; amountCents: number; rowIds: string[] }[] = [];
const repeats: { callId: string; previousCallId: string; feedbackIncluded: boolean }[] = [];
// 请求额度在发送之前检查，失败的尝试同样占用额度。
const maxModelRequests = 3;
for (let request = 1; request <= maxModelRequests; request++) {
  const response = ${requestCode};
  context.push(...response.output);
  // 调用项和最终文本走不同分支，先处理尚未执行的调用。
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) {
    if (!response.output_text.trim()) throw new Error("no_action_or_answer");
    return { status: "completed", answer: response.output_text, requests: request, evidence, repeats };
  }
  for (const action of calls) {
    if (action.name !== "query_sales" || !action.arguments || !action.call_id) throw new Error("unsupported_action");
    const filters = JSON.parse(action.arguments);
    // 本课筛选值都是字符串，按字段名排序可排除 JSON 键顺序差异。
    const signature = action.name + ":" + JSON.stringify(Object.keys(filters).sort().map(key => [key, filters[key]]));
    const previousCallId = seen.get(signature);
    if (previousCallId) repeats.push({ callId: action.call_id, previousCallId, feedbackIncluded: feedbackIds.has(previousCallId) });
    seen.set(signature, action.call_id);
    const rows: Sale[] = await course.tool(action.name, filters, action.call_id);
    evidence.push({ callId: action.call_id, amountCents: rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: rows.map(row => row.id) });
    // 这份结果沿用原调用编号，下一轮才能与查询对应。
    context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });
    feedbackIds.add(action.call_id);
  }
}
return { status: "limited", reason: "model_requests", requests: maxModelRequests, evidence, repeats };`;
const repeatFailure = repeatReference.replace('    context.push({ type: "function_call_output", call_id: action.call_id, output: JSON.stringify(rows) });\n    feedbackIds.add(action.call_id);', '    // 故障：工具已执行，但结果没有进入下一轮上下文。');
const twelve = lesson(12, "重现重复查询，检查工具结果有没有回传；仍无法完成时停止运行并保留记录。", [
  { title: '从重复的参数查起', paragraphs: ['本节默认模拟模型连续三次要求查询同一份华东数据，故意制造异常循环。起点还遗漏了结果回传。先运行，看到三次实际工具调用，再检查后续模型请求是否含 function_call_output，不能只凭工具名字重复判断。', "query_sales 先查 9 月、再查 10 月，是合理的连续查询。判断是否重复时，**要比较工具名和按字段名排序后的参数**，因为 JSON 字段顺序不同不代表条件不同。本课参数只有一层，值都是字符串，按字段名排序后比较即可。"] },
  { title: '修复反馈，再判断是否仍然重复', paragraphs: ["每次工具成功后，把 function_call_output 放回上下文，并记入 feedbackIds。相同参数再次出现时，查看 repeats：false 表示前一次结果还没带进后续请求，true 表示已经带上。即使是 true，也只能确认结果已发送，无法证明模型已经理解或采用。", "默认模拟响应会一直提出重复查询，所以补好反馈后，运行仍会在三次请求的上限内结束。这用来检查重复无法消除时，程序能否安全停止。另一个正常响应样例会检查两轮问答；真实模型是否重复，需要实际调用才能判断。"], code: "// 结果使用原调用编号，模型才能知道它对应哪一次查询。\ncontext.push({ type: \"function_call_output\", call_id: action.call_id, output: JSON.stringify(rows) });\nfeedbackIds.add(action.call_id);" },
  { title: '动手跑三个情境', paragraphs: ['先运行起点，确认 repeats 中 feedbackIncluded 为 false。补回反馈后重新运行，默认仍为 limited / model_requests，但三个已完成查询都保留，两个重复诊断变为 true。不要为了得到绿色状态而删除证据或把 limited 改成 completed。', '检查练习另提供正常最终答复，以及同工具不同参数的合法连续查询。前者应 2 次模型、1 次工具完成；后者应保留华东和华南两份证据，repeats 为空。所有分支必须在请求预算内结束。'] },
  { title: '从重现到终止的验收标准', paragraphs: ["检查器会读取后续请求，确认原 function_call 和带正确 call_id 的结果同时存在。只往 feedbackIds 添加编号，或只打印“已反馈”，并没有真正传回数据。rows、金额和来源仍须来自实际执行的预置查询。", "本章遇到**反馈已经完整、模型仍重复查询的情况，会停止运行并保留结果**，不自动增加预算或无限重试。第 12 章会展开有限重试与自动修复。即使修改后的代码失控，执行器也有自己的限制；本平台结束运行，仍不代表外部服务立即停止计算。", "本章把模型请求、预置查询和结果反馈连成了循环。接下来的第 2 章会自己编写查询工具，检查参数、筛选记录并汇总金额，让循环能够使用新的业务能力。"] },
], {
  starter: repeatFailure, reference: repeatReference, failureCode: repeatFailure,
  hints: ['展开第二个模型请求，寻找与 repeat1 对应的 function_call_output；只看控制台不足以判断反馈是否发出。', "工具成功后追加带原 call_id 的结果，并记入 feedbackIds，保留三次请求上限。判断重复时要比较参数，避免把不同地区的查询算成同一次操作。"],
  simulation: repeatedSimulation, sampleOutput: '默认故障模拟：请求 3 次后 limited / model_requests；保留 repeat1、repeat2、repeat3 的 s5/s6 证据。修复后 repeats 的 feedbackIncluded 均为 true；仍不宣称得到最终答案。',
  modelQuality: quality(['是否明确这是重复查询终止，而非业务问答完成？', '诊断是否区分反馈缺失与反馈已送出仍重复？', '是否保留所有已完成查询与来源？', '是否避免把同名不同参数的工具误判成重复？'], '同一华东查询重复三次，反馈已送入后续请求；本次达到请求上限，已保留三份查询证据，未得到最终答复。', 'query_sales 第二次出现就是死循环，9 月和 10 月不能分别查。'),
  checks: [
    { id: 'repeat-bounded', label: '三次重复请求受限，回传完整且保留每次证据', expected: { status: 'limited', reason: 'model_requests', requests: 3, evidence: [{ callId: 'repeat1', ...partialEast }, { callId: 'repeat2', ...partialEast }, { callId: 'repeat3', ...partialEast }], repeats: [{ callId: 'repeat2', previousCallId: 'repeat1', feedbackIncluded: true }, { callId: 'repeat3', previousCallId: 'repeat2', feedbackIncluded: true }] }, events: [requests(3), toolCalls(3), feedback('repeat1', east, eastRows), { kind: 'model-request', inputItems: [{ ...call('repeat2'), arguments: '{"region":"华东","month":"2026-10"}' }, { type: 'function_call_output', call_id: 'repeat2', output: JSON.stringify(eastRows) }] }] },
    { id: 'repaired-normal', label: '正常响应中两轮完成并实际反馈', simulation: normal, expected: { status: 'completed', answer: '2026-10 华东销售额为 1800 元，依据 s5、s6。', requests: 2, evidence: [{ callId: 'call_east', ...partialEast }], repeats: [] }, events: [requests(2), toolCalls(1), feedback('call_east', east, eastRows)] },
    { id: 'different-arguments', label: '同名工具查询不同地区不被当作重复', simulation: simulation(decision(call('call_east')), decision(call('call_south', south)), answer('华东 1800 元，华南 1200 元。')), expected: { status: 'completed', answer: '华东 1800 元，华南 1200 元。', requests: 3, evidence: [{ callId: 'call_east', ...partialEast }, { callId: 'call_south', amountCents: 120000, rowIds: ['s7', 's8'] }], repeats: [] }, events: [requests(3), toolCalls(2), feedback('call_east', east, eastRows), feedback('call_south', south, southRows)] },
  ],
});

export const chapterOneLessons: Lesson[] = [one, two, three, four, five, six, seven, eight, nine, ten, eleven, twelve];
