# 07: 课程对话化批次 S3–S5 — 会话预算、长期偏好、报告审批与持久任务（27 课）

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 将浏览器主线业务账本连续阶段 `S3`（`context` 4 课、`context-budget` 6 课、`preference` 6 课）、`S4`（`report` 5 课）与 `S5`（`task` 6 课）共 27 节**课时**一次性迁移至 `LessonConversation` 契约，补齐该区间全部 7 份**初版快照**（`<ref>-initial`）与 3 节 `challenge` 支架课配置，并通过双速门禁与跨章账本专项测试。

**Blocked by:** [01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）](01-conversation-schema-gates-and-s1-e0.md)

**Context pointers:**
- 父规格：[spec.md 第 6 节与测试接缝 A](../../conversational-agent-course/spec.md)
- 逐课规格与初版快照剥离表：[07: 108 课对话化脚本数据模型与内容改造规范](../../conversational-agent-course/issues/07-lesson-conversational-schema-and-migration.md)、[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md)（批次 `B3`、`B4`，第 2 节序号 7～13）
- 持久任务边界：[ADR 0007](../../../docs/adr/0007-durable-task-checkpoints.md)

- [x] 保持既有 `starter`、`reference` 源码摘要与 `checksVersion` 冻结，新增并通过实测 7 份 `<ref>-initial` **初版快照**：`context-whole-turns`（剥离逐轮窗口上限 + 安全余量退出判断）、`verify-context-summary`（剥离 `historical` 确定性与 `needsRequery` 守卫）、`choose-persistent-preferences`（`reusable` 仍放宽为 `z.boolean()`）、`budget-retrieved-memory`（剥离 `max_output_tokens` 输出预留守卫）、`request-report-approval`（剥离同 `requestId` 重放幂等返回）、`review-report-version`（剥离 `grant.decision` 与 `binding` 绑定核对）、`validate-task-resume`（剥离真实模式检查点缺配置阻断校验）。
- [x] 完成 `S3–S5` 全部 27 课（`20 single-round + 7 two-round`）的 `LessonConversation` 编写并递增 `lesson.version`；为 `repair-context-summary`、`persistent-preference-challenge`、`recover-task-without-replay` 设置 `promptScaffold: 'challenge'`（其余 24 课设 `'guided'`），将原 `compact-tool-context` 等手改源码参数观察细节统一收口至运行 `验收套件` 查看内置检查**执行轨迹**，并彻底清退旧「工程检查点 / 个人工程」表述（明确区分业务执行的**任务检查点**）。
- [x] 全部 27 课面向**学习者**的文案经 `humanizer` 审读通读，核对唯一 `CodeAnchor`、偏好键、报告绑定字段与任务状态流转术语准确无误。
- [x] 跑通 `pnpm check:projects --batch B3,B4`、`pnpm check:polarity --batch B3,B4`、上下文/偏好/报告/持久任务专项单元测试、`pnpm lint` 与 `pnpm build`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`d5837af`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
