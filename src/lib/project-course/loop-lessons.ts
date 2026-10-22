import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { salesToolProject } from './sales-tools';
import { decisionProject, batchToolProject, boundedAgentProject, resilientAgentProject, loopChallengeStarter } from './agent-loop';


// Adding supplied files must leave the preceding entry runnable.
const decisionStarter: ProjectSource = {
  ...salesToolProject, version: 'agent-decision-start-v1',
  files: { ...salesToolProject.files, 'src/decision.ts': decisionProject.files['src/decision.ts'] },
};
const loopStarter: ProjectSource = {
  ...batchToolProject, version: 'agent-loop-start-v1',
  files: { ...batchToolProject.files,
    'src/agent.ts': boundedAgentProject.files['src/agent.ts'],
    'src/limits.ts': boundedAgentProject.files['src/limits.ts'],
  },
};
const code = (project: ProjectSource, file: string): GuideBlock => ({
  kind: 'code', version: 'reference', file,
  startLine: 1, endLine: project.files[file].trimEnd().split('\n').length,
});
const eastFact = { status: 'found', amountCents: 180000, rowIds: ['s5', 's6'], filters: { month: '2026-10', region: '华东' }, dataset: 'course-sales-v1', unit: '分' };
const southFact = { status: 'found', amountCents: 120000, rowIds: ['s7', 's8'], filters: { month: '2026-10', region: '华南' }, dataset: 'course-sales-v1', unit: '分' };
const singleAnswer = { answer: '已按工具记录核对销售额，金额单位为分。', facts: [eastFact], errors: [] };
const batchAnswer = { ...singleAnswer, facts: [eastFact, southFact] };
const common = { stage: 'S2', version: '1', checksVersion: '1', status: 'published' as const, streaming: true };

