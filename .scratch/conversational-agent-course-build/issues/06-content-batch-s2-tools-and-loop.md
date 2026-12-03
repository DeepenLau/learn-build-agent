# 06: 课程对话化批次 S2 — 销售工具查询与有限 Agent 循环（15 课）

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 将 `S2`（用工具回答销售问题）下属 `sales`（5 课）、`loop`（5 课）、`sales-query`（5 课）共 15 节**课时**完整迁移至 `LessonConversation` 契约，补齐该阶段 3 节两轮边界课的**初版快照**（`<ref>-initial`）与 3 节 `challenge` 支架课配置，并通过双速六门禁与 `S2` 阶段验收。

**Blocked by:** [01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）](01-conversation-schema-gates-and-s1-e0.md)

**Context pointers:**
- 父规格：[spec.md 第 6 节与测试接缝 A](../../conversational-agent-course/spec.md)
- 逐课规格与初版快照剥离表：[07: 108 课对话化脚本数据模型与内容改造规范](../../conversational-agent-course/issues/07-lesson-conversational-schema-and-migration.md)、[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md)（批次 `B2`，第 2 节序号 4～6）

- [x] 保持既有 `starter`、`reference` 源码摘要与 `checksVersion` 冻结，新增并通过实测 3 份 `<ref>-initial` **初版快照**：`validate-sales-call`（剥离执行前工具白名单与参数 Schema 校验）、`compare-sales-months`（剥离零基期 `before.amountCents === 0` 守卫）、`debug-sales-query`（首轮仅修复 `month: '2026-13'` 第一处注入故障，保留渠道筛选 `||` 第二处故障）。
- [x] 完成 `S2` 全部 15 课（`12 single-round + 3 two-round`）的 `LessonConversation` 编写并递增 `lesson.version`；为 `grounded-sales-challenge`、`loop-budget-challenge`、`sales-region-tool-challenge`、`debug-sales-query` 正确设置 `promptScaffold: 'challenge'`（注：共 4 节挑战/综合排错课，其余 11 课设 `'guided'`），对 `keep-partial-facts` 等原建议手改源码参数观察的细节统一引导至运行 `验收套件` 展开对应检查行**执行轨迹**审阅。
- [x] 全部 15 课导学观察、参考**开发提示词**与**模拟编码助手**点拨文案严格遵守「先运行和观察，再拆解和实现」与三角色声线规范，经 `humanizer` 审读通读，确认金额分值、记录标识、接口名与唯一 `CodeAnchor` 完全一致。
- [x] 跑通 `pnpm check:projects --batch B2`、`pnpm check:polarity --batch B2`、`pnpm accept:tools`、`pnpm accept:loop`、`pnpm accept:sales-query`、`pnpm lint` 与 `pnpm build`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`7f0a463`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
