# 01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 在不破坏尚未迁移的 99 节现有课时的前提下，完成领域文档状态校准，并存引入 `LessonConversation` 三拓扑对话契约、唯一代码片段锚点寻址、本地确定性意图要素匹配引擎与双速六门禁审计命令，同时一次性完成 `S1`（9 课）与 `E0`（2 课）全部 11 节基准课时的对话化改写与 3 份**初版快照**，打通单轮、两轮（含引导与挑战支架）、双轮诊断及选修真实模型配置全部题型的端到端数据与沙箱极性闭环。

**Blocked by:** None (can start immediately)

**Context pointers:**
- 父规格：[spec.md 第 1、6 节与测试接缝 A](../../conversational-agent-course/spec.md)
- 领域与架构决策：[GLOSSARY.md](../../../GLOSSARY.md)、[ADR 0002](../../../docs/adr/0002-browser-course-practice.md)、[ADR 0005](../../../docs/adr/0005-project-drafts-and-code-guides.md)、[ADR 0009](../../../docs/adr/0009-conversational-mock-coding-practice.md)
- 契约与批次明细：[07: 108 课对话化脚本数据模型与内容改造规范](../../conversational-agent-course/issues/07-lesson-conversational-schema-and-migration.md)、[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md)（批次 `B1` 及第 2、3 节对应行）

- [x] 更新 [ADR 0002](../../../docs/adr/0002-browser-course-practice.md)、[ADR 0005](../../../docs/adr/0005-project-drafts-and-code-guides.md) 的主线替代状态标注并微调 [GLOSSARY.md](../../../GLOSSARY.md) 中**在线实践**及历史手写草稿相关词条边界。
- [x] 以排他联合过渡形态并存扩展课时类型：已迁移课时携带 `conversation: LessonConversation`（覆盖 `single-round`、`two-round`、`diagnostic` 三拓扑），未迁移课时继续携带旧导读块；同步补入可选声明式实验钩子 `evalPlanPreset?: 'two-month-replay'` 与 `mirrorControl?: boolean`。
- [x] 实现 `CodeAnchor` 唯一代码片段解析能力（禁止手写绝对行号，在目标快照内强制精确唯一匹配并反解起止行号与列号），并使 208 项原课号知识点映射同时兼容从已迁移课时的 `CodeAnchor` 与未迁移课时的旧引用派生定位。
- [x] 实现纯本地确定性意图要素匹配引擎：支持大小写与标点归一化、顺序共现模式、紧邻否定前缀守卫（`allowNegated` 除外）、两轮课首轮全要素直达终态判定，以及连续 2 次缺项后的推荐**开发提示词**保底信号。
- [x] 交付双速自动化审计命令：`pnpm check:projects [--batch B1..B8]`（全仓 `< 3s`，对已迁移课时强制执行门禁 1 全快照严格类型检查与版本唯一、门禁 2 锚点与关联文件唯一命中、门禁 3 拓扑与 `sourceDigest` 极性一致、门禁 5 空白/推荐/半程/否定词匹配自测、门禁 6 旧双工作区残留词与破折号/寒暄套话扫描）与 `pnpm check:polarity [--batch B1..B8]`（在 QuickJS 沙箱实跑门禁 4：有源码变更课的**练习起点**与两轮课的**初版快照**必现至少 1 项 `Red`，全部课时的**参考实现** 100% `Green`）。
- [x] 保持既有 `starter`、`reference` 源码摘要与 `checksVersion` 冻结，一次性完成 `S1 + E0` 全部 11 课改写并递增 `lesson.version`：涵盖 5 节 `single-round`（`first-model-request`、`separate-instructions`、`stream-text`、`request-budget`、`parse-json-output`）、3 节 `two-round`（新增 `stream-interruption`、`validate-model-fields`、`structured-answer-challenge` 的 `<ref>-initial` **初版快照**，其中 `structured-answer-challenge` 设 `promptScaffold: 'challenge'`）与 3 节 `diagnostic`（双轮 `model-failure-evidence` 及选修 `configure-openai`、`configure-deepseek`）。
- [x] 全部 11 课面向**学习者**的文案经 `humanizer` 审读通读，跑通 `pnpm check:projects --batch B1`、`pnpm check:polarity --batch B1`、`pnpm accept:export`、`pnpm accept:structured`、`pnpm accept:models`、`pnpm lint`、`pnpm build` 与 `pnpm test`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`4ebd60c`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