export const loopLessons: ProjectLesson[] = [
  {
    ...common, id: 'decide-agent-step', title: '分清工具请求与最终回答', order: 250,
    prerequisites: ['完成「换记录复验有来源的回答」，能在完整 output 中找到调用和回执'],
    legacyTopics: ['1.4', '1.6', '13.2'], check: 'loop-decision',
    starter: decisionStarter, reference: decisionProject,
    input: '2026-10 华东销售额是多少？', sampleOutput: singleAnswer, sampleResult: singleAnswer,
    blocks: [
      { kind: 'observe', text: '先运行一次销售查询，再输入“介绍当前能力”。上一版只接受工具问答或已有销售摘要，直接介绍能力会得到 missing_tool。本课把“继续执行工具”“进入终答校验”和“响应无效”分开处理。' },
      { kind: 'text', text: '先看完整 output 中有没有 function_call。有调用时，即使 output_text 写着“准备读取”，也要继续执行。没有调用且正文非空，才能进入终答校验；只有空白或 reasoning 等非文本项时，返回 invalid_response。非空文字仍要通过已有 JSON、字段和事实规则。' },
      code(decisionProject, 'src/decision.ts'),
      { kind: 'task', text: '点击“补入本课提供的文件”取得 decision.ts。参考起点仍使用上一版 main；补文件不会替你接线。在现有 main.ts 导入 decide，把手写的 calls 筛选和缺调用分支改为读取 decision.kind。工具分支使用 decision.calls；终答分支继续校验模型返回，保留原有直接摘要输入的兼容处理。' },
      code(decisionProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'task', text: '第二次模型返回也交给 decide；本课仍只接受一次工具调用，若它继续要求工具，保留 call_limit。保留自己的输入整理与守卫、registerSales、预算检查和 streamAnswer，不要用参考入口整段覆盖这些定制。' },
      { kind: 'text', text: '“观察模型提出的查询请求”已提供本课需要的契约：ModelRequest 接受字符串或数组及 tools，ModelResponse 保留完整 output，Adapters 支持 stream 与工具接口。本课不增加契约字段。prompt.ts 继续要求销售问题先查询，终答使用 answer、facts、errors；若你的指令要求所有问题都查询，收窄为需要销售数据的问题，保留角色和语气规则。' },
      { kind: 'observe', text: '再运行“介绍当前能力”：应只请求一次模型，facts 和 errors 都为空，没有工具执行。运行正常销售问题时，先看到过程文字，再看到实际工具调用。检查中的空响应与重复 call_id 场景应在工具派发前失败。' },
      { kind: 'text', text: '“介绍当前能力”是本课模拟器提供的明确输入。模拟检查验证分支与执行次数；它不证明真实模型会对所有问题做出正确决策。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'complete-tool-batch', title: '处理同一轮的全部工具调用', order: 260,
    prerequisites: ['完成「分清工具请求与最终回答」，能把一个工具结果按原 call_id 回传'],
    legacyTopics: ['1.6', '2.9', '2.10', '4.9', '4.10', '13.1', '13.2'], check: 'loop-batch',
    starter: decisionProject, reference: batchToolProject,
    // A single query keeps both the preceding and new version runnable.
    input: '2026-10 华东销售额是多少？', sampleOutput: singleAnswer, sampleResult: singleAnswer,
    blocks: [
      { kind: 'observe', text: '先运行单地区查询，再把输入换成“2026-10 华东和华南销售额”。起点会在 call_limit 处停止。展开第一轮模型返回，找到两条同名 query_sales：它们的地区和 call_id 不同，两条都是合法请求。' },
      { kind: 'task', text: '在已有 main.ts 中移除“只能有一个调用”的限制，建立 receipts 数组，遍历 decision.calls，逐个 await dispatch 后保存回执。沿用 dispatch 对名称和参数的验证；本课不增加另一处分发入口。' },
      code(batchToolProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'text', text: '这里按顺序执行同一批调用，还没有引入并发。一项返回失败回执时仍继续处理其它项。成功、合法空集和失败各自占一份 receipt，不要让一次异常抹掉其它范围已经取得的事实。' },
      { kind: 'task', text: '第二次请求的 history 保留原问题和完整 response.output，再为每份 receipt 添加 function_call_output。call_id 使用该 receipt 的 callId，output 序列化它自己的 result。把全部 receipts 交给 parseGroundedAnswer，核对终答 facts 与 errors。已有 prompt、contracts、查询函数和输入守卫继续保留。' },
      { kind: 'observe', text: '重跑双地区问题，在轨迹中核对两次实际工具执行。华东应来自 s5/s6，华南来自 s7/s8；第二次模型请求中，两份回执都能找到原调用。再用倒序同批场景运行，按 call_id 找对应结果，不依赖数组第一个位置表示华东。' },
      { kind: 'text', text: '本课只处理一轮中的全部调用。第二次响应若还请求工具，仍会停止；下一课让新的合法批次回到同一循环。部分读取失败的故障开关会在“保留已经取得的查询事实”加入。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'bounded-agent-loop', title: '把工具问答接成有限循环', order: 270,
    prerequisites: ['完成「处理同一轮的全部工具调用」，能核对一整批原调用与回执'],
    legacyTopics: ['1.7', '1.8', '4.11', '14.9'], check: 'loop-bounds',
    starter: loopStarter, reference: boundedAgentProject,
    input: '2026-10 华东和华南销售额', sampleOutput: batchAnswer, sampleResult: batchAnswer,
    blocks: [
      { kind: 'observe', text: '先用正常同批场景运行双地区问题，上一版可以完成。再选择分批查询：模型先要一个地区，收到回执后再要另一个，旧入口会在第二次响应处停下。本课要让这一批工具继续执行，直到取得有效终答或碰到上限。' },
      { kind: 'task', text: '点击“补入本课提供的文件”取得 agent.ts 和 limits.ts；起点的 main 仍是上一课实现。agent.ts 已提供循环模块。下面核对 history、receipts、调用标识与计数的用途，再把自己的入口从两次固定请求接到循环。' },
      code(boundedAgentProject, 'src/agent.ts'),
      { kind: 'text', text: 'history 在本次运行开始时放入一次用户问题。工具分支追加本轮完整 output 与全部回执，再继续下一轮；receipts 保存已取得的事实和失败。终答分支校验后立即 return，空响应仍会失败。本课尚未跨运行保存会话，后面的上下文课再处理这件事。' },
      { kind: 'text', text: 'seen 在每次 runAgent 内重新建立。本实现拒绝本次历史已经用过的 call_id，避免猜测回执属于哪次调用。同一工具名可以多次出现；参数不同的查询也不应被名称去重。下一次独立运行会重新计数，不沿用旧 seen。' },
      code(boundedAgentProject, 'src/limits.ts'),
      { kind: 'task', text: '在已有 main.ts 导入 runAgent，保留你的输入清理和校验，在模型工作开始前 registerSales 一次，然后 return runAgent(input, adapters, instructions)。旧的两次模型请求、dispatch 和终答处理移入 agent.ts；不要同时保留两套执行路径。prompt 仍从你自己的模块传入，contracts 沿用上一课。' },
      code(boundedAgentProject, 'src/main.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'text', text: '当前上限是 3 次模型请求、4 次工具尝试、7 个步骤；一个步骤是一次模型请求或工具尝试。reserve 在操作前检查，再递增计数。工具尝试进入 dispatch 后可能因非法参数被拒绝，因此尝试数与实际 tool-call 数不总相等。同一批中的两个工具只增加一次模型请求。' },
      { kind: 'observe', text: '分别运行正常同批、倒序同批和分批查询。默认数据下前两种需要两次模型请求，分批需要三次；三种路径都应得到同一组有来源的事实。再运行首轮能力介绍与永不终答场景，检查前者直接结束、后者在下一次派发前停止。' },
      { kind: 'text', text: '每次请求仍经过 buildRequest，完整历史和工具说明都占输入预算。limits 管本课的核心次数；执行器还会限制总运行时间、模型输出与资源。改大 limits 不会解除平台限制，也不能靠 catch 把强制终止变成完成。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'keep-partial-facts', title: '保留已经取得的查询事实', order: 280,
    prerequisites: ['完成「把工具问答接成有限循环」，能按调用标识核对成功与失败回执'],
    legacyTopics: ['2.10', '4.9', '4.10', '4.14', '13.1', '13.2'], check: 'loop-partial',
    starter: boundedAgentProject, reference: resilientAgentProject,
    input: '2026-10 华东和华南销售额', sampleOutput: batchAnswer, sampleResult: batchAnswer,
    blocks: [
      { kind: 'observe', text: '先运行双地区查询，确认两份事实都存在。本课加入一个明确的课程故障：只有查询指定地区时读取失败，用来观察另一份成功事实是否仍保留。它不连接真实数据库，也不依赖这是第几次模型请求。' },
      { kind: 'task', text: '在已有 query-sales.ts 的 datasetSchema 增加可选 failRegion，允许值沿用 regions。读取失败判断增加“failRegion 与本次 query.region 相同”的条件；保留你已有的数据校验、筛选、求和和来源计算。这里不需要改 main、prompt 或 contracts。' },
      code(resilientAgentProject, 'src/query-sales.ts'), { kind: 'diff', file: 'src/query-sales.ts' },
      { kind: 'task', text: '接好故障判断后，在 sales-data.ts 的夹具对象中添加 failRegion: "华南"，保留原 rows。运行双地区问题，核对华东成功，华南得到 data_unavailable。完成观察后移除 failRegion，再运行正常数据。' },
      { kind: 'text', text: 'dispatch 会把实际异常转成带原 callId 的失败回执；循环继续把这一批回执交给模型。终答的 facts 应保留华东记录，errors 应列出华南失败。合法空集仍是 empty 事实，含查询范围与空来源，不能用它替代读取失败。' },
      { kind: 'observe', text: '换成倒序同批和分批查询，再看失败是否仍绑定华南。替换华东金额或记录 ID，确认成功事实随之改变。模型解释再流畅，也必须通过事实和失败回执核对；不能把缺少的范围补成零金额。' },
      { kind: 'text', text: '“运行完成”表示这次程序正常结束；errors 非空时，查询任务仍有未完成部分。两月比较会在后面的查询课实现，缺少一份事实时不能据此计算差额或增幅。停止或超时可能拿不到终答 JSON，此前成功的工具结果仍可在运行轨迹中查看。' },
      { kind: 'check' },
    ],
  },
  {
    ...common, id: 'loop-budget-challenge', title: '修复多发一次的循环并核对中断', order: 290,
    prerequisites: ['完成「保留已经取得的查询事实」，能读出实际请求次数与最后一次成功工具结果'],
    legacyTopics: ['1.8', '1.9', '1.10', '1.12', '4.5', '4.11', '4.14', '13.1', '13.2', '14.9'], check: 'loop-challenge',
    starter: loopChallengeStarter, reference: resilientAgentProject,
    input: '2026-10 华东销售额是多少？', sampleOutput: singleAnswer, sampleResult: singleAnswer,
    blocks: [
      { kind: 'observe', text: '继续自己的工程时，先运行永不终答场景，检查第 3 次模型请求之后有没有多发第 4 次。参考起点故意把次数检查中的 >= 改为 >；正常单次查询仍能运行。需要练习故障定位时，先保留当前工程再选择这个起点。' },
      { kind: 'task', text: '在 agent.ts 的 reserve 中修正边界比较，达到上限时就在派发前结束，计数仍在实际尝试前递增。不要通过删除下一轮请求、写死某个回答或把所有同名工具都当重复来通过检查。' },
      code(resilientAgentProject, 'src/agent.ts'), { kind: 'diff', file: 'src/agent.ts' },
      { kind: 'observe', text: '分别单独收紧请求数、工具尝试数与步骤数，观察 request_limit、tool_limit、step_limit 对应的停止位置。步骤只够一次模型请求加一次工具时，第二个工具不能执行；已经成功的第一份结果应留在轨迹中。恢复默认上限后重跑正常与分批查询。' },
      { kind: 'text', text: '遇到同一范围反复查询，先检查上一轮是否完整保留了原模型 output，回执是否用了原 call_id，以及 output 是否包含真实 result。反馈正确仍反复请求时，预算负责结束本次运行。同名工具查另一地区是合法工作，不应被这种诊断误删。' },
      { kind: 'observe', text: '选择终答延迟场景。看到工具结果后点击“停止运行”，确认状态变为已停止、旧事实仍能展开、随后没有新的请求或迟到终答。重新运行一次并等待总预算耗尽，再对照超时原因。新运行应重新计数。' },
      { kind: 'text', text: '本场景把工具回执之后的首个终答片段延迟 6 秒，默认总预算为 5 秒。核心 reserve 管次数；主动停止和总超时由已提供的执行器取消等待并终止运行。强制结束时可能没有最终返回对象，不能把先前的过程文字标成业务终答。' },
      { kind: 'text', text: '核对本次轨迹的 runId、调用标识、实际参数与文件位置；不同实现只要满足这些行为即可。下载当前工程后，用相同问题和故障场景复验，检查两端都保留成功证据并停止后续派发。' },
      { kind: 'check' },
    ],
  },
];
