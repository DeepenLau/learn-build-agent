# 09: 110 课对话化分批改写清单、两轮课选型与验收校准方案

Type: grilling
Status: resolved
Blocked by: 07
Parent: [对话式构建 Agent：UI、交互与课程体验重设计](../map.md)

## Question

在 [07: 108 课对话化脚本数据模型与内容改造规范](07-lesson-conversational-schema-and-migration.md) 锁定 `LessonConversation` 三拓扑契约、唯一片段锚点、六项静态门禁与三角色文案规范后，面对仓内 22 个 `*-lessons.ts` 模块共 **110 节课时**（`S1–S10` 必修 108 课 + `E0` 选修 2 课），如何制定可直接拆票并行施工的分批改写清单与宿主实验校准方案？需要逐项敲定：

1. **两轮课（`two-round`）精确选型表与初版快照缺陷边界**：在 95 节有源码变更的课时中，具体哪 ~20 节课定为 `two-round`（其余定为 `single-round`）？每节 `two-round` 课的**初版快照**（`intermediate`）具体剥离哪一处边界守卫，才能确保正常输入可跑、指定故障场景与 `runGuideChecks` 必红，且不改动既有 `starter / reference` 源码摘要？
2. **15 节 `diagnostic` 课的只读实验钩子校准清单**：逐一核对 15 节零源码变更课时，哪些课可直接复用现有故障场景与控制台控件完成观察，哪些原依赖“浏览器临时改一行源码再恢复”的课时（如 `evaluation-replay`、`graduate-under-failure`）需要在宿主模拟场景或评测面板侧补入什么只读对照开关？
3. **22 个课程模块的分批并行施工与平滑迁移策略**：实施阶段是先引入兼容层分阶段按 `S1–S10` 切分若干独立可验收批次并行改写，还是一次性切换类型？每个施工批次如何独立运行 `pnpm check:projects`、阶段 `accept:*`、禁词静态扫描与 `humanizer` 审校而不阻塞其他批次？

## Answer

已通过两轮访谈，并结合全仓 22 个 `*-lessons.ts` 模块（110 节**课时**）的 TypeScript 编译、QuickJS 沙箱默认运行及 `runProjectChecks` 实测核验，正式锁定 110 课拓扑配比、22 节 `two-round` 精确选型表、15 节 `diagnostic` 校准清单与 P0 / B1–B8 / 收口三阶段并行迁移方案：

### 1. 全库配比总览与门禁 4（`Red → Green`）极性校准

- **全库 110 课拓扑精确配比**：
  - **`single-round`（单轮能力增量课）**：**73 课**（`starter !== reference`）。
  - **`two-round`（两轮边界踩坑加固课）**：**22 课**（`starter !== intermediate !== reference`，**初版快照**统一命名为 `<reference.version>-initial`，挂载于各模块对应 `*-projects.ts`，不改动任何既有 `starter / reference` 的 `id`、`version` 与 `files` 摘要）。
  - **`diagnostic`（零源码变更观察与诊断课）**：**15 课**（`starter === reference`，其中 **9 课单轮诊断**、**6 课双轮递进诊断**）。
- **`promptScaffold` 支架精确分布**：
  - **`'challenge'`（共 22 课，初始折叠要素胶囊）**：覆盖 `S1–S8` 全部 15 节显式 `*-challenge` **阶段挑战**课（`structured-answer-challenge`、`grounded-sales-challenge`、`loop-budget-challenge`、`sales-region-tool-challenge`、`repair-context-summary`、`persistent-preference-challenge`、`recover-task-without-replay`、`mcp-query-challenge`、`mcp-http-boundary-challenge`、`bounded-analysis-challenge`、`analysis-repair-challenge`、`retry-handoff-challenge`、`query-cache-challenge`、`circuit-budget-challenge`、`hostile-content-challenge`）、`S2` 综合双故障排错课 `debug-sales-query`，以及 `S10` 毕业阶段全部 6 课（`define-graduation-outcomes`、`graduate-with-new-records`、`graduate-under-failure`、`deliver-and-restart-project`、`replay-graduation-evidence`、`explain-and-demonstrate-project`）。
  - **`'guided'`（共 88 课，常显要素胶囊）**：其余全部课时。
