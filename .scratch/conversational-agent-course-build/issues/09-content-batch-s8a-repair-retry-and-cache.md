# 09: 课程对话化批次 S8-A — 分析补丁修复、预算重试与查询缓存单飞（17 课）

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 将 `S8` 前半段 `analysis-repair`（5 课）、`retry`（5 课）、`query-cache`（7 课）共 17 节**课时**迁移至 `LessonConversation` 契约，补齐 3 份**初版快照**（`<ref>-initial`）、1 节修复边界诊断课与 3 节 `challenge` 支架课配置，并通过双速门禁与对应阶段验收。

**Blocked by:** [01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）](01-conversation-schema-gates-and-s1-e0.md)

**Context pointers:**
- 父规格：[spec.md 第 6 节与测试接缝 A](../../conversational-agent-course/spec.md)
- 逐课规格与诊断清单：[07: 108 课对话化脚本数据模型与内容改造规范](../../conversational-agent-course/issues/07-lesson-conversational-schema-and-migration.md)、[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md)（批次 `B6`，第 2 节序号 17～19，第 3.2 节 `1130`）

- [x] 保持既有 `starter`、`reference` 源码摘要与 `checksVersion` 冻结，新增并通过实测 3 份 `<ref>-initial` **初版快照**：`analysis-repair-patch`（剥离目标代码片段第二次出现唯一性检查，在 `repair-ambiguous` 下暴露歧义补丁误应用）、`wait-within-retry-budget`（剥离退避等待时长与剩余总预算比较提前交接守卫）、`share-inflight-queries`（在途查询 `pending.delete` 未放入 `finally` 导致并发失败后残留死 Promise）。
- [x] 完成单轮 `diagnostic` 课 `analysis-repair-boundaries`（结合四类修复故障场景与停止操作，核对初始+修复共享 2 次上限、父运行时间/内存总额度与原冻结请求数据）及 13 节 `single-round` 课改写，统一递增本批 17 课 `lesson.version`。
- [x] 为 `analysis-repair-challenge`、`retry-handoff-challenge`、`query-cache-challenge` 设置 `promptScaffold: 'challenge'`（其余 14 课设 `'guided'`），全部面向**学习者**的文案经 `humanizer` 审读通读。
- [x] 跑通 `pnpm check:projects --batch B6`、`pnpm check:polarity --batch B6`、`pnpm accept:repair`、`pnpm accept:query-cache`、重试专项单元测试、`pnpm lint` 与 `pnpm build`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`5b465fb`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
