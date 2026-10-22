import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { contextFixedStarter, contextFixedProject, contextBudgetProject, contextCompactStarter, contextCompactProject, contextSummaryStarter, contextSummaryProject, contextSummaryValidationStarter, contextSummaryChallengeStarter } from './context-budget-projects';

function code(project: ProjectSource, file: string, from?: string, to?: string): GuideBlock {
  const lines = project.files[file].trimEnd().split('\n');
  const start = from ? lines.findIndex(line => line.startsWith(from)) : 0;
  const end = to ? lines.findIndex((line, index) => index > start && line.startsWith(to)) : lines.length;
  if (start < 0 || end <= start) throw new Error('上下文导读源码范围无效');
  return { kind: 'code', version: 'reference', file, startLine: start + 1, endLine: end };
}
const sample = { answer: '已根据查询事实组织说明，金额单位为分。', facts: [{ status: 'found', amountCents: 120000, rowIds: ['s5'], filters: { month: '2026-10', region: '华东', channel: 'online' }, dataset: 'course-sales-v1', unit: '分' }], errors: [] };
const common = { stage: 'S3', version: '1', checksVersion: '1', status: 'published' as const, streaming: true, input: '2026-10 华东线上销售额', sampleOutput: sample, sampleResult: sample };
export const contextBudgetLessons: ProjectLesson[] = [
  {
    ...common, id: 'context-fixed-cost', title: '先给当前请求和输出留出空间', order: 440, check: 'context-fixed', legacyTopics: ['0.7', '3.6'],
    prerequisites: ['完成「换月份与渠道复验连续追问」，能区分保存的完整轮与本次模型请求'], starter: contextFixedStarter, reference: contextFixedProject,
    blocks: [
      { kind: 'observe', text: '先在已有会话发一个明确查询，展开实际模型请求，找到 instructions、input、tools 和 max_output_tokens。然后把输入换成长文本。上一版只检查整个请求是否超限；现在先确定当前轮必须占多少空间，再决定能带多少历史。' },
      { kind: 'text', text: '上下文窗口同时容纳输入与输出。固定成本包括指令、当前问题及本轮已取得的工具项、工具 Schema、摘要和消息封装；输出上限与安全余量也要预留。Token 不是字符数。本工程沿用 UTF-8 字节的保守估算，方便在模拟中复验边界，不宣称它等于供应商分词器的 Token 数；真实响应中的 usage 另行观察。' },
      { kind: 'task', text: '补入本课提供的 context-policy.ts 和 context-budget.ts。先把原 budget.ts 私有 policy 的取值迁到 context-policy.ts，再将 buildRequest 接到 buildBudgetedRequest；参考窗口 16384、输出 2048、余量 128 与上一课相同，个人调整过的值先保留。agent.ts 仍在每次请求前调用它。本课的实现先不带旧轮，当前问题、固定规则和工具仍完整。下面的模块是已提供的计算与参数检查，本课重点看 cost、remaining 和 output 三处。' },
      code(contextFixedProject, 'src/context-policy.ts'), code(contextFixedProject, 'src/context-budget.ts'), code(contextFixedProject, 'src/budget.ts'),
      { kind: 'text', text: '输出上限取期望值、剩余输出额度和可用空间中的较小值。固定成本加安全余量已经占满窗口时，直接报 budget_error，模型请求数应为 0。缩短输出也救不了已经放不下的输入；执行器的时间、内存和总输出限制仍独立生效。' },
      { kind: 'observe', text: '重新运行明确查询，再输入足够长的多字节文本。对照本次实际请求与失败轨迹：正常时固定要求没有被删，超限时没有模型请求。结果区只显示本次运行。需要保留对照时，先检查本课行为并点击“导出新版学习记录”，保存包含本次源码与轨迹的备份；修改、重检后再导出一份。' }, { kind: 'check' },
    ],
  },
  {
    ...common, id: 'context-whole-turns', title: '按完整轮选择最近的历史', order: 450, check: 'context-window', legacyTopics: ['3.3', '3.8'],
    prerequisites: ['完成「先给当前请求和输出留出空间」，能找到剩余上下文和输出预留'], starter: contextFixedProject, reference: contextBudgetProject,
    blocks: [
      { kind: 'observe', text: '先在当前会话运行两个明确查询，再看下一请求。起点不带旧轮，因此只有当前问题。先确认这个基线，再加入窗口选择。' },
      { kind: 'task', text: '只修改 context-budget.ts 的 selected 部分：按用户问题把旧历史分成完整轮，先校验调用配对，从最近一轮开始逐轮加入；一轮放不下就停止。每次尝试都计算实际候选 input 的成本。maxHistoryTurns 限定最多带两轮，0 明确表示不带历史，不能直接用 slice(-0)。当前轮的工具调用和回执不能参与旧历史裁剪。' },
      code(contextBudgetProject, 'src/context-budget.ts'), { kind: 'diff', file: 'src/context-budget.ts' },
      { kind: 'observe', text: '把 maxHistoryTurns 依次设成 2、1、0，观察实际模型请求中的旧用户问题数量。再恢复 2、缩小 contextWindow，观察是否因空间不足退到一轮或零轮。运行检查前，先导出工程备份保留个人实验值，再恢复参考配置：窗口 16384、期望输出和剩余输出额度均为 2048、安全余量 128、maxHistoryTurns 为 2。保留的每个 function_call_output 都应有同轮原调用；reasoning 和其它受支持供应商项跟随整轮保留。' },
      { kind: 'text', text: '窗口选择只改变发送的历史，不删除原会话。没有历史且当前问题缺少月份时，模型可以先澄清；不能用程序猜出一个月份来掩盖裁剪影响。下一课精简冗余字段，滚动摘要课再保留移出窗口的事实。检查会用不同长度的完整轮验证 2、1、0 三种结果。' }, { kind: 'check' },
    ],
  },
  {
    ...common, id: 'compact-tool-context', title: '精简工具结果并保留查询依据', order: 460, check: 'context-compact', legacyTopics: ['3.7', '10.3'],
    prerequisites: ['完成「按完整轮选择最近的历史」，能在实际请求中找到配对的工具回执'], starter: contextCompactStarter, reference: contextCompactProject,
    blocks: [
      { kind: 'observe', text: '先检查实际请求里的工具结果。当前查询已经很简洁；为了观察区别，可在 agent.ts 写入回执的 JSON 中临时加入 displayExplanation 长说明，再运行一次。后续请求应能减少这段重复展示文字，原始会话记录仍保留它。' },
      { kind: 'task', text: '补入已提供的 context-compact.ts。在 context-budget.ts 导入 compactItems，并在估算和选轮前用它处理输入数组。它仅精简能通过既有事实 Schema 的工具结果，保留 ok、完整 fact，或失败 code；其它无法识别的回执原样保留并继续计入预算。不要重新生成 call_id，不改调用参数，也不把结果文本拼进 instructions。' },
      code(contextCompactProject, 'src/context-compact.ts'), { kind: 'diff', file: 'src/context-budget.ts' },
      { kind: 'text', text: '条件、单位、金额和来源属于依据。地区排名的条数与件数、比较的两期事实及零基期原因也不能省略。只删除 displayExplanation 这类展示字段；若原工具返回含未识别的新事实字段，先更新事实契约，再决定哪些可以精简。' },
      { kind: 'observe', text: '查看下一条实际模型请求：长说明应消失，月份、地区、渠道、金额和 rowIds 保持一致。展开已保存会话，原输出仍在。检查会换金额和来源，直接比较实际请求中的精简结果；界面文字变短但请求没变，仍会失败。' }, { kind: 'check' },
    ],
  },
  {
    ...common, id: 'roll-context-summary', title: '把移出窗口的事实写入滚动摘要', order: 470, check: 'context-summary', legacyTopics: ['3.9', '3.6', '16.3'],
    prerequisites: ['完成「精简工具结果并保留查询依据」，能区分原始会话、发送窗口和当前事实'], starter: contextSummaryStarter, reference: contextSummaryProject,
    blocks: [
      { kind: 'observe', text: '先把历史上限设为 0，在旧会话中问“那上个月呢？”。没有锚点时会澄清。本课加入摘要后，再做同样观察：旧条件可以用于理解追问，当前金额仍必须由新工具查询取得。' },
      { kind: 'text', text: '这里做的是程序核对的结构化事实摘要，不是模型生成的自然语言总结，也不额外调用模型。它从配对工具回执提取事实，保留原问题、调用条件和证据；相同查询范围用较新的事实更新，月份、地区和渠道都参与区分。摘要标明 historical 和 needsRequery，无法确认的工具失败单独保留，不改写成销售为零。最近的查询未确认时，追问先澄清，不能回退到更早的成功范围；明确的新查询成功后再建立锚点。' },
      { kind: 'task', text: '补入 context-summary.ts 和 context-memory.ts。现有 main 只把 readSession、historyFor、appendTurn 的导入改为 context-memory，保留个人输入守卫、角色指令、工具注册和 runAgent。新模块兼容旧 schema 1，成功保存后写 schema 2；不改宿主 session 接口和 16 KB 上限。context-summary 提供提取与核对，下一课展开核对规则。' },
      code(contextSummaryProject, 'src/context-memory.ts'), { kind: 'diff', file: 'src/main.ts' },
      { kind: 'task', text: '在 context-budget.ts 按参考把 prefix 读成历史摘要；每次尝试保留几轮时，将移出窗口的整轮合入摘要，再对“摘要数据项＋保留轮＋当前轮”统一计费。实际请求只发送精简事实与不确定性标记，不把原始证据副本都塞进去。按参考补充 context-prompt.ts 的摘要说明；这些数据仍放在 input 的 assistant 历史项中，instructions 只放解释边界的固定规则。' },
      code(contextSummaryProject, 'src/context-budget.ts', '  const original'), code(contextSummaryProject, 'src/context-summary.ts', 'export function mergeSummary', 'export function readSummaryPrefix'), { kind: 'diff', file: 'src/context-prompt.ts' },
      { kind: 'text', text: '摘要最多保存 8 个查询范围，超出后记录 omitted；未确认项保留在 unresolved。会话最多保存 8 个完整轮，接近 16 KB 时提前整轮移出，按原时间顺序更新摘要；最新完整轮仍放不下时明确失败。旧摘要和旧原始轮不能倒过来覆盖较新的更正。这里不提供无限记忆，也不恢复未完成业务任务。' },
      { kind: 'observe', text: '明确查询后继续换月份与渠道，展开实际请求中的 context_summary，核对旧月份与来源仍在。刷新网页或重启本地服务，再选同一会话继续。源码包不带网页个人会话；本地先完成一轮再重启，才能验证自己的保存记录。' }, { kind: 'check' },
    ],
  },
  {
    ...common, id: 'verify-context-summary', title: '用原工具证据核对摘要', order: 480, check: 'context-summary-validation', legacyTopics: ['3.10', '10.3'],
    prerequisites: ['完成「把移出窗口的事实写入滚动摘要」，能找到摘要事实与对应原调用证据'], starter: contextSummaryValidationStarter, reference: contextSummaryProject,
    blocks: [
      { kind: 'observe', text: '先运行检查，查看漏渠道、错金额、错来源和过度确定四个输入。自己的正确实现应在模型请求前拒绝；参考起点故意移除了语义比较，需要复现时先保留个人工程再切换。字段能通过 Schema，仍可能与原始证据不符。' },
      { kind: 'task', text: '在 readSummary 中逐字段核对事实与证据：查询范围包含渠道，金额、单位、来源和空集状态都使用既有 factKey 比较；比较事实还包含两期、差额、增长率及零基期原因。摘要不能声称 current 或取消 needsRequery。生成候选事实时复制原证据，避免修改候选金额时连证据一起改掉。已有正确实现可保留，直接检查。' },
      code(contextSummaryProject, 'src/context-summary.ts', 'export function readSummary', 'function evidenceFromTurn'), code(contextSummaryProject, 'src/context-summary.ts', 'export function mergeSummary', 'export function summaryItem'), { kind: 'diff', file: 'src/context-summary.ts' },
      { kind: 'text', text: '这些核对能发现摘要与留存证据的偏差，不能证明本地历史从未被人为篡改，也不证明事实现在仍有效。当前答案只接受本次工具回执；历史摘要用于理解范围，不授予工具权限，不作为无需重查的最新金额。错误记录保留供备份，失败不会把坏摘要写成新成功轮。' }, { kind: 'check' },
    ],
  },
  {
    ...common, id: 'repair-context-summary', title: '修复丢失渠道的摘要并重新查询', order: 490, check: 'context-summary-challenge', legacyTopics: ['3.11', '3.12', '16.3'],
    prerequisites: ['完成「用原工具证据核对摘要」和两月销售比较，能区分零基期与缺事实'], starter: contextSummaryChallengeStarter, reference: contextSummaryProject,
    blocks: [
      { kind: 'observe', text: '先用自己的工程做一次明确的线上查询，再把原始历史上限设为 0 并追问。正确摘要仍保留 online。故障起点在 summaryItem 删除了 anchor.channel，实际下一请求因此可能把线上扩大成全部渠道；先看请求里的锚点和实际 query_sales 参数，再看金额差异。' },
      { kind: 'task', text: '只修 context-summary.ts 的摘要投影，保留完整查询范围，不能用一段固定答案遮住偏差。修改前先检查本课行为，点击“导出新版学习记录”保存故障报告的源码与轨迹。修复后恢复参考预算、重新检查并再导出一份，对照两份备份中的请求、筛选条件、金额与 rowIds；结果区不会自动保存历次运行。不要改原始数据来让错误金额凑巧正确。' },
      code(contextSummaryProject, 'src/context-summary.ts', 'export function summaryItem', 'export function readSummaryPrefix'), { kind: 'diff', file: 'src/context-summary.ts' },
      { kind: 'observe', text: '检查会替换线上金额、加入很大的线下干扰，随后让旧月份金额发生更正，并比较两个月。零基期必须保留两期来源和 zero_base 原因，growthRate 为 null。换数据后仍应通过，硬编码金额、忽略渠道或拿旧摘要直接计算都会失败。' },
      { kind: 'task', text: '最后下载当前个人工程，在本地明确查询、追问、关闭服务再启动后继续。核对导出的仍是自己的预算、摘要模块和查询函数；网页行为检查与本地新进程恢复分别提供证据。真实模型理解与表达质量需要另行观察，模拟通过不代表供应商质量。' }, { kind: 'check' },
    ],
  },
];