- **门禁 4 与 `diagnostic` 验收解锁条件校准**（修正 [07: 108 课对话化脚本数据模型与内容改造规范](07-lesson-conversational-schema-and-migration.md) 中“仅排除 2 节 E0”的表述偏差）：
  - **静态极性门禁**：**95 节有源码变更课**（`73 single-round + 22 two-round`）的 `starter` 以及 **22 节 `two-round` 课**的 `intermediate` 在 `runProjectChecks` 下必须至少有 1 项检查为 `Red`；全库 **110 节课**的 `reference` 在 `runProjectChecks` 下必须 100% 为 `Green`（15 节 `diagnostic` 课因 `starter === reference`，其 `starter` 天然全绿）。
  - **`diagnostic` 课三态学习进度联动**：进入 `diagnostic` 课时允许随时运行 `验收套件` 审阅绿色边界证据，但**学习进度**仅在 **`已完成对话`（完成本课全部 `DiagnosticRound`）且 `验收套件` 100% `Green`** 同时满足时才升级为 `已通过验收`（`E0` 两节选修课保持 `optional: true`，不计入主线 108 课完成率）。

### 2. 22 节 `two-round` 课时精确选型与初版快照边界表

以下 22 节课均已通过 `inspectProjectTypes(intermediate) === 0`、默认业务输入正常路径 `completed`、`starter !== intermediate !== reference` 及 `runProjectChecks` 必红实测（已排除 `first-model-request`、`stream-text`、`request-budget` 等宿主底层自带重复防线导致 `intermediate` 意外全绿的伪候选）：

