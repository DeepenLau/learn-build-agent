import type { ProjectLesson } from './guide';
import { requestBudgetStarter, requestBudgetProject, parseAnswerStarter, parsedAnswerProject, validateAnswerStarter, structuredAnswerProject, structuredChallengeStarter } from './structured';

const input = '{"region":"华东","amountCents":32000,"source":"row-01"}';
const sample = { region: '华东', amountCents: 32000, source: 'row-01' };
export const structuredLessons: ProjectLesson[] = [
  {
    id: 'request-budget', title: '在调用前留出输出预算', order: 60, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['完成「分清断流、停止与完整回答」，能在轨迹中核对请求参数'], legacyTopics: ['0.5', '0.7', '4.2', '14.9'],
    starter: requestBudgetStarter, reference: requestBudgetProject, input: '华东本月销售额为 32000 分，来源 row-01。', check: 'budget',
    sampleOutput: '模拟回答：华东本月销售额为 32000 分，来源 row-01。\n收到的指令：你是业务助理，只根据给定记录，用列表回答。',
    blocks: [
      { kind: 'observe', text: '先运行起点，再把输入换成长文本。当前程序只拦截空输入；过长的请求会先到达模型，再由执行器的输出上限终止。查看轨迹，确认失败前是否已经发出请求。' },
      { kind: 'code', version: 'starter', file: 'src/main.ts', startLine: 4, endLine: 8 },
      { kind: 'text', text: '先点「补入本课提供的文件」取得 budget.ts；已有 main.ts、prompt.ts 和流式 helper 都会保留。budget.ts 提供预算值和 UTF-8 字节估计函数，本课补 buildRequest 的检查，再接入你自己的入口。界面与最后一道执行上限仍由脚手架提供。' },
      { kind: 'code', version: 'reference', file: 'src/budget.ts', startLine: 3, endLine: 18 },
      { kind: 'text', text: '本例把上下文窗口设为 2048，最多输出 512，另留 128 安全余量。输入估计包含本次 input、instructions 和这两个字段的 JSON 表示。相加达到 2048 时也拒绝派发，避免把窗口塞满。remainingOutputTokens 是本次练习的剩余输出预算，不是账号余额。' },
      { kind: 'task', text: '在 buildRequest 中拦截空输入、无效预算值和剩余输出不足，再比较输入估计、输出上限与安全余量的总和。在 main.ts 导入 buildRequest，把 streamAnswer 的请求参数改成 buildRequest(input, instructions)。保留你已有的输入处理、指令和流式收尾；不同函数名也按这个调用位置接入。' },
      { kind: 'code', version: 'reference', file: 'src/budget.ts', startLine: 20, endLine: 31 },
      { kind: 'code', version: 'reference', file: 'src/main.ts', startLine: 1, endLine: 10 },
      { kind: 'diff', file: 'src/budget.ts' },
      { kind: 'diff', file: 'src/main.ts' },
      { kind: 'observe', text: '先用短输入运行，再清空输入、粘贴 700 个“数”，或把 remainingOutputTokens 改成 511。三种失败都应发生在模型请求前。点击错误位置，确认它指向本次运行的 budget.ts；恢复预算后再运行短输入。' },
      { kind: 'details', title: '字符、估计量和实际 Token 怎样区分？', text: 'JavaScript 的 length 按 UTF-16 单元计数：“中”的 length 是 1，“😀”是 2；UTF-8 分别占 3、4 字节。本课按 UTF-8 字节保守估算，不使用“字符数除以固定数字”的结论。它不是供应商 tokenizer，也不包含未来加入的工具 Schema。真实调用的 usage 才是供应商返回的用量证据；工具描述与历史的固定成本在后续上下文预算课继续加入。' },
      { kind: 'check' },
    ],
  },
  {
    id: 'parse-model-json', title: '把模型返回解码为 JSON', order: 70, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['完成「在调用前留出输出预算」，能从错误跳到运行快照'], legacyTopics: ['0.9', '0.12', '4.7'],
    starter: parseAnswerStarter, reference: parsedAnswerProject, input, check: 'json', sampleOutput: sample,
    blocks: [
      { kind: 'observe', text: '先运行起点。模型返回是一段 JSON 文本，当前 answer 仍是字符串。展开模型返回，找到 output_text；后面的解码必须使用这个字段。' },
      { kind: 'code', version: 'starter', file: 'src/answer.ts', startLine: 1, endLine: 1 },
      { kind: 'text', text: '参考起点已接好 parseAnswer。继续自己的工程时，先补入 answer.ts，再在 main.ts 导入 parseAnswer，并将返回的 answer 改为 parseAnswer(response.output_text)。模型请求仍经过你的预算检查和 streamAnswer，不能直接解析输入代替读取模型返回。' },
      { kind: 'code', version: 'reference', file: 'src/prompt.ts', startLine: 1, endLine: 1 },
      { kind: 'text', text: '已有 prompt.ts 不会被补文件操作覆盖。把旧的“一句话”或“列表”格式要求更新为 JSON 字段约定，保留自己的角色与事实规则。当前模拟器对包含 JSON 输出要求的请求原样回显输入，支持不同的指令组织方式；它不进行事实提取。输入框也要换成本课的 JSON 记录。' },
      { kind: 'code', version: 'reference', file: 'src/main.ts', startLine: 1, endLine: 11 },
      { kind: 'task', text: '完成 main.ts 与 prompt.ts 的接线后，在 answer.ts 用 JSON.parse 解码 text，返回 unknown。把解码异常转换为 parse_error，提示查看模型返回。保留调用前预算检查，不要在解码失败时返回空对象或默认金额。' },
      { kind: 'code', version: 'reference', file: 'src/answer.ts', startLine: 1, endLine: 7 },
      { kind: 'diff', file: 'src/answer.ts' },
      { kind: 'observe', text: '先运行正常 JSON，再将输入改为 {"amountCents":。这次模型请求已经完成，随后在 answer.ts 解码失败。对照空输入的 input_error：它在派发前结束。点击定位错误；如果切换输入后显示只读快照，先点「返回当前工程」，再改好 JSON 重跑。' },
      { kind: 'text', text: 'JSON.parse 接受对象、数组、数字和 null，也不会阻止负数或缺字段。当前只完成格式解码；下一课会检查字段。课程检查还会独立替换模型返回，以免解析输入文本的错误写法蒙混通过。' },
      { kind: 'check' },
    ],
  },
  {
    id: 'validate-model-fields', title: '检查金额与来源字段', order: 80, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['完成「把模型返回解码为 JSON」，能区分调用前错误和返回后的解码错误'], legacyTopics: ['0.9', '4.7'],
    starter: validateAnswerStarter, reference: structuredAnswerProject, input, check: 'fields', sampleOutput: sample,
    blocks: [
      { kind: 'observe', text: '先运行起点，再把 amountCents 改成 -1 或 "32000"，最后删掉 source。它们仍是合法 JSON，起点会照常返回。本课要让这些结果在展示为有效摘要前失败。' },
      { kind: 'code', version: 'starter', file: 'src/answer.ts', startLine: 1, endLine: 7 },
      { kind: 'text', text: 'Zod 已随工程提供，可用正常 import 导入。z.object 定义对象，safeParse 返回校验结果。region 和 source 要有内容；amountCents 要是非负安全整数，保留 0。strict 拒绝契约没有声明的额外字段。' },
      { kind: 'code', version: 'reference', file: 'src/answer.ts', startLine: 1, endLine: 7 },
      { kind: 'task', text: '保留现有 JSON 解码与 parse_error，再对 unknown 值调用 summary.safeParse。校验失败抛出 schema_error 并列出字段路径；成功时只返回 result.data，不把类型断言当作校验。' },
      { kind: 'code', version: 'reference', file: 'src/answer.ts', startLine: 9, endLine: 22 },
      { kind: 'diff', file: 'src/answer.ts' },
      { kind: 'observe', text: '重新运行负数、字符串金额、缺来源和小数金额，检查它们都得到 schema_error。把金额改为 0、地区改成华北、来源改成 north-zero，应该成功。坏 JSON 仍应得到 parse_error；空输入仍不派发。' },
      { kind: 'text', text: '本课只检查字段类型、范围和来源字段是否存在。来源字符串存在，不代表这条记录真实可查；金额符合类型，也不代表算得正确。S2 会查询课程记录，S4 再把模型报告与工具事实逐项核对。' },
      { kind: 'check' },
    ],
  },
  {
    id: 'structured-answer-challenge', title: '换一批记录检查结构化回答', order: 90, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['完成预算、JSON 解码和字段校验三课；能从运行轨迹查找原始模型返回'], legacyTopics: ['0.3', '0.12', '0.13', '4.2', '4.7', '14.9'],
    starter: structuredChallengeStarter, reference: structuredAnswerProject,
    input: '{"region":"西南","amountCents":67000,"source":"southwest-new"}', check: 'fields', sampleOutput: { region: '西南', amountCents: 67000, source: 'southwest-new' },
    blocks: [
      { kind: 'observe', text: '本课参考起点故意削弱了 amountCents 的规则。继续自己的工程时，先用新记录、-2、1.5 和 0 做迁移检查；已有校验正确就保留它。需要练习故障定位时，可先保留当前工程再选择这个参考起点，确认哪种值被误收后再修复。' },
      { kind: 'code', version: 'starter', file: 'src/answer.ts', startLine: 3, endLine: 7 },
      { kind: 'task', text: '只修正 answer.ts 的金额规则，让非负安全整数通过，同时拒绝负数、小数和超出安全整数范围的数字。再运行本课行为检查；如果仍失败，先根据具体错误类别和文件位置修复，不要一次改掉所有模块。' },
      { kind: 'diff', file: 'src/answer.ts' },
      { kind: 'observe', text: '用新地区、新金额、新来源复验，再测试零值、坏 JSON、缺来源、空输入和过长输入。展开实际模型请求与返回，核对你的工程没有把某一份练习记录写成固定答案。' },
      { kind: 'text', text: '这次检查故意替换部分模型响应，用来验证工程读取了实际返回并执行了解码与字段规则。检查通过只说明这些程序行为满足约定；尚未验证供应商质量，也未证明摘要与业务事实一致。下载当前工程后，可以用相同输入再检查一次。' },
      { kind: 'check' },
    ],
  },
];
