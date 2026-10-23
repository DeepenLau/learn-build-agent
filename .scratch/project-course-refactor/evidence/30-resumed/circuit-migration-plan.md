# 任务 30：真实个人工程的最小课程迁移方案

本方案只在 `/tmp` 准备候选源码和补丁。仓库、原始 `main`、浏览器工程草稿、学习记录与业务任务记录均未修改。

## 已核对的来源

- 当前工程：`/Users/deepen/Downloads/project-learning-record (8).json` 的 `current.project`，`retry-handoff-v1`、revision 19、51 个文件。
- 个人改动基线：同一导出的 `checkpoints[0].draft.project`，`circuit-challenge-v1`、revision 0、51 个文件。`current.base.project` 是更早的 `retry-handoff-v1`，只有 36 个文件，不能把之后所有熔断文件都误认为个人实现。
- 目标课程：集成目录 `/Users/deepen/.codex/worktrees/project-course-integration/learn-build-agent` 的 `circuit-budget-challenge`，lesson version 2、checksVersion 4，阶段参考为 `circuit-complete-v2`。
- 已读取 `AGENTS.md`、`docs/agents/domain.md`、`GLOSSARY.md`、ADR 0004–0007。ADR 0005 要求延续个人工程，参考版本不能直接覆盖；本方案按个人差异逐文件合并，保留原入口。

## 结论与问题归属

原个人工程保存完好。普通输入仍能查询出 120000 分、来源 s5；它运行的是旧版“字符串直接生成报告”的链路。当前课程将普通聊天、显式 `preview-report`、会话、偏好、缓存和熔断统一成可累计的链路。旧 `circuit-main.ts` 没有 `preview-report` 分支，且把 `实验 ` 当作熔断实验；当前 `实验 ` 是缓存实验，`熔断实验 ` 才是熔断入口。这些差异可以直接从两份源码确认，属于课程接口与练习版本更新，不能据 12/45 就认定编辑器丢稿、运行时失效或用户守卫错误。

同样，新增会话/偏好/缓存文件，`QuestionOptions`、工具复用凭据、任务的 `queryContext`、修复后的未解决错误判断、任务并发保存与预算收尾，都是当前累计课程源码已有的接线。迁移不更改检查规则，不放宽预算或安全边界。没有证据需要改产品运行器来兼容这份旧工程；这不等于证明产品不存在其它缺陷。

## 个人差异保留

以下原文件逐字保持：

- `src/main.ts`：仍先 trim；普通字符串和对象 question 都执行 `personalQuestion`，以“私密”开头时抛出 `personal_input_guard`。仍调用原 `runCircuitBusiness`。
- `src/prompt.ts`：保留“保持我的简短表达。”及全部个人提示词。
- `src/sales-query.ts`：完整个人文件与末尾个人注释保留，不触碰业务查询计算。
- `src/tools.ts`：个人注册与分派实现保持不变；它已支持 `queryExecutor`/callId，不需要为了格式统一替换。
- `src/circuit-fallback.ts`：保留学习者已完成的完整 `factKey` 等价检查。
- `src/circuit-queries.ts`：保留旧文件，但新入口不再依赖它，避免删除原稿。它通过类型检查。

`src/report.ts` 只迁移会话和偏好接线，保留“我的报告先写范围。”与整段报告提示词。`src/contracts.ts` 保留个人已有声明格式，补充新接口。

## 逐文件变更

候选共 76 个文件：25 个缺失模块补入，14 个已有文件迁移，0 删除。其余 37 个已有文件字节不变。