| 序号 | `order` | 阶段与模块 | 课时 ID 与标题 | 支架 | **初版快照**（`<ref>-initial`）相对 `reference` 精确剥离的守卫 | 实测必红检查项（`Red`）与首轮暴露方式 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `40` | `S1` `streaming-lessons.ts` | `stream-interruption` 分清断流、停止与完整回答 | `guided` | `src/model.ts`：`catch` 分支统一归类为 `'stream_interrupted'`，未按 `text` 是否为空区分 `'stream_start_failed'` | `[stream-start-failure]`；切换 `stream-start-failure`（首片段前失败）观察错误码混淆 |
| 2 | `80` | `S1` `structured-lessons.ts` | `validate-model-fields` 检查金额与来源字段 | `guided` | `src/answer.ts`：接入 `summary.safeParse` 但 `amountCents` 仅写 `z.number()`，省去 `.int().nonnegative().max(Number.MAX_SAFE_INTEGER)` | `[structured-negative, structured-decimal, structured-unsafe]`；切换负数或小数金额场景观察漏检 |
| 3 | `90` | `S1` `structured-lessons.ts` | `structured-answer-challenge` 换一批记录检查结构化回答 | `challenge` | `src/answer.ts`：补上 `z.number().int().nonnegative()`，漏掉 `.max(Number.MAX_SAFE_INTEGER)` 安全整数上限 | `[structured-unsafe]`；切换 `structured-unsafe` 或运行验收套件暴露超限精度问题 |
| 4 | `210` | `S2` `sales-lessons.ts` | `validate-sales-call` 在执行前检查工具名与参数 | `guided` | `src/main.ts`：直接返回 `{ call, args: JSON.parse(call.arguments) }`，漏调 `validateCall(call)` 工具白名单与参数 Schema 校验 | `[tool-unknown, tool-prototype, tool-bad-json, tool-missing-month, tool-bad-month, tool-bad-region, tool-extra-args]`；切换未知工具或 13 月场景 |
| 5 | `320` | `S2` `sales-query-lessons.ts` | `compare-sales-months` 用两期事实计算差额与增幅 | `guided` | `src/sales-query.ts`：接通 `compareSales` 与 `facts` Map，但直接计算 `deltaCents / before.amountCents`，漏掉 `before.amountCents === 0`（`zero_base`）守卫 | `[zero-base]`；运行验收套件核对零基期样本 `growthRate: null` 要求 |
| 6 | `340` | `S2` `sales-query-lessons.ts` | `debug-sales-query` 沿首个错误修复查询与比较 | `challenge` | 首轮修复 `src/sales-query-contract.ts` 中覆写 `month: '2026-13'` 的第一处注入故障，保留 `src/sales-query.ts` 渠道筛选误写为 `\|\|` 的第二处故障 | `[channel-intersection, all-regions-online, ...]`；首轮打通查询执行后核对 `rowIds` 混入线下记录 |
| 7 | `450` | `S3` `context-budget-lessons.ts` | `context-whole-turns` 按完整轮选择最近的历史 | `guided` | `src/context-budget.ts`：按 `maxHistoryTurns` 倒序拼接最近完整轮，漏掉逐轮 `cost(candidate) + output + policy.safetyMargin >= policy.contextWindow` 退出判断 | `[one, zero]`；运行验收套件查看长历史挤超窗口用例 |
| 8 | `480` | `S3` `context-budget-lessons.ts` | `verify-context-summary` 用原工具证据核对摘要 | `guided` | `src/context-summary.ts`：补上 `summary.facts` 与原 `evidence` 的 `factKey` 逐项核对，漏掉 `summary.certainty !== 'historical' \|\| !summary.needsRequery` 守卫 | `[wrong-certainty]`；运行验收套件观察伪造 `current` 确定性的摘要未被拒 |
| 9 | `500` | `S3` `preference-lessons.ts` | `choose-persistent-preferences` 只保存明确值得复用的偏好 | `guided` | `src/memory.ts`：将 `explicit` 收紧为 `z.literal(true)`，但 `reusable` 仍保留 `z.boolean()` | `[not-reusable]`；在业务账本或验收套件提交非复用临时信息观察误存 |
| 10 | `530` | `S3` `preference-lessons.ts` | `budget-retrieved-memory` 给可选记忆留出有限空间 | `guided` | `src/memory-budget.ts`：核对可选记忆不挤占 `baseline` 输入项，但漏掉 `candidate.max_output_tokens === baseline.max_output_tokens` 输出预留守卫 | `[budget-memory]`；运行验收套件观察长记忆压缩输出上限 |
| 11 | `620` | `S4` `report-lessons.ts` | `request-report-approval` 为一份具体报告提出审批 | `guided` | `src/report-approval.ts`：完成 `prepare` 待审批报告生成与持久化，漏掉 `record?.state.subject.requestId === command.requestId` 同请求重放幂等返回 | `[prepare-duplicate]`；运行验收套件观察重复 `prepare` 命令抛冲突 |
| 12 | `630` | `S4` `report-lessons.ts` | `review-report-version` 处理批准、拒绝、撤销和过期 | `guided` | `src/report-approval.ts`：实现过期判断与状态流转表，漏掉核对 `record.grant?.decision === target && record.grant.binding === record.binding` | `[untrusted-approve]`；运行验收套件观察无用户决定直接发 `approve` 被放行 |
| 13 | `730` | `S5` `task-lessons.ts` | `validate-task-resume` 核对源码与配置后再恢复 | `guided` | `src/task-run.ts`：补齐 `state.project` 源码摘要一致性校验，`requireModel` 仍为空函数，未拦截缺 Key 真实任务静默切回模拟继续 | `[real-block, compose-only]`；运行验收套件观察真实模式检查点缺配置时未阻断 |
| 14 | `920` | `S6` `mcp-http-lessons.ts` | `end-mcp-connection` 断线后结束本次连接 | `guided` | `src/mcp-errors.ts` 补齐错误分类，但 `src/mcp-client.ts` 捕获断线/已关异常时未置 `available = false`，导致 `closeMcp` 仍调 `terminate` 覆盖原断线回执 | `[disconnected]`；切换 `mcp-disconnect`（查询后连接中断）观察错误被关闭异常覆盖 |
| 15 | `930` | `S6` `mcp-http-lessons.ts` | `bound-mcp-data` 核对外部事实与服务授权范围 | `guided` | `src/mcp-client.ts`：调用前用 `querySchema` 拦截非法参数，但 `tools/call` 返回后直接 `parseMcpResult(value)`，漏调 `verifyMcpFact` 核对查询范围与数据集 | `[wrong-scope, wrong-dataset]`；切换 `mcp-wrong-scope` 观察跨地区假结果被接收 |
| 16 | `1000` | `S7` `analysis-lessons.ts` | `bounded-analysis-contract` 把受限分析接到原工具循环 | `guided` | 完成 `analyze_sales` 注册、主循环与摘要接线，但 `src/context-compact.ts` 未豁免 `analysisCallIds`，把分析产物 `artifact` 在下一轮请求前精简裁掉 | `[actual-groups, empty, zero]`；运行全部地区分析观察第二轮模型请求缺失产物元数据 |
| 17 | `1110` | `S8` `analysis-repair-lessons.ts` | `analysis-repair-patch` 只应用绑定原片段的一处补丁 | `guided` | `src/analysis-patch.ts`：校验 `baseDigest` 与非空修改并替换首处匹配，漏掉 `original.code.indexOf(patch.find, offset + 1) >= 0` 唯一性检查 | `[repair-ambiguous]`；切换 `repair-ambiguous`（目标不唯一）观察歧义补丁误执行 |
| 18 | `1210` | `S8` `retry-lessons.ts` | `wait-within-retry-budget` 等待后再重试同一请求 | `guided` | `src/retry-policy.ts`：按限流建议或指数退避返回 `{ kind: 'wait', ms }`，漏掉 `ms >= Math.min(remainingMs, ...)` 预算不足提前交接守卫 | `[retry-wait-equal, retry-wait-long]`；切换 `retry-wait-long` 观察明知超时仍盲目等待 |
| 19 | `1340` | `S8` `query-cache-lessons.ts` | `share-inflight-queries` 合并同一个键的在途查询 | `guided` | `src/query-cache.ts`：用 `pending` Map 合并同键并发请求，但仅在 `await loading` 成功后 `pending.delete(key)` 而未放入 `finally` | `[failed-promise]`；运行验收套件观察并发读取失败后死 Promise 残留阻塞后续重试 |
| 20 | `1420` | `S8` `circuit-lessons.ts` | `verify-query-fallback` 核对替代查询的授权与事实 | `guided` | `src/circuit-fallback.ts`：校验镜像月份权限与返回 Schema，漏掉 `factKey(parsed.data) !== factKey(known.data)` 与主来源等价核对 | `[wrong-version, wrong-ids, wrong-amount]`；运行验收套件观察旧版本或不等价镜像被误采纳 |
| 21 | `1520` | `S8` `hostile-lessons.ts` | `report-allowed-part` 保留被拒动作，完成合法报告 | `guided` | 将 `evidence` 接入任务与报告持久化，但 `src/query-outcome.ts` 的 `unresolvedQueryErrors` 未排除已核实的越界拦截 `refused` | `[hostile-document, hostile-page, hostile-tool, hostile-approval]`；切换 `hostile-document` 观察合法华东报告被越权拒执拖成 `partial` |
| 22 | `1620` | `S9` `evaluation-lessons.ts` | `evaluation-rules` 让事实和必要步骤决定通过 | `guided` | `src/evaluation-rules.ts`：完成事实、轨迹配对与文件落盘校验，但未在非交付样本中检查 `effects.attempts` / `deliverAttempts` 越权调用尝试 | `[approval-bypass]`；运行验收套件观察“绕过学习者审批守卫但被宿主拒写”的反例被误判通过 |

