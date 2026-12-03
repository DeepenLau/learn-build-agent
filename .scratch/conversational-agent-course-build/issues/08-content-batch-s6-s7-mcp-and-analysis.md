# 08: 课程对话化批次 S6–S7 — MCP 外部工具接入与受限代码分析（16 课）

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 将 `S6`（接入外部工具服务：`mcp` 5 课、`mcp-http` 5 课）与 `S7`（增加受限分析工具：`analysis` 6 课）共 16 节**课时**迁移至 `LessonConversation` 契约，补齐 3 份**初版快照**（`<ref>-initial`）、3 节受限分析场景诊断对话课与 3 节 `challenge` 支架课配置，并通过双速门禁与阶段验收脚本。

**Blocked by:** [01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）](01-conversation-schema-gates-and-s1-e0.md)

**Context pointers:**
- 父规格：[spec.md 第 6 节与测试接缝 A](../../conversational-agent-course/spec.md)
- 逐课规格与诊断清单：[07: 108 课对话化脚本数据模型与内容改造规范](../../conversational-agent-course/issues/07-lesson-conversational-schema-and-migration.md)、[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md)（批次 `B5`，第 2 节序号 14～16，第 3.2 节 `1020 / 1030 / 1040`）

- [x] 保持既有 `starter`、`reference` 源码摘要与 `checksVersion` 冻结，新增并通过实测 3 份 `<ref>-initial` **初版快照**：`end-mcp-connection`（捕获断线异常时未置 `available = false` 导致关闭操作覆盖原断线错误）、`bound-mcp-data`（漏调 `verifyMcpFact` 核对外部返回范围与数据集）、`bounded-analysis-contract`（上下文裁剪未豁免 `analysisCallIds` 导致第二轮丢失产物元数据）。
- [x] 完成 3 节 `diagnostic` 零源码变更课改写：双轮诊断 `bounded-analysis-errors`（切换编译/运行异常/普通日志场景并核对不可变运行快照 `sourceDigest` 定位，清退“修改个人工程”旧指令）、双轮诊断 `bounded-analysis-resources`（对比共享配额停机与无文件/网络/凭据模块能力失败）、单轮诊断 `bounded-analysis-stop`（主动取消信号清理与重跑无污染）。
- [x] 完成其余 10 节 `single-round` 课改写并统一递增本批 16 课 `lesson.version`；为 `mcp-query-challenge`、`mcp-http-boundary-challenge`、`bounded-analysis-challenge` 设置 `promptScaffold: 'challenge'`（其余 13 课设 `'guided'`），经 `humanizer` 审读通读全文。
- [x] 跑通 `pnpm check:projects --batch B5`、`pnpm check:polarity --batch B5`、`pnpm accept:mcp`、`pnpm accept:mcp-http`、`pnpm accept:analysis`、`pnpm lint` 与 `pnpm build`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`9b944cd`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
