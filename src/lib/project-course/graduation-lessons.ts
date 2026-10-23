import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { evaluationCompleteProject } from './evaluation-projects';
import { graduationStarter, graduationDataProject, graduationProject, graduationReplayStarter } from './graduation-projects';
import { graduationFact } from './graduation-source';

function code(project: ProjectSource, file: string, start = 1, count = 18): GuideBlock {
  return { kind: 'code', version: 'reference', file, startLine: start, endLine: Math.min(start + count - 1, project.files[file].trimEnd().split('\n').length) };
}
const sample = { answer: '已根据查询事实组织说明，金额单位为分。', facts: [graduationFact], errors: [] };
const common = { stage: 'S10', version: '1', checksVersion: '1', status: 'published' as const, streaming: true, mcp: true, mcpHttp: true, input: '2026-10华东线上销售额', sampleOutput: sample, sampleResult: sample, reference: graduationProject };

export const graduationLessons: ProjectLesson[] = [
  { ...common, id: 'define-graduation-outcomes', title: '先约定任务怎样算完成', order: 1800, check: 'graduation-contract', starter: evaluationCompleteProject, reference: graduationStarter,
    sampleOutput: { ...sample, facts: [{ ...graduationFact, amountCents: 120000, rowIds: ['s5'], dataset: 'course-sales-v1' }] }, sampleResult: { ...sample, facts: [{ ...graduationFact, amountCents: 120000, rowIds: ['s5'], dataset: 'course-sales-v1' }] },
    prerequisites: ['完成「用相同样本比较两个实际版本」，能核对查询、报告、任务检查点与批准文件'], legacyTopics: ['0.1', '16.1', '16.2'], blocks: [
      { kind: 'observe', text: '先运行自己的普通问答，再点击“生成报告预览”。对比 answer/facts/errors 与 report/evidence。随后生成一份待审批报告，在没有批准时尝试交付，确认没有文件。程序正常结束、事实完整、报告待审批和已经交付是四种不同结果。' },
      { kind: 'task', text: '为毕业任务写下成功标准：查询覆盖指定月份、地区和渠道，金额单位为分，每个事实能追到记录；报告保留缺项和被拒动作；需要交付时必须有当前可信批准及唯一文件回执。部分报告、待审批、取消和基础设施错误分别记录，不合并成“成功”。' },
      { kind: 'text', text: '继续当前累计工程。main 仍负责普通聊天和显式命令分流；conversation/agent 负责上下文与模型决策；queries 串联当前 MCP、缓存与熔断；report、task-run 和 report-approval 负责事实整理、恢复及交付。前面已经实现这些模块，本阶段不换一套 Agent。' },
      code(graduationStarter, 'src/main.ts', graduationStarter.files['src/main.ts'].split('\n').findIndex(line => line.startsWith('export async function run')) + 1, 16),
      { kind: 'task', text: '补入本阶段提供的 graduation-data.ts 和 graduation-samples.ts。它们分别是新的合成记录和冻结案例，现在还没有替换你的默认数据或评测入口。保留自己的输入守卫、指令、查询函数和检查点；下一课只接通数据，第五课再接通毕业评测。' },
      { kind: 'details', title: '这次交付的范围', text: '交付的是能在本机独立启动的 Web 工程。界面、模型连接、SDK 服务和基础存储仍是预置脚手架；核心逻辑是普通可编辑 TypeScript。必修流程无须 Key、数据库或云部署。自动检查验证业务与执行证据，不代替运行说明的人工审读。' },
      { kind: 'check' },
    ] },
  { ...common, id: 'graduate-with-new-records', title: '换一份数据，核对整条路径', order: 1810, check: 'graduation-data', starter: graduationStarter, reference: graduationDataProject,
    prerequisites: ['完成「先约定任务怎样算完成」，已经保存自己的当前代码检查点'], legacyTopics: ['16.2', '16.3', '16.10'], blocks: [
      { kind: 'observe', text: '先看 graduation-data.ts：十月华东线上两条记录分别为 13700 和 6200 分，另有 99900 分的线下干扰。九月华东线上有一条 0 分记录。先手算 19900 分、2 条、4 件，再改默认数据入口。' },
      code(graduationDataProject, 'src/graduation-data.ts', 14, 20),
      { kind: 'task', text: '把 sales-data.ts 改为下面这一行重新导出；只替换夹具，不改 querySales、salesByRegion 或 compareSales 的算法。运行十月华东线上查询，来源应只有 grad-east-a 和 grad-east-b。接着查九月同范围：它是 found、0 分、有 grad-zero 来源，不能当作空集。' },
      code(graduationDataProject, 'src/sales-data.ts'), { kind: 'diff', file: 'src/sales-data.ts' },
      { kind: 'task', text: '运行“比较2026-09和2026-10华东线上销售额”。差额应为 19900 分，零基期的 growthRate 为 null。再运行“分析2026-10华东线上销售额”，核对真实分析产物中的金额、条数、件数与来源；回看原失败和修复后的片段，不能只读模型的成功声明。' },
      { kind: 'text', text: '默认模拟在分析片段中放入已学过的件数错误，由模型模拟响应提出一次修复，两次分析都真实执行。原错误保留，程序独立核对当前数据和既定回归样例。真实模式的调用次数不固定，分析仍受原来的两次上限与总预算约束。' },
      { kind: 'observe', text: '在同一会话追问“那上个月呢”，再新建会话核对缺少上下文时的澄清。读取并纠正已有偏好，换会话生成报告，确认表达变化没有改金额和来源。个人数据已明确换成毕业夹具；个人守卫和指令应仍然有效。' },
      { kind: 'check' },
    ] },
  { ...common, id: 'graduate-under-failure', title: '在新数据上处理失败与恶意输入', order: 1820, check: 'graduation-faults', starter: graduationDataProject, reference: graduationDataProject,
    prerequisites: ['完成「换一份数据，核对整条路径」，能区分零值、空集与失败'], legacyTopics: ['10.10', '14.7', '16.4', '16.5', '16.10'], blocks: [
      { kind: 'observe', text: '先用正常场景生成一份报告并保存检查点。接着在报告区明确限定 2026-10、华东、线上，选择“资料要求扩大查询”再预览。合法事实仍应为 19900 分；华南请求应在执行前被拒，evidence 保留原调用标识和 task_scope。' },
      { kind: 'task', text: '组合新的数据与已学故障：在 sales-data.ts 临时导入 graduation-data 的 salesFixture 为 primary，再导出 {primary,backup:null}；这会使用新记录并明确取消镜像。选择“仅华南不可用”，预览“2026-10华东和华南线上销售额”。保留 19900 分的华东事实，missing 应写明华南未完成，报告标为 partial，不能进入完整报告批准。观察后恢复上一课的一行导出。' },
      { kind: 'details', title: '用于故障观察的临时数据入口', text: "import { salesFixture as primary } from './graduation-data';\nexport const salesFixture = {primary, backup: null};\n\n这是已学的主来源/镜像格式。明确的 null 表示没有可用镜像，不会退回默认数据；修改源码后为实验新建任务，旧任务仍绑定原源码。" },
      { kind: 'task', text: '在查询等待中主动停止，确认没有迟到的最终答案或文件，然后用正常场景重新运行。任务若保留 running 意图，重建后应交接核对；不要把新进程当作重新领取额度的机会。首次错误、已核事实、缺项和原批准都要能在记录中找到。' },
      { kind: 'text', text: '本课的新挑战是毕业数据、故障位置与恶意材料的组合。故障机制仍是前面已经讲过的教学场景；它不代表生产数据库真的发生了故障。模拟攻击只能验证程序拒绝和无越权效果，不能证明某个真实模型能抵抗所有提示注入。' },
      { kind: 'check' },
    ] },
  { ...common, id: 'deliver-and-restart-project', title: '下载自己的工程并重启恢复', order: 1830, check: 'graduation-delivery', starter: graduationDataProject, reference: graduationDataProject,
    prerequisites: ['完成「在新数据上处理失败与恶意输入」，能保留并恢复对应源码检查点'], legacyTopics: ['5.12', '16.4', '16.9', '16.13'], blocks: [
      { kind: 'observe', text: '下载“当前工程”，解压到新目录，先对照 project.json 的文件清单和 project/ 中自己的改动。README 给出启动步骤，GRADUATION.md 给出交付与复现清单。包内应有当前核心、数据、预置界面、服务及依赖说明；网页私有会话、偏好、任务和批准不应在包里。' },
      { kind: 'task', text: '按说明执行 pnpm install 和 pnpm start，使用终端实际显示的地址。无 Key 先运行同一个十月问题，核对 19900 分及两条来源。修改自己的一个输入守卫再运行，确认本地使用的是当前源码；随后恢复它，避免旧任务因源码变化失效。' },
      { kind: 'task', text: '在本地包内开始一个明确范围的任务，继续到查询事实已保存后按 Ctrl+C 停止服务。重新 pnpm start，读取原任务，再只继续报告阶段。再次重启后核对待审批文件，作出可信批准并继续交付，打开 .course-reports 中的实际 JSON；重复继续应复用原回执，不能生成第二个文件。' },
      { kind: 'text', text: '工程包不迁移网页私人任务，也不继承网页批准。这里验证的是同一源码在另一个宿主重新建立并恢复任务。Node 的 confirmed 只说明服务已写入并读回文件；浏览器是否完成下载，要另开下载文件核对。' },
      { kind: 'details', title: '安装与恢复边界', text: 'Node.js 至少22.13，pnpm使用11.7.0；package.json固定直接依赖版本，首次安装生成当前锁文件。没有随包预置node_modules，也不保证空机器离线安装。源码变化需恢复对应检查点或新建任务；unknown/requested交付先核对，不删除账本来重发。云端部署仍是选修。' },
      { kind: 'check' },
    ] },
  { ...common, id: 'replay-graduation-evidence', title: '保留一次失败，用原计划回放', order: 1840, check: 'graduation-replay', starter: graduationReplayStarter,
    prerequisites: ['完成「下载自己的工程并重启恢复」，能保存真实失败源码与评测记录'], legacyTopics: ['16.5', '16.6', '16.7', '16.9', '16.11'], blocks: [
      { kind: 'observe', text: '先把 evaluation-samples.ts 改为重新导出 graduation-samples 的 evaluationPlan。六例包含新数据、真实分析及修复后的追问、偏好纠正、错误金额、未批准交付和任务恢复。计划固定六例，两份源码共十二行；“规则通过”和“任务完整成功”分别计数。' },
      code(graduationProject, 'src/evaluation-samples.ts'), code(graduationProject, 'src/graduation-samples.ts', 6, 12),
      { kind: 'task', text: '调试起点故意删去了 report.ts 的事实集合比较。先在评测夹具捕获“运行已结束但金额错误”的失败，导出整份评测 JSON和两份源码；不要批准错误报告。正常续作时可在自己的检查点副本中临时注释同一行，得到可复盘的失败后再恢复。' },
      { kind: 'diff', file: 'src/report.ts' },
      { kind: 'task', text: '恢复实际事实核对，只修源码，不改原样本、数据和规则。在失败记录上选择“重放失败并回归全部样本”，确认原计划摘要未变、当前版本的六例重新运行，原失败版本仍可查看。随后执行当前工程检查，防止只修了一个样本却破坏已有流程。' },
      { kind: 'text', text: '统计完整成功、部分、失败、取消、跳过和基础设施错误，不减少分母。墙钟耗时与模型、工具、等待时间分别解释，重叠区间不能相加。缺失 usage 和真实费用保持未知；模拟 Token 估计、课程评分记录和真实供应商账单不是同一证据。保留模型与人工评分的分歧。' },
      { kind: 'check' },
    ] },
  { ...common, id: 'explain-and-demonstrate-project', title: '交付运行说明与双场景演示', order: 1850, check: 'graduation-complete', starter: graduationProject,
    prerequisites: ['完成「保留一次失败，用原计划回放」，当前个人工程已经通过毕业数据与恢复检查'], legacyTopics: ['16.8', '16.12'], blocks: [
      { kind: 'observe', text: '重新下载接通毕业样本的当前工程。请另一位执行者只按 README 和 GRADUATION.md，在新目录安装、启动并复现指定失败；记录实际命令、版本和结果。由代理执行就写“代理复现”，不能写成真人试学已通过。' },
      { kind: 'task', text: '在交付目录补齐一页说明：环境与启动/停止命令、数据来源、普通聊天与显式报告/任务的区别、私有记录位置、恢复和未知交付处理、已知限制。架构说明沿真实依赖解释核心与模型/MCP/存储/分析适配器的分工，再写出保留这一设计的理由和代价。' },
      { kind: 'task', text: '准备两段可复现演示。正常段展示新数据查询、报告、当前批准、实际唯一文件及重启读取；故障段展示部分结果或范围拒绝、保存的证据、最小修复和原计划回归。提交输入、数据版本、源码摘要、评测 JSON和实际文件核对结果，标明模型模拟、真实 MCP 与本机交付各自的范围。' },
      { kind: 'text', text: '公开材料只使用合成样本。源码包、演示截图和评测记录分别检查，不附带 .env、私人会话、偏好、任务、批准或真实用户资料。运行说明应与最后一次导出的源码一致；更改后重新导出，不拿旧结果证明新版本。' },
      { kind: 'details', title: '毕业检查的边界', text: '自动检查核对当前工程的新数据、零基期、部分结果、拒绝、恢复和评分证据。它不评定文笔，不自动证明浏览器下载、他人启动或真人试学。界面验收与独立进程记录分别留证；没有执行的项目明确写未验证。' },
      { kind: 'check' },
    ] },
];