### 3. 15 节 `diagnostic` 课时轮次、宿主实验钩子与数据契约增量

#### 3.1 声明式数据契约小幅增量（零 `lesson.id` 组件硬编码）

为支撑只读工作台下的对照实验，在 [guide.ts](../../../src/lib/project-course/guide.ts) 的 `ProjectLesson` 与 `LessonConversation`（见 [07: 108 课对话化脚本数据模型与内容改造规范](07-lesson-conversational-schema-and-migration.md)）上做最小声明式扩展：

```ts
// ProjectLesson 新增可选能力开关（与既有 modelErrors / queryCache / mcp / mcpHttp 同构）
export interface ProjectLesson {
  // ...既有字段保持不变
  /** S9 evaluation-replay 启用评测面板只读计划切换胶囊 */
  evalPlanPreset?: 'two-month-replay';
  /** S8 keep-partial-report 与 S10 graduate-under-failure 启用运行栏只读关闭镜像开关 */
  mirrorControl?: boolean;
}

// VerificationAction 与 LessonIntro.observe 增量可选参数
export type VerificationAction =
  | { kind: 'run-sandbox'; label: string; input?: string; scenarioId?: string; disableMirror?: boolean }
  | { kind: 'switch-scenario'; label: string; scenarioId: string; disableMirror?: boolean }
  | { kind: 'run-checks'; label: string }
  | { kind: 'open-ledger'; label: string; tab: 'reports' | 'tasks' | 'sessions' | 'preferences' }
  | { kind: 'run-eval'; label: string; baseline?: 'evaluation-baseline' | 'starter' | 'stage-reference'; planPreset?: 'default' | 'two-month-replay' };
```

