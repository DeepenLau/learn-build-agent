import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { describeToolStarter, describeToolProject, validateToolProject, executeToolProject, salesToolProject, salesChallengeStarter } from './sales-tools';

const question = '2026-10 华东销售额是多少？';
const call = { type: 'function_call', name: 'query_sales', call_id: 'sales_2026_10_east', arguments: '{"month":"2026-10","region":"华东"}' };
const fact = { filters: { month: '2026-10', region: '华东' }, dataset: 'course-sales-v1', unit: '分', status: 'found', amountCents: 180000, rowIds: ['s5', 's6'] };
const receipt = { callId: call.call_id, result: { ok: true, fact } };
const answer = { answer: '已按工具记录核对销售额，金额单位为分。', facts: [fact], errors: [] };
const code = (project: ProjectSource, file: string): GuideBlock => ({ kind: 'code', version: 'reference', file, startLine: 1, endLine: project.files[file].trimEnd().split('\n').length });
const common = { stage: 'S2', version: '1', checksVersion: '1', status: 'published' as const, streaming: true };

export const salesLessons: ProjectLesson[] = [
  {
    ...common, id: 'describe-sales-tool', title: '观察模型提出的查询请求', order: 200,
    prerequisites: ['完成「换一批记录检查结构化回答」，能找到模型的完整 output'],
    legacyTopics: ['0.2', '1.1', '1.2', '1.3', '1.5', '1.6', '2.1', '2.2', '4.1', '10.1'],
    starter: describeToolStarter, reference: describeToolProject, check: 'tool-description',
    input: '{"region":"华东","amountCents":32000,"source":"row-01"}', sampleOutput: { region: '华东', amountCents: 32000, source: 'row-01' },
    blocks: [
      { kind: 'observe', text: '先运行上一课的 JSON 摘要，再展开模型返回的 output。它只有回答正文。接好本课代码后，把输入换成「2026-10 华东销售额是多少？」；你会看到 query_sales 的函数名、参数字符串和 call_id，工程返回 decision。此时还没有工具执行，不能把模型提出的金额当作查询结果。' },
      { kind: 'text', text: '模型负责提出查询，工具读取记录并计算，入口负责验证和派发。本例工具只读课程销售数据。描述说明用途，JSON Schema 描述 month、可选 region 和禁止额外字段；它帮助模型组织请求，实际执行许可仍由程序判断。销售数据不是实时业务数据。' },
      code(describeToolProject, 'src/tool-contract.ts'),
      { kind: 'task', text: '参考起点保留 S1 入口与摘要指令，另提供本阶段模块及可编译的接口、预算脚手架。继续自己的工程时，点击「补入本课提供的文件」。已有文件不会覆盖：在 contracts.ts 把 ModelRequest.input 扩成 string | unknown[]，添加 tools，并补上数据与工具适配器声明，保留 stream、完整 output 和 usage。在 budget.ts 把 tools 和数组历史也计入输入估计，将 contextWindow 设为 16384，maxOutputTokens 和 remainingOutputTokens 都设为 2048；保留安全余量和原有检查。下一次模型请求仍先经过 buildRequest。' },
      code(describeToolProject, 'src/contracts.ts'), code(describeToolProject, 'src/budget.ts'),
      { kind: 'text', text: '工具参数、查询实现、分发和终答校验文件随本课一起提供，便于逐课运行；本课只使用 queryTool。querySchema 与 validateCall 下一课展开，查询函数在「执行自己的销售查询」使用，复杂筛选与两月比较在后续销售查询课继续实现。接口中的 registerTool、tool、hasData、data 也先供后面两课接线。' },
      { kind: 'task', text: '在已有 main.ts 导入 queryTool，把它传给 buildRequest。保留你自己的输入处理、指令和 streamAnswer；收到响应后从完整 output 找 function_call。有调用时返回 decision；没有调用时，只有输入本身通过旧摘要规则才继续解析模型终答，销售问题缺少工具调用就失败。暂时只允许一个调用。对照参考入口逐处接线，不要覆盖自己的输入校验。' },
      code(describeToolProject, 'src/main.ts'),
      { kind: 'task', text: '更新已有 prompt.ts：保留你的角色规则，增加“销售问题先查询”的要求，并用本课终答字段替换旧的销售问题输出格式。直接输入摘要 JSON 的旧格式继续保留。下面的指令是可运行示例；模型选择工具的能力要在真实模型下另行观察。' },
      code(describeToolProject, 'src/prompt.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'observe', text: '输入华南、华北或“全部地区”的月份问题，查看工具建议是否改变。网页模拟只识别 YYYY-MM 加这些范围，按请求内容生成调用，不理解任意自然语言；未知输入会提示 simulation_scope。检查也只验证代码行为。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'validate-sales-call', title: '在执行前检查工具名与参数', order: 210,
    prerequisites: ['完成「观察模型提出的查询请求」，能区分参数字符串与解码后的值'], legacyTopics: ['2.3', '2.4', '2.8', '4.2', '4.8', '10.5', '10.8'],
    starter: describeToolProject, reference: validateToolProject, input: question, check: 'tool-validation', sampleOutput: { decision: { call, args: { month: '2026-10', region: '华东' } } }, sampleResult: { decision: { call, args: { month: '2026-10', region: '华东' } } },
    blocks: [
      { kind: 'observe', text: '先运行起点，看到 decision 中的 arguments 仍是字符串。tool-contract.ts 已提供完整的 validateCall，先按下文核对校验顺序。本课只在 main.ts 接入它：导入 validateCall，把返回改为 { decision: validateCall(call) }，保留上一课请求与流式处理。' },
      code(validateToolProject, 'src/tool-contract.ts'),
      { kind: 'text', text: '模型输出是 unknown。先验证调用对象与 call_id，再精确匹配 query_sales，之后 JSON.parse 参数并执行 querySchema.safeParse。TypeScript 类型和模型看到的 JSON Schema 都不能替代这次运行时检查。月份必须存在且是 01–12，地区只能来自 regions，strict 拒绝 execute 等额外字段。' },
      { kind: 'task', text: '接好入口后，核对 validateCall 的现有分支：校验失败时保留原 call，返回 unknown_tool、invalid_json 或 invalid_arguments；本课还不执行工具。call_id 为空、过长或含非法字符时直接失败，避免后续回执配错。不要用对象原型属性查找工具，也不要把未知名称改成默认工具。' },
      code(validateToolProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'observe', text: '运行检查，分别查看缺月份、13 月、范围外地区、额外字段、constructor 和坏 JSON 的结果。每项都不应出现工具执行事件。合法请求则显示解码后的 args；下一课才把它交给实际函数。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'execute-sales-tool', title: '执行自己的销售查询', order: 220,
    prerequisites: ['完成「在执行前检查工具名与参数」，能读取 safeParse 的成功分支'], legacyTopics: ['2.5', '2.9', '2.11', '2.13', '13.1'],
    starter: validateToolProject, reference: executeToolProject, input: question, check: 'tool-execution', sampleOutput: { receipt }, sampleResult: { receipt },
    blocks: [
      { kind: 'observe', text: '先运行起点：参数通过验证，仍没有工具执行。打开 sales-data.ts，找到 s5 的 120000 分和 s6 的 60000 分；这两条记录同属 2026-10 华东。完成本课后，轨迹会出现实际 query_sales 调用与 180000 分的结果。' },
      { kind: 'text', text: 'query-sales.ts 是已提供的可编辑查询实现。它校验数据、按月份和可选地区筛选，再累加整数分；返回 filters、unit、dataset 与同批记录的 rowIds。数据格式错误、读取故障或求和溢出都失败。合法空集返回 empty、null 和空 rowIds；有记录的零金额返回 found 和 0。复杂筛选在后续销售查询课展开。' },
      code(executeToolProject, 'src/query-sales.ts'),
      { kind: 'task', text: 'tools.ts 已提供 registerSales 和 dispatch。先核对 registerSales 如何注册 querySales，再在已有 main.ts 导入这两个函数，在首次模型请求前注册一次；将上一课返回 decision 的位置改为 await dispatch(call, adapters)，返回 { receipt }。参数校验与 adapters.tool 调用均已在 dispatch 内，本课保持这些 helper 不变。' },
      code(executeToolProject, 'src/tools.ts'), code(executeToolProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'text', text: '正常网页运行和下载工程都读取 sales-data.ts。行为检查通过 hasData/data 注入另一批公开记录，检验当前代码而不改你的源码。未注入时使用工程夹具；显式注入的坏数据必须失败。readError 是课程故障开关，不代表已连接真实数据库。' },
      { kind: 'observe', text: '把工程夹具中的华东金额和记录 ID 改掉再运行，核对工具结果随之改变。再试没有记录的月份，保留一条 0 分记录，以及设置 readError: true。查看工具调用和结果共享的 operationId 与 callId；打印一段类似日志不能替代这两条真实事件。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'feedback-sales-facts', title: '把查询结果交回模型', order: 230,
    prerequisites: ['完成「执行自己的销售查询」，能按 callId 找到一次工具结果'], legacyTopics: ['2.9', '4.9', '4.10', '13.2'],
    starter: executeToolProject, reference: salesToolProject, input: question, check: 'tool-feedback', sampleOutput: answer, sampleResult: answer,
    blocks: [
      { kind: 'observe', text: '先运行起点。工程已经得到 receipt，模型还没看见查询结果。完成反馈后会有第二次模型请求，最终展示包含 facts 和 errors 的 JSON 回答。流式中先看到的“准备读取”只是过程文字。' },
      { kind: 'task', text: '在你已有 main.ts 中保留注册、dispatch 和 receipt，将直接返回回执改成构建 history：先放原问题，再展开完整 response.output，最后添加 function_call_output。call_id 使用 receipt.callId，output 用 JSON.stringify(receipt.result)。成功、空集和失败都沿这个入口反馈。' },
      code(salesToolProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'text', text: '只回传 output_text 会丢掉原调用和非文本上下文。保留完整 output 后，模型能按原 call_id 理解回执。第二次请求也经过 buildRequest，历史和工具说明都占预算。本课限制一次工具调用；再次请求工具会明确失败，下一课再实现有上限的多轮循环。' },
      { kind: 'task', text: '补入 grounded-answer.ts，在入口导入 parseGroundedAnswer，解析第二次响应的 output_text，传入本次 receipts。保留旧 answer.ts 处理直接摘要输入；不要对工具调用或过程文字提前做最终 JSON 解码。已有 prompt.ts 应已约定 answer、facts、errors，核对字段名一致。' },
      code(salesToolProject, 'src/grounded-answer.ts'),
      { kind: 'text', text: '终答先通过 JSON 与字段校验，再把 facts、errors 与真实回执比较。来源顺序可以不同，金额、范围、单位、数据集和记录集合必须一致。这里只证明结构化事实字段一致；自然语言 answer 是否准确表达这些事实，后续报告校验课继续处理。' },
      { kind: 'observe', text: '运行检查，查看第二次请求是否带着原 reasoning、message、function_call 和同标识回执。检查会替换记录和 call_id，也会故意让终答改写金额或返回坏 JSON；错误终答不应显示为完成。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'grounded-sales-challenge', title: '换记录复验有来源的回答', order: 240,
    prerequisites: ['完成「把查询结果交回模型」，能核对输入、工具轨迹与终答'], legacyTopics: ['2.11', '4.10', '13.1', '13.2'],
    starter: salesChallengeStarter, reference: salesToolProject, input: question, check: 'tool-feedback', sampleOutput: answer, sampleResult: answer,
    blocks: [
      { kind: 'observe', text: '继续自己的工程时，先换地区、金额和记录 ID，再运行检查。参考起点故意把查询求和改成累加 0；需要练习定位时，先保留当前工程再选择它。起点仍能运行，也会得到格式正确的终答，但金额与真实记录不符。' },
      { kind: 'task', text: '从工具结果回到 query-sales.ts，修复实际计算。不要在终答里写死 180000，也不要在检查时切换到一份固定记录。保留已有输入检查、预算、流式收尾、参数验证和同标识反馈。' },
      code(salesToolProject, 'src/query-sales.ts'), { kind: 'diff', file: 'src/query-sales.ts' },
      { kind: 'observe', text: '完整检查覆盖另一批记录、零金额、空集、读取故障、越界参数和改写终答。下载当前工程，在本地用同一问题运行，再修改包内 sales-data.ts 复验。网页与本地应使用同一份查询函数与事实契约。' },
      { kind: 'text', text: '检查接受不同的内部实现，会核对宿主记录的实际模型请求、工具调用和结果，不根据日志或代码片段判通过。模型模拟按请求内容和回执推进，不按“第几次请求”发固定答案；它仍不能证明真实模型的理解能力。' },
      { kind: 'check' },
    ],
  },
];
