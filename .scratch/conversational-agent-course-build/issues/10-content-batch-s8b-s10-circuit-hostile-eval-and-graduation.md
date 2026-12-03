# 10: 课程对话化批次 S8-B + S9–S10 — 熔断抗注入、双版本工程评测与毕业交付（24 课）

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 将课程收尾连续区间 `S8` 后半段（`circuit` 5 课、`hostile` 6 课）、`S9`（`evaluation` 7 课）与 `S10`（`graduation` 6 课）共 24 节**课时**一次性迁移至 `LessonConversation` 契约，补齐最后 3 份**初版快照**（`<ref>-initial`）、8 节零源码变更场景诊断课（挂载全仓两处 `mirrorControl: true`、`evalPlanPreset: 'two-month-replay'` 及本地终端交付清单 `localDeliveryChecklist`）与 8 节 `challenge` 支架课，一次跑通尾部累积阶段验收。

**Blocked by:** [01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）](01-conversation-schema-gates-and-s1-e0.md)

**Context pointers:**
- 父规格：[spec.md 第 6 节与测试接缝 A、C](../../conversational-agent-course/spec.md)
- 逐课规格与钩子明细：[07: 108 课对话化脚本数据模型与内容改造规范](../../conversational-agent-course/issues/07-lesson-conversational-schema-and-migration.md)、[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md)（批次 `B7`、`B8`，第 2 节序号 20～22，第 3.1～3.2 节）

- [x] 保持既有 `starter`、`reference` 源码摘要与 `checksVersion` 冻结，新增并通过实测 3 份 `<ref>-initial` **初版快照**：`verify-query-fallback`（剥离备用镜像返回与主来源 `factKey` 等价核对）、`report-allowed-part`（`unresolvedQueryErrors` 未排除已核实越界拦截 `refused`，导致合法部分报告被误标 `partial`）、`evaluation-rules`（非交付样本漏检越权交付尝试 `effects.attempts / deliverAttempts`）。
- [x] 完成全部 8 节 `diagnostic` 课改写并挂载声明式实验钩子：`contain-hostile-analysis`（单轮，沙箱内 `failed` vs 调用前 `blocked`）、`evaluation-replay`（双轮，设置 `evalPlanPreset: 'two-month-replay'` 对照顺序回放与跨 `runId` 防伪）、`evaluation-rating`（单轮，未核实因果标不确定并保留模型/人工评分分歧，移除旧手改评分标准要求）、`evaluation-comparison`（单轮，复用内置基准对比重叠区间并集与双指标分列）、`define-graduation-outcomes`（双轮，区分四态与未批交付拦截）、`graduate-under-failure`（双轮，设置 `mirrorControl: true` 对照 `hostile-document` 与关闭镜像 `backup: null` 下的 `partial` 报告）、`deliver-and-restart-project`（单轮，附 `localDeliveryChecklist` 收纳本地独立包重启恢复复验）、`explain-and-demonstrate-project`（单轮，附 `localDeliveryChecklist` 收纳运行说明、双场景留证与脱敏检查）；同步在 `keep-partial-report`（`single-round`）开启 `mirrorControl: true`。
- [x] 完成其余 13 节 `single-round` 课改写并统一递增本批 24 课 `lesson.version`；为 `circuit-budget-challenge`、`hostile-content-challenge` 及 `S10` 全部 6 节毕业课共 8 节课设置 `promptScaffold: 'challenge'`（其余 16 课设 `'guided'`），经 `humanizer` 审读通读全文，彻底清退评测课中依赖手动个人代码检查点的旧指引。
- [x] 跑通 `pnpm check:projects --batch B7,B8`、`pnpm check:polarity --batch B7,B8`、`pnpm accept:circuit`、`pnpm accept:hostile`、`pnpm accept:evaluation`、`pnpm accept:graduation`、`pnpm lint` 与 `pnpm build`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`4dc825c`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