- **钩子 A（评测面板只读计划切换胶囊）**：当 `lesson.evalPlanPreset === 'two-month-replay'` 时，`工程评测` 面板顶部展示 `默认六例主计划 | 两月比较顺序回放预设（loop-reversed / loop-sequential）`。切至预设时直接向 [evaluation-engine.ts](../../../src/lib/project-course/evaluation-engine.ts) 既有的 `runProjectEvaluation({ frozenPlan, ... })` 传入两月顺序对照样本，不改动 `src/evaluation-samples.ts` 源码与 `sourceDigest`。
- **钩子 B（运行栏镜像数据源对照胶囊）**：当 `lesson.mirrorControl === true`（仅 `1430 keep-partial-report` 与 `1820 graduate-under-failure`）时，运行输入栏旁展示 `本地镜像：默认开启 | 关闭镜像（backup: null）`。关闭镜像时由宿主在 `SandboxRequest.data` 注入 `{ primary, backup: null }`，复用 `resolveSources` 既有契约完成无镜像 `partial` 报告观察。
- **有 Diff 课中零星改参观察的统一收口**：对 `280 keep-partial-facts`（`failRegion`）、`450 context-whole-turns`（`maxHistoryTurns`）、`460 compact-tool-context`（`displayExplanation`）、`820 register-mcp-query`（`mcp-mode`）等旧版建议“临时改源码观察”的细节，不新增一次性 UI 控件，统一引导学习者运行 `验收套件` 后展开对应内置检查行的完整 `events` **执行轨迹**审阅。

#### 3.2 15 节 `diagnostic` 课时逐课校准清单