| 文件 | 最小需要的变化与理由 |
|---|---|
| `src/circuit-main.ts` | 在原函数名与传入 instructions 上接入当前命令分流：`熔断实验 `、缓存 `实验 `、task、审批、preview-report、偏好、普通聊天。个人 main 本身不变。 |
| `src/contracts.ts` | 补 PreferenceAdapter、可选 session/preference、toolReceipt/reuseToolResult；旧接口保留。 |
| `src/budget.ts` | 改为导出累计课程 context-budget 的同名 buildRequest，保留调用面。 |
| `src/agent.ts` | 保留现有 Agent 的解析/预算/工具逻辑，增加历史、onTurn、记忆预算和纯查询批次并发。 |
| `src/report.ts` | generateReport 通过 answerQuestion 获取当前完整轮及 circuit；正文用 buildReportRequest，保留个人报告说明。 |
| `src/report-approval.ts` | queryContext 改成 QuestionOptions，prepare 沿用同一 generateReport；部分报告禁入完整审批仍保留。 |
| `src/task-progress.ts` | 用任务冻结 queryContext 运行 answerQuestion，并将完整轮交给 missingFor；避免重包 MCP 初始化。 |
| `src/task-snapshot.ts` | 创建时保存传入 queryContext；不为旧已存任务填默认状态。 |
| `src/task-contract.ts` | 增加严格校验的 queryContext，保留 circuit/missing/retry 等契约。 |
| `src/task-run.ts` | start 捕获会话上下文；并发工具保存串行化；查询走新的统一阶段入口，保留授权、身份、审批与交接检查。 |
| `src/retry-contract.ts` | 补当前缓存/查询错误白名单；不把未知错误当可重试。 |
| `src/retry-run.ts` | 按当前状态大小保留预算、减少重复保存、候选事实延迟结算；仍保留累计 used、原始失败与终态守卫。 |
| `src/circuit-contract.ts` | 补 query_permission/cache 等安全错误类别及原课程白名单映射。 |
| `src/circuit-report.ts` | 通过完整轮排除已被实际修复的分析错误；继续保留未解决缺项及对应筛选条件。 |
| `src/context-session.ts` | 新增当前课程提供的会话状态契约。 |
| `src/context-prompt.ts` | 新增上下文说明。 |
| `src/context-policy.ts` | 新增上下文预算策略。 |
| `src/context-budget.ts` | 新增统一请求预算计算。 |
| `src/context-compact.ts` | 新增完整轮裁剪规则。 |
| `src/context-summary.ts` | 新增历史摘要生成与校验。 |
| `src/context-memory.ts` | 新增读取/追加/裁剪会话的 helper。 |
| `src/memory-contract.ts` | 新增偏好接口与状态契约。 |
| `src/memory.ts` | 新增偏好命令入口。 |
| `src/memory-observation.ts` | 新增观察所得偏好的确认流程。 |
| `src/memory-recall.ts` | 新增严格校验后召回；无候选不无效取时钟。 |
| `src/memory-context.ts` | 新增将有效偏好放入模型上下文。 |
| `src/memory-budget.ts` | 新增偏好与上下文共同预算。 |
| `src/memory-correct.ts` | 新增显式偏好纠正。 |
| `src/report-preference.ts` | 新增让当前有效报告偏好参与真实正文请求。 |
| `src/conversation.ts` | 新增 answerQuestion，衔接个人 Agent、会话、记忆和统一查询入口。 |
| `src/task-context.ts` | 新增任务创建时冻结原问题上下文。 |
| `src/queries.ts` | 新增统一 local/MCP/分析/缓存/熔断注册；cache miss 才走 circuit.read。 |
| `src/analysis-history.ts` | 新增完整分析轮证据识别。 |
| `src/query-outcome.ts` | 新增判断当前轮未解决的查询/分析失败。 |
| `src/query-cache-contract.ts` | 新增查询缓存与来源/权限版本契约。 |
| `src/query-read.ts` | 新增真实读取的注册与回执。 |
| `src/query-cache.ts` | 新增缓存与 single-flight，绑定 callId 和可信工具复用凭据。 |
| `src/cache-lab.ts` | 新增当前 `实验 ` 的缓存观察驱动。 |
| `src/query-pool.ts` | 新增查询并发队列和取消。 |

## 应用顺序与边界

1. 保留现有学习记录下载与浏览器内工程检查点。补丁仅针对 source SHA 与每文件旧 SHA 完全匹配的 revision 19；如已有新编辑，重新合并，不能覆盖。
2. 先检查全部旧文件匹配、新增路径确实缺失，再构造一个候选工程并一次性保存。不要让依赖补到一半的工程成为正式检查点。
3. 保留 id、entry、个人版本标签和 current.base、既有 checkpoints、阅读进度；不要因为接入当前课程就自动补记任何完成状态。补丁不改这些元数据。
4. 保存“个人工程升级至熔断课程 v2”检查点后，在浏览器当前规则 4 下重新跑检查，并验证普通问题、显式报告、私密问题守卫和报告个人提示词。
5. 旧业务任务/审批绑定原源码摘要。升级后为验证创建新任务 ID，不篡改旧任务 digest，不把旧 running/审批记录迁为可直接继续。

## 临时交付物与已验证范围

- `/tmp/project-course-30-circuit-migration-patch.json`：39 条逐文件操作。每条有 operation、path、expectedText、expectedSha256、text、resultSha256。先全量预检再应用；只改项目文件，不是可直接覆盖的整份学习记录。
- `/tmp/project-course-30-migrated-candidate.json`：上述补丁在内存合成的 ProjectSource，用于验证。
- `/tmp/project-course-30-circuit-migration.diff`：可审阅逐文件差异。
- `/tmp/project-course-30-circuit-migration-types.json`：调用项目现有 inspectProjectTypes，0 错误。
- `/tmp/project-course-30-circuit-migration-checks.json`：用现有 runProjectChecks 与未修改规则 4，45/45 通过；使用模拟模型与实际课程沙箱/MCP 路径。
- `/tmp/project-course-30-circuit-migration-personal-checks.json`：6/6 额外沙箱验证。普通字符串、preview-report、prepare、task-start 的私密 question 均在模型/工具/MCP 前被拒；普通查询与显式报告完成，实际模型请求分别携带个人短表达和报告范围提示。

没有运行浏览器或独立导出包，也未执行全仓 lint/build：仓库没有更改。45/45 是临时候选的运行证据，不是浏览器个人草稿已经升级的证据。
