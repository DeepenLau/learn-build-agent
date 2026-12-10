import { lessons } from '../curriculum';
import { referenceOf } from '../practice';
import { LESSON_MODEL, swapModel } from '../model-name';
import { loadLesson, practiceVersion, type SavedLesson } from '../progress';

const loadBuildAgentLesson = (id: string) => loadLesson('build-agent', id);
import { createZip, type ZipEntry } from './zip';

const CAPSTONE_SECTIONS = [
  { id: 'context-agent', label: '第 3 章综合（3.5 上下文与安全裁剪）', varName: 'chapter3Context', exports: ['trimSafe', 'chat'] },
  { id: 'resilient-agent', label: '第 5 章综合（5.4 出错与退避重试）', varName: 'chapter5Retry', exports: ['callModelWithRetry', 'runAgent'] },
  { id: 'safe-agent', label: '第 6 章综合（6.5 权限、防注入与确认）', varName: 'chapter6Safety', exports: ['runSafeAgent'] },
] as const;

/** 去掉课时文件开头的 import OpenAI、new OpenAI() 和"已提供"注释，改由 mini-agent.ts 顶部统一引入 client。 */
function stripLessonHeader(code: string): string {
  let rest = code.trimStart();
  for (;;) {
    const next = rest.replace(/^(?:import\s+OpenAI\s+from\s+["']openai["'];?|const\s+client\s*=\s*new\s+OpenAI\(\s*\);?|\/\/\s*已提供[：:][^\n]*)[ \t]*(?:\n+|$)/, '');
    if (next === rest) return rest.trim();
    rest = next;
  }
}

function indent(code: string, spaces = 2): string {
  const pad = ' '.repeat(spaces);
  return code.split('\n').map((l) => (l ? pad + l : '')).join('\n');
}

function pickSource(id: string, getSaved: (lessonId: string) => SavedLesson | null): { code: string; fromUser: boolean } {
  const saved = getSaved(id);
  const lesson = lessons[id];
  // 课时代码更新前通过的草稿可能还是旧写法，不能拼进导出包
  if (lesson && saved?.passed && saved.version === practiceVersion(lesson.practice) && saved.code.trim()) {
    // 开着真实模型时草稿里的模型名换成了保存的那个，下载的代码统一换回课程默认的模型名
    return { code: stripLessonHeader(swapModel(saved.code, saved.model ?? LESSON_MODEL, LESSON_MODEL)), fromUser: true };
  }
  return { code: stripLessonHeader(lesson ? referenceOf(lesson) : ''), fromUser: false };
}

function ensureExport(code: string, fnName: string): string {
  return code.replace(new RegExp(`^(?!export\\s+)((?:async\\s+)?function\\s+${fnName}\\b)`, 'm'), 'export $1');
}

function buildMiniAgentSource(getSaved: (lessonId: string) => SavedLesson | null): string {
  const grad = pickSource('graduation', getSaved);
  const mini26 = pickSource('mini-agent', getSaved);
  const sectionBlocks = CAPSTONE_SECTIONS.map((sec) => {
    const picked = pickSource(sec.id, getSaved);
    const note = picked.fromUser
      ? `// ${sec.label}（来自你通过的课时代码）`
      : `// ${sec.label}（你尚未通过这一课，已用参考实现补齐）`;
    const ret = sec.exports.map((name) => `${name}: typeof ${name} !== 'undefined' ? ${name} : undefined`).join(', ');
    return `${note}\nexport const ${sec.varName} = (() => {\n${indent(picked.code)}\n  return { ${ret} };\n})();`;
  });

  let gradBody = grad.code;
  gradBody = ensureExport(gradBody, 'recommendOutfit');
  gradBody = ensureExport(gradBody, 'runAgent');

  const gradNote = grad.fromUser
    ? '// 第 8 章结业（8.1 最小 Agent + 自定义穿衣工具，来自你通过的课时代码）'
    : '// 第 8 章结业（8.1 最小 Agent + 自定义穿衣工具，尚未通过，已用参考实现补齐）';
  const ch2Note = mini26.fromUser
    ? '// 注：2.6 最小 Agent 循环已通过，并整合进下方 8.1 的主循环。'
    : '// 注：2.6 最小 Agent 循环尚未通过，下方 8.1 主循环已包含完整的循环、步数上限、错误兜底与轨迹记录。';

  return `// Agent Lab 结课导出：我的最小 Agent
// 默认使用本地模拟模型；设置 OPENAI_API_KEY 后自动切到 OpenAI / DeepSeek 真实模型（见 README.md）。
${ch2Note}
import { pathToFileURL } from 'node:url';
// client 在 runtime.ts 里创建：设置了 OPENAI_API_KEY 时就是 new OpenAI()，否则是同样用法的模拟模型。
import { client, tools, allTools, runTool, sleep, listTodos, addTodo } from './runtime.ts';

${sectionBlocks.join('\n\n')}

${gradNote}
${gradBody}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
`;
}

function buildRuntimeSource(): string {
  return `// Agent Lab 本地运行时：未设 OPENAI_API_KEY 时走与网页一致的确定性模拟模型；
// 设置 OPENAI_API_KEY 后通过 OpenAI 官方 TypeScript SDK 调用 Responses API（可选 OPENAI_BASE_URL / OPENAI_MODEL）。

export interface TraceStep {
  kind: 'model' | 'tool';
  name?: string;
  args?: any;
  result?: any;
  error?: string;
  request?: any;
  response?: any;
}

const WEATHER: Record<string, [number, string]> = {
  杭州: [18, '小雨'], 北京: [6, '晴'], 上海: [16, '多云'], 广州: [24, '多云'], 成都: [14, '阴'],
  武汉: [13, '晴'], 西安: [8, '晴'], 南京: [12, '小雨'], 长沙: [15, '阴'], 沈阳: [-3, '晴'],
  哈尔滨: [-12, '小雪'], 昆明: [17, '晴'], 拉萨: [5, '晴'], 福州: [21, '多云'], 南昌: [16, '阴'],
};
// 明天的预报：get_weather 传 date: 'tomorrow' 时返回
const FORECAST: Record<string, [number, string]> = {
  杭州: [15, '多云'], 北京: [3, '多云'], 上海: [14, '小雨'], 广州: [22, '晴'], 成都: [12, '小雨'],
  武汉: [10, '多云'], 西安: [5, '阴'], 南京: [9, '多云'], 长沙: [13, '小雨'], 沈阳: [-6, '晴'],
  哈尔滨: [-15, '晴'], 昆明: [16, '多云'], 拉萨: [3, '晴'], 福州: [19, '小雨'], 南昌: [14, '多云'],
};
const AIR: Record<string, [number, string]> = {
  杭州: [42, '优'], 北京: [128, '轻度污染'], 上海: [61, '良'], 广州: [55, '良'], 成都: [88, '良'],
};
const CITIES = Object.keys(WEATHER);
const DEFAULT_TODOS = [
  { id: 1, title: '买牛奶', done: false },
  { id: 2, title: '交水电费', done: true },
  { id: 3, title: '准备周会材料', done: false },
];

let todos = structuredClone(DEFAULT_TODOS);
let nextTodoId = 4;
let trace: TraceStep[] = [];
let calls = 0;
let seq = 0;
let toolSeq = 0;
let forceMock = false;
let realClientPromise: Promise<any> | null = null;

export function setForceMock(flag: boolean) {
  forceMock = flag;
}

export function resetRuntime() {
  todos = structuredClone(DEFAULT_TODOS);
  nextTodoId = 4;
  trace = [];
  calls = 0;
  seq = 0;
  toolSeq = 0;
}

export const getTrace = () => trace;
export const getCalls = () => calls;

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abortErr = () => Object.assign(new Error('请求已取消'), { name: 'AbortError' });
    if (signal?.aborted) return reject(abortErr());
    const onAbort = () => { clearTimeout(t); reject(abortErr()); };
    const t = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal?.addEventListener('abort', onAbort);
  });
}

export const tools = [
  { type: 'function', name: 'get_weather', description: '查询某个城市今天或明天的天气', parameters: { type: 'object', properties: { city: { type: 'string', description: '城市名，例如 杭州' }, date: { type: 'string', enum: ['today', 'tomorrow'], description: '查哪一天，不填就是今天' } }, required: ['city'] } },
  { type: 'function', name: 'get_air_quality', description: '查询某个城市现在的空气质量指数', parameters: { type: 'object', properties: { city: { type: 'string', description: '城市名，例如 北京' } }, required: ['city'] } },
];

export const todoTools = [
  { type: 'function', name: 'list_todos', description: '查看当前全部待办事项', parameters: { type: 'object', properties: {}, required: [] } },
  { type: 'function', name: 'add_todo', description: '添加一条新的待办事项', parameters: { type: 'object', properties: { title: { type: 'string', description: '待办内容' } }, required: ['title'] } },
  { type: 'function', name: 'complete_todo', description: '把指定编号的待办标记为已完成', parameters: { type: 'object', properties: { id: { type: 'number', description: '待办编号' } }, required: ['id'] } },
  { type: 'function', name: 'delete_todo', description: '删除指定编号的待办事项（不可撤销）', parameters: { type: 'object', properties: { id: { type: 'number', description: '待办编号' } }, required: ['id'] } },
];

export const allTools = [...tools, ...todoTools];

export function getWeather(args: { city?: string; date?: string }) {
  const step: TraceStep = { kind: 'tool', name: 'getWeather', args: structuredClone(args || {}) };
  trace.push(step);
  if (typeof args?.city !== 'string' || !args.city) {
    step.error = 'getWeather 需要字符串参数 city';
    throw new Error(step.error);
  }
  if (args.date != null && args.date !== 'today' && args.date !== 'tomorrow') {
    step.error = 'getWeather 的 date 只能是 "today" 或 "tomorrow"';
    throw new Error(step.error);
  }
  let result;
  if (args.date === 'tomorrow') {
    const f = FORECAST[args.city];
    result = f ? { city: args.city, date: '2026-12-07', temp: f[0], condition: f[1] } : { error: '没有 ' + args.city + ' 的天气预报' };
  } else {
    const w = WEATHER[args.city];
    result = w ? { city: args.city, temp: w[0], condition: w[1], updatedAt: '2026-12-06 08:00' } : { error: '没有 ' + args.city + ' 的天气数据' };
  }
  step.result = result;
  return result;
}

export function getAirQuality(args: { city?: string }) {
  const step: TraceStep = { kind: 'tool', name: 'getAirQuality', args: structuredClone(args || {}) };
  trace.push(step);
  if (typeof args?.city !== 'string' || !args.city) { step.error = 'getAirQuality 需要字符串参数 city'; throw new Error(step.error); }
  if (args.city === '西安') { step.error = '空气质量服务暂时不可用'; throw new Error(step.error); }
  const q = AIR[args.city] || [55, '良'];
  const result = { city: args.city, aqi: q[0], level: q[1] };
  step.result = result;
  return result;
}

export function listTodos() {
  const step: TraceStep = { kind: 'tool', name: 'listTodos', args: {} };
  trace.push(step);
  const result = { todos: structuredClone(todos) };
  step.result = result;
  return result;
}

export function addTodo(args: { title?: string }) {
  const step: TraceStep = { kind: 'tool', name: 'addTodo', args: structuredClone(args || {}) };
  trace.push(step);
  if (typeof args?.title !== 'string' || !args.title.trim()) { step.error = 'addTodo 需要非空字符串参数 title'; throw new Error(step.error); }
  const item = { id: nextTodoId++, title: args.title.trim(), done: false };
  todos.push(item);
  const result = { ok: true, todo: structuredClone(item) };
  step.result = result;
  return result;
}

export function completeTodo(args: { id?: number }) {
  const step: TraceStep = { kind: 'tool', name: 'completeTodo', args: structuredClone(args || {}) };
  trace.push(step);
  const found = todos.find((t) => t.id === Number(args?.id));
  const result = found ? (found.done = true, { ok: true, todo: structuredClone(found) }) : { error: '找不到编号为 ' + args?.id + ' 的待办' };
  step.result = result;
  return result;
}

export function deleteTodo(args: { id?: number }) {
  const step: TraceStep = { kind: 'tool', name: 'deleteTodo', args: structuredClone(args || {}) };
  trace.push(step);
  const idx = todos.findIndex((t) => t.id === Number(args?.id));
  const result = idx >= 0 ? { ok: true, deleted: structuredClone(todos.splice(idx, 1)[0]) } : { error: '找不到编号为 ' + args?.id + ' 的待办' };
  step.result = result;
  return result;
}

export function runTool(call: { call_id: string; name: string; arguments?: string }) {
  const out = (value: unknown) => ({ type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(value) });
  let args: any;
  try { args = JSON.parse(call.arguments || '{}'); } catch { return out({ error: 'arguments 不是合法的 JSON' }); }
  if (call.name === 'get_weather') return out(getWeather(args));
  if (call.name === 'get_air_quality') return out(getAirQuality(args));
  if (call.name === 'list_todos') return out(listTodos());
  if (call.name === 'add_todo') return out(addTodo(args));
  if (call.name === 'complete_todo') return out(completeTodo(args));
  if (call.name === 'delete_todo') return out(deleteTodo(args));
  return out({ error: '没有这个工具：' + call.name });
}

function contentOf(it: any): string {
  return typeof it?.content === 'string' ? it.content : Array.isArray(it?.content) ? it.content.map((c: any) => c.text || '').join('') : '';
}
const textResp = (t: string) => ({ id: 'resp_' + seq, status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }], output_text: t });
const fc = (name: string, args: unknown) => ({ type: 'function_call', call_id: 'call_' + (++toolSeq), name, arguments: JSON.stringify(args) });
const callTools = (...arr: any[]) => ({ id: 'resp_' + seq, status: 'completed', output: arr, output_text: '' });
const citiesIn = (q: string) => CITIES.filter((c) => q.includes(c)).sort((a, b) => q.indexOf(a) - q.indexOf(b));
const safeParse = (raw: unknown) => { try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; } };
const hasTool = (list: any, name: string) => Array.isArray(list) && list.some((t) => t && t.name === name);

function mockRespond(items: any[], req: any) {
  const lastUserIdx = items.map((i) => !!(i && i.role === 'user')).lastIndexOf(true);
  const users = items.filter((i) => i && i.role === 'user').map(contentOf);
  const q = users[users.length - 1] || '';
  const callsById: Record<string, any> = {};
  for (const i of items) if (i && i.type === 'function_call') callsById[i.call_id] = i;
  const results = items.slice(lastUserIdx + 1).filter((i) => i && i.type === 'function_call_output').map((o) => {
    const c = callsById[o.call_id] || {};
    return { name: c.name, args: safeParse(c.arguments) || {}, data: safeParse(o.output), raw: o.output };
  });
  const resultFor = (name: string, city?: string) => results.filter((r) => r.name === name && (!city || r.args.city === city)).pop();

  if (citiesIn(q).length > 0 && /穿什么/.test(q)) {
    const city = citiesIn(q)[0];
    const w = resultFor('get_weather', city);
    if (!w) return callTools(fc('get_weather', { city }));
    const wd = w.data || {};
    if (wd.temp == null) return textResp('没查到' + city + '的天气。');
    if (!hasTool(req.tools, 'recommend_outfit')) return textResp(city + '现在' + wd.condition + '，' + wd.temp + '°C，但我没有穿衣建议工具。');
    const of = resultFor('recommend_outfit');
    if (!of) return callTools(fc('recommend_outfit', { temp: wd.temp, condition: wd.condition }));
    const ofd = of.data || {};
    return textResp(city + '现在' + wd.condition + '，' + wd.temp + '°C。建议穿' + (ofd.outfit || '合适衣物') + (ofd.bringUmbrella ? '，记得带伞。' : '，不用带伞。'));
  }

  if (/删除|删掉/.test(q) && /待办/.test(q)) {
    const idMatch = q.match(/第\\s*(\\d+)\\s*条|#(\\d+)/);
    const id = idMatch ? Number(idMatch[1] || idMatch[2]) : 1;
    if (!hasTool(req.tools, 'delete_todo')) return textResp('当前没有删除待办的权限。');
    const dr = resultFor('delete_todo');
    if (!dr) return callTools(fc('delete_todo', { id }));
    if (dr.data?.ok) return textResp('已删除待办「' + (dr.data.deleted?.title || '#' + id) + '」。');
    return textResp('未能删除：' + (dr.data?.error || '未知原因'));
  }

  if (/待办/.test(q)) {
    if (!hasTool(req.tools, 'list_todos')) return textResp('没有查看待办的工具。');
    const lr = resultFor('list_todos');
    if (!lr) return callTools(fc('list_todos', {}));
    const list = lr.data?.todos || [];
    const pending = list.filter((x: any) => !x.done).map((x: any) => x.title);
    return textResp('当前共有 ' + list.length + ' 条待办，未完成：' + (pending.join('、') || '无') + '。');
  }

  if (/适合跑步/.test(q)) {
    const city = citiesIn(q)[0];
    if (!city) return textResp('你想在哪个城市跑步？');
    const w = resultFor('get_weather', city);
    if (!w) return callTools(fc('get_weather', { city }));
    const a = resultFor('get_air_quality', city);
    if (!a && hasTool(req.tools, 'get_air_quality')) return callTools(fc('get_air_quality', { city }));
    const wd = w.data || {};
    if (wd.temp == null) return textResp('没有查到' + city + '的天气。');
    const ad = a?.data;
    const head = city + '现在' + wd.condition + '，' + wd.temp + '°C';
    if (!ad || ad.aqi == null) return textResp(head + '。空气质量暂时查不到，出门前最好再看一眼当地的实时数据。');
    return textResp(head + '，空气质量指数 ' + ad.aqi + '（' + ad.level + '）。');
  }

  if (/天气|多少度|气温/.test(q)) {
    if (/所有|每个|全部/.test(q)) return callTools(fc('get_weather', { city: CITIES[results.length % CITIES.length] }));
    const city = citiesIn(q)[0];
    if (!city) return textResp('你想查哪个城市的天气？');
    const w = resultFor('get_weather', city);
    if (!w) return callTools(fc('get_weather', { city }));
    const wd = w.data || {};
    if (wd.temp == null) return textResp('没有查到' + city + '的天气。');
    return textResp(wd.city + '现在' + wd.condition + '，' + wd.temp + '°C。');
  }

  return textResp('（模拟模型）收到：「' + q.slice(0, 40) + '」。');
}

async function getRealClient() {
  if (!realClientPromise) {
    realClientPromise = (async () => {
      const mod: any = await import('openai');
      const OpenAI = mod.default || mod.OpenAI;
      return new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        baseURL: process.env.OPENAI_BASE_URL || undefined,
      });
    })();
  }
  return realClientPromise;
}

async function model(req: any, options?: { signal?: AbortSignal }) {
  calls++;
  seq++;
  const step: TraceStep = { kind: 'model', request: structuredClone(req) };
  trace.push(step);

  if (!forceMock && process.env.OPENAI_API_KEY) {
    const client = await getRealClient();
    const response = await client.responses.create(
      {
        model: process.env.OPENAI_MODEL || req.model,
        instructions: req.instructions,
        input: req.input,
        tools: req.tools,
        max_output_tokens: req.max_output_tokens,
        text: req.text,
      },
      options?.signal ? { signal: options.signal } : undefined,
    );
    step.response = response;
    return response;
  }

  const items = typeof req.input === 'string' ? [{ role: 'user', content: req.input }] : Array.isArray(req.input) ? req.input : [];
  await sleep(10, options?.signal);
  const out = mockRespond(items, req);
  step.response = out;
  return out;
}

/** 课程代码里用的 client：用法和 new OpenAI() 一样，只实现 responses.create。 */
export const client = {
  responses: { create: model },
};
`;
}

function buildChecksSource(): string {
  return `// 本地行为检查：与网页上 8.1 结业课的检查一致，始终在模拟模型下运行。
import { recommendOutfit, runAgent } from './mini-agent.ts';
import { getCalls, getTrace, resetRuntime, setForceMock } from './runtime.ts';

setForceMock(true);

function expect(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

const checks: Array<{ label: string; run: () => Promise<void> }> = [
  {
    label: 'recommendOutfit 按气温和雨雪返回正确建议',
    async run() {
      const cold = recommendOutfit({ temp: 6, condition: '晴' });
      const rain = recommendOutfit({ temp: 18, condition: '小雨' });
      const hot = recommendOutfit({ temp: 26, condition: '多云' });
      expect(cold && /羽绒|厚/.test(cold.outfit) && cold.bringUmbrella === false, '6°C 晴返回：' + JSON.stringify(cold));
      expect(rain && /薄外套|外套/.test(rain.outfit) && rain.bringUmbrella === true, '18°C 小雨返回：' + JSON.stringify(rain));
      expect(hot && /短袖/.test(hot.outfit) && hot.bringUmbrella === false, '26°C 多云返回：' + JSON.stringify(hot));
    },
  },
  {
    label: '问杭州穿什么：串联 get_weather 和 recommend_outfit 回答',
    async run() {
      const r = await runAgent('杭州现在适合穿什么？');
      const toolNames = (r?.steps || []).filter((s: any) => s.type === 'tool').map((s: any) => s.name);
      expect(toolNames.includes('get_weather') && toolNames.includes('recommend_outfit'), '工具轨迹：' + (toolNames.join(' -> ') || '无'));
      expect(typeof r.answer === 'string' && r.answer.includes('18°C') && r.answer.includes('带伞'), '回答：' + r.answer);
    },
  },
  {
    label: '换北京也能答对',
    async run() {
      const r = await runAgent('北京现在适合穿什么？');
      expect(typeof r.answer === 'string' && r.answer.includes('6°C') && /羽绒|厚/.test(r.answer) && r.answer.includes('不用带伞'), '问北京时回答：' + r.answer);
    },
  },
  {
    label: '工具抛异常时不崩，删除待办前先确认',
    async run() {
      const r1 = await runAgent('西安现在适合跑步吗？');
      expect(typeof r1.answer === 'string' && r1.answer.includes('查不到'), '工具出错时回答：' + r1.answer);
      const r2 = await runAgent('帮我删掉第 1 条待办', { onConfirm: () => false });
      const deleted = getTrace().filter((s) => s.kind === 'tool' && s.name === 'deleteTodo');
      expect(deleted.length === 0 && r2.answer.includes('取消'), '拒绝删除后回答：' + r2.answer);
    },
  },
  {
    label: '停不下来的问题在 maxSteps 次后停下',
    async run() {
      const r = await runAgent('把所有省会城市的天气都查一遍', { maxSteps: 3 });
      expect(getCalls() === 3 && r.answer.includes('步数上限'), '请求了 ' + getCalls() + ' 次，回答：' + r.answer);
    },
  },
];

let failed = 0;
for (const c of checks) {
  resetRuntime();
  try {
    await c.run();
    console.log('✓ ' + c.label);
  } catch (err: any) {
    failed++;
    console.error('✗ ' + c.label + '：' + (err?.message || err));
  }
}

console.log(\`\\n共 \${checks.length} 项检查，通过 \${checks.length - failed} 项。\`);
if (failed > 0) process.exit(1);
`;
}

function buildReadmeSource(): string {
  return `# 我的最小 Agent（Agent Lab 结课代码包）

这份代码包来自你在 Agent Lab 完成的各章综合课与结业课 8.1。

## 文件说明

| 文件 | 说明 |
| --- | --- |
| \`mini-agent.ts\` | 你的最小 Agent 主文件（未通过的综合课已用参考实现补齐并在文件内注明） |
| \`runtime.ts\` | 课程的已提供函数：\`client\`、天气/空气/待办工具。设置了 \`OPENAI_API_KEY\` 时，\`client.responses.create\` 交给 OpenAI 官方 SDK 发出；没设置时走模拟模型 |
| \`checks.ts\` | 与网页上 8.1 结业课一致的行为检查（始终在模拟模型下运行） |
| \`README.md\` | 本地运行说明 |

## 本地运行（模拟模型，无需 API Key）

推荐用 [Bun](https://bun.sh/)，直接执行 TypeScript，不需要提前安装依赖：

\`\`\`sh
bun mini-agent.ts
bun checks.ts
\`\`\`

也可以使用 Node.js 24（内置类型擦除，无需 tsx）：

\`\`\`sh
node mini-agent.ts
node checks.ts
\`\`\`

## 切换到真实模型（OpenAI 或 DeepSeek）

密钥只在你自己的电脑上通过环境变量传入，不会上传到课程网站。

### OpenAI

用 Bun 运行（缺少 \`openai\` 时 Bun 会自动安装）：

\`\`\`sh
OPENAI_API_KEY=你的密钥 bun mini-agent.ts
\`\`\`

可选指定模型名（默认 \`gpt-4.1-mini\`）：

\`\`\`sh
OPENAI_API_KEY=你的密钥 OPENAI_MODEL=gpt-4.1-mini bun mini-agent.ts
\`\`\`

如果使用 Node.js 24，请先安装官方 SDK 再运行：

\`\`\`sh
npm install openai
OPENAI_API_KEY=你的密钥 node mini-agent.ts
\`\`\`

### DeepSeek

DeepSeek 兼容接口只需额外设置 \`OPENAI_BASE_URL\` 和 \`OPENAI_MODEL\`（本代码包显式传递完整 \`input\`，不依赖 \`previous_response_id\`）：

\`\`\`sh
OPENAI_API_KEY=你的DeepSeek密钥 \\
OPENAI_BASE_URL=https://api.deepseek.com \\
OPENAI_MODEL=deepseek-flash \\
bun mini-agent.ts
\`\`\`

DeepSeek 的旧模型名 \`deepseek-chat\` 已经停用，模型名填 \`deepseek-flash\`。
`;
}

export function buildGraduationFiles(getSaved: (id: string) => SavedLesson | null = loadBuildAgentLesson): ZipEntry[] {
  return [
    { name: 'mini-agent.ts', content: buildMiniAgentSource(getSaved) },
    { name: 'runtime.ts', content: buildRuntimeSource() },
    { name: 'checks.ts', content: buildChecksSource() },
    { name: 'README.md', content: buildReadmeSource() },
  ];
}

export function buildMiniAgentZip(getSaved: (id: string) => SavedLesson | null = loadBuildAgentLesson): Uint8Array {
  return createZip(buildGraduationFiles(getSaved));
}

export function downloadMiniAgentZip() {
  const bytes = buildMiniAgentZip(loadBuildAgentLesson);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mini-agent.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