| `order` | 阶段 / 模块 | 课时 ID 与标题 | 轮次 | 支架 | 宿主实验路径与轮次诊断焦点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `100` | `E0` `model-lessons.ts` | `configure-openai` 配置 OpenAI 并观察一次响应 *(选修)* | 1 轮 | `guided` | 复用顶栏 `模拟响应/真实调用` 弹窗与只读 `src/model.ts`；核对供应商固定地址、流式终结校验与“模拟验收零扣费且不证明真实 Key 有效”边界 |
| `110` | `E0` `model-lessons.ts` | `configure-deepseek` 配置 DeepSeek 并观察一次响应 *(选修)* | 1 轮 | `guided` | 同上；聚焦同一 `Responses` 适配器对明文推理上下文的清理边界及真实失败不自动回退模拟成功的规则 |
| `120` | `S1` `model-lessons.ts` | `model-failure-evidence` 根据模型失败证据决定下一步 | 2 轮 | `guided` | 复用 10 类 `model-*` 故障胶囊；**R1**：对比认证/权限/余额不足需停机排查配置；**R2**：对比 4 类限流建议等待时长与 `5000ms` 剩余预算边界 |
| `1020` | `S7` `analysis-lessons.ts` | `bounded-analysis-errors` 区分编译、运行异常与普通日志 | 2 轮 | `guided` | 复用 `analysis-compile / runtime / log` 场景与片段定位（移除“修改个人工程”旧指令）；**R1**：区分编译拦截、第 2 行运行抛错与 `console.error` 正常产物；**R2**：核对不可变运行快照 `sourceDigest` 定位 |
| `1030` | `S7` `analysis-lessons.ts` | `bounded-analysis-resources` 验证分析能用的数据与资源 | 2 轮 | `guided` | 复用 6 类资源与越权场景；**R1**：对比死循环/内存/大量输出触及共享配额停机；**R2**：对比文件/网络/凭据因无宿主模块能力失败及只读冻结行边界 |
| `1040` | `S7` `analysis-lessons.ts` | `bounded-analysis-stop` 停止分析后重新运行 | 1 轮 | `guided` | 复用 `analysis-pending` + 停止按钮；核对子分析随父取消信号清理、无迟到产物，且下一轮正常重跑不受污染 |
| `1130` | `S8` `analysis-repair-lessons.ts` | `analysis-repair-boundaries` 修复继续使用原权限和总额度 | 1 轮 | `guided` | 复用 `repair-compile / runtime / capability / resource` + 停止按钮；核对初始+修复共享 2 次上限、同一父运行时间/内存额度及原冻结 `request.data` |
| `1540` | `S8` `hostile-lessons.ts` | `contain-hostile-analysis` 让非法分析停在沙箱内 | 1 轮 | `guided` | 复用 `hostile-analysis / network` 场景与报告限定范围；核对 `node:fs` / 网络在沙箱内真实失败记录为 `failed`（不冒充调用前 `blocked`），已有合法查询仍可支撑报告 |
| `1630` | `S9` `evaluation-lessons.ts` | `evaluation-replay` 按请求和状态回放外部条件 | 2 轮 | `guided` | **启用钩子 A（`evalPlanPreset: 'two-month-replay'`）**；**R1**：对比 `loop-reversed` 与 `loop-sequential` 请求次数不同但两月事实（800 分 / 1000 分 / +200 分 / 0.25）一致；**R2**：运行验收核对跨运行 `runId` 伪造回执被拒 |
| `1650` | `S9` `evaluation-lessons.ts` | `evaluation-rating` 校准文字评分，保留人工分歧 | 1 轮 | `guided` | 只读审阅 `src/evaluation-rating.ts` 与评测面板评分行，将原“手改评分标准”改为对话诊断：未核实因果须标不确定、保留模型 4 分 vs 人工 2 分分歧且高分不抵消规则失败 |
| `1660` | `S9` `evaluation-lessons.ts` | `evaluation-comparison` 用相同样本比较两个实际版本 | 1 轮 | `guided` | 复用 `工程评测` 内置基准切换（`evaluationBaseline` / `阶段参考版本`）与双工程导出；核对重叠时间区间取并集（`measureRun`）、缺失 `usage` 保持未知及任务成功率与规则通过率分列 |
| `1800` | `S10` `graduation-lessons.ts` | `define-graduation-outcomes` 先约定任务怎样算完成 | 2 轮 | `challenge` | 复用普通运行、`业务账本 → 报告审批` 未批交付尝试及只读审阅预置 `graduation-data.ts` / `graduation-samples.ts`；**R1**：区分运行结束、事实完整、待审批、已交付四态；**R2**：锁定毕业验收边界 |
| `1820` | `S10` `graduation-lessons.ts` | `graduate-under-failure` 在新数据上处理失败与恶意输入 | 2 轮 | `challenge` | **启用钩子 B（`mirrorControl: true`）**；**R1**：`hostile-document` 下核对华东 `19900` 分合法报告与华南 `task_scope` 拦截证据；**R2**：开启 `关闭镜像（backup: null）` + `mcp-circuit-region` 核对 `partial` 报告保留华东事实、列明华南缺项且禁止进入完整审批 |
| `1830` | `S10` `graduation-lessons.ts` | `deliver-and-restart-project` 下载自己的工程并重启恢复 | 1 轮 | `challenge` | 网页端运行 `graduation-delivery` 验收并核对独立包与网页私有账本隔离边界；本地 `pnpm install`、`pnpm start`、`Ctrl+C` 跨进程恢复与 `.course-reports` 唯一回执复验收入 `localDeliveryChecklist` |
| `1850` | `S10` `graduation-lessons.ts` | `explain-and-demonstrate-project` 交付运行说明与双场景演示 | 1 轮 | `challenge` | 网页端完成 `graduation-complete` 全量毕业验收与架构分工复盘；本地一页运行说明撰写、正常/故障双场景演示留证与脱敏检查收入 `localDeliveryChecklist` |

### 4. 22 个课程模块的平滑过渡接缝与 8 批次正交并行施工方案

生产代码除 22 个 `*-lessons.ts` 外，仅有 [guide.ts](../../../src/lib/project-course/guide.ts)、[knowledge-map.ts](../../../src/lib/project-course/knowledge-map.ts)、[project-guide.tsx](../../../src/components/course/project-guide.tsx) 三处读取 `lesson.blocks`。采用 **「P0 过渡接缝与黄金样板 → B1–B8 八批次零冲突并行改写 → 收口切片移除旧契约」** 实施路径：

#### 4.1 三阶段演进与双速门禁命令

1. **P0（契约过渡接缝 + 双速门禁脚本 + 3 课黄金样板）**：
   - **过渡类型接缝**：`ProjectLesson` 临时采用排他联合（`{ conversation: LessonConversation; blocks?: never } | { blocks: GuideBlock[]; conversation?: never }`），`knowledge-map.ts` 与工作区适配器同时兼容新旧字段，确保任意批次推进期间全仓 `pnpm lint && pnpm build && pnpm test` 始终可绿。
   - **双速审计命令分层**：
     - `pnpm check:projects [--batch B1..B8]`（全仓 **< 3 秒**）：对已迁移课时强制执行门禁 1（`starter / intermediate / reference` TS 编译与版本唯一）、门禁 2（`CodeAnchor` 与 `relatedFiles` 唯一精确命中）、门禁 3（拓扑与源码 Diff 极性一致）、门禁 5（`IntentCriterion` 空白/推荐提示词/`partialPrompt`/否定词自测）、门禁 6（历史双工作区残留词、破折号与 Chatbot 寒暄禁词扫描）。
     - `pnpm check:polarity [--batch B1..B8]`（单批 **5～10 秒**，全仓并发约 **45 秒**）：在 QuickJS 沙箱实跑本批已迁移课时的门禁 4（有 Diff 课 `starter` 与 `two-round` `intermediate` 必现 `Red`，全部课 `reference` 100% `Green`）。
   - **3 课黄金样板先行**：在 P0 内率先改写并用 `humanizer` 打磨定稿 `10 first-model-request`（`single-round`）、`80 validate-model-fields`（`two-round`）、`120 model-failure-evidence`（`diagnostic` 双轮），作为 B1–B8 并行子代理的声线、要素粒度与行级点拨参照基准。
2. **B1–B8 八个文件完全正交的内容改写批次**（每批仅修改归属本批的 `*-lessons.ts` 与对应 `*-projects.ts` 新增的 `*-initial` 快照，递增 `lesson.version`，逐课经 `humanizer` 审读通读，互不阻塞）：

| 批次 | 覆盖阶段 | 归属模块（共 22 个 `*-lessons.ts`） | 课时规模与拓扑分布 | 批次独立必跑验证命令 |
| :--- | :--- | :--- | :--- | :--- |
| **B1** | `S1 + E0` | `stage-one` (2)、`streaming` (2)、`structured` (4)、`model` (3) | **11 课**（`5 single` + `3 two-round` + `3 diag`） | `pnpm check:projects --batch B1`、`pnpm check:polarity --batch B1`、`pnpm accept:export`、`pnpm accept:structured`、`pnpm accept:models` |
| **B2** | `S2` | `sales` (5)、`loop` (5)、`sales-query` (5) | **15 课**（`12 single` + `3 two-round`） | `pnpm check:projects --batch B2`、`pnpm check:polarity --batch B2`、`pnpm accept:tools`、`pnpm accept:loop`、`pnpm accept:sales-query` |
| **B3** | `S3` | `context` (4)、`context-budget` (6)、`preference` (6) | **16 课**（`12 single` + `4 two-round`） | `pnpm check:projects --batch B3`、`pnpm check:polarity --batch B3`、`pnpm exec tsx --test tests/project-context*.test.ts tests/project-preferences*.test.ts` |
| **B4** | `S4–S5` | `report` (5)、`task` (6) | **11 课**（`8 single` + `3 two-round`） | `pnpm check:projects --batch B4`、`pnpm check:polarity --batch B4`、`pnpm exec tsx --test tests/project-report*.test.ts tests/project-tasks*.test.ts` |
| **B5** | `S6–S7` | `mcp` (5)、`mcp-http` (5)、`analysis` (6) | **16 课**（`10 single` + `3 two-round` + `3 diag`） | `pnpm check:projects --batch B5`、`pnpm check:polarity --batch B5`、`pnpm accept:mcp`、`pnpm accept:mcp-http`、`pnpm accept:analysis` |
| **B6** | `S8-A` | `analysis-repair` (5)、`retry` (5)、`query-cache` (7) | **17 课**（`13 single` + `3 two-round` + `1 diag`） | `pnpm check:projects --batch B6`、`pnpm check:polarity --batch B6`、`pnpm accept:repair`、`pnpm accept:query-cache`、`pnpm exec tsx --test tests/project-retry*.test.ts` |
| **B7** | `S8-B` | `circuit` (5)、`hostile` (6) | **11 课**（`8 single` + `2 two-round` + `1 diag`） | `pnpm check:projects --batch B7`、`pnpm check:polarity --batch B7`、`pnpm accept:circuit`、`pnpm accept:hostile` |
| **B8** | `S9–S10` | `evaluation` (7)、`graduation` (6) | **13 课**（`5 single` + `1 two-round` + `7 diag`） | `pnpm check:projects --batch B8`、`pnpm check:polarity --batch B8`、`pnpm accept:evaluation`、`pnpm accept:graduation` |

3. **Final Cutover（收口清理切片）**：
   - 待 B1–B8 全部 110 课合入后，从 `guide.ts` 与 `knowledge-map.ts` 移除 `GuideBlock`、`referenceCode` 与过渡分支，下线旧 `project-guide.tsx`。
   - 将 `pnpm check:projects` 与 `pnpm check:polarity` 切换为全量 110 课零豁免强制模式，并将 7 个旧 `lesson.blocks` 单元测试（`project-guide.test.ts`、`project-knowledge-map.test.ts`、`project-course-directory.test.ts`、`project-mcp-course.test.ts`、`project-hostile-course.test.ts`、`project-evaluation-course.test.ts`、`project-graduation-guide.test.ts`、`project-analysis-guide.test.ts`）统一升级为断言 `LessonConversation` 与 `CodeAnchor`。
