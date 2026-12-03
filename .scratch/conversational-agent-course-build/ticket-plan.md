# 对话式构建 Agent 重设计：施工票据图（Task Graph）

**Parent Spec:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../conversational-agent-course/spec.md)
**Planning Map:** [对话式构建 Agent：UI、交互与课程体验重设计](../conversational-agent-course/map.md)

## 执行与降噪约定

1. **Expand–Contract 保绿迁移**：`01` 先并存引入 `LessonConversation` 排他联合过渡契约并完成 `S1+E0` 全批基准课；`03`–`10` 期间全仓 `pnpm lint`、`pnpm build` 与 `pnpm test` 始终保持可绿；待全部页面与 110 课合入后，由 `11` 一次性移除旧 `GuideBlock`、旧双工作区与 `monaco-editor` 依赖。
2. **按票收敛测试范围（避免重复跑全量重型验收）**：`01`–`10` 各票只运行与自身改动对应的 `--batch` 门禁、本阶段 `accept:*` 或对应路由浏览器验收；全仓 16 套 `accept:*` 与 110 课全量 `check:polarity` 集中在收口票 `11` 执行最后一次总回归。
3. **无冲突并行边界**：`06`–`10` 五张课程内容票归属的 `*-lessons.ts` 与 `*-projects.ts` 文件集合 100% 正交；`03`（外围入口与目录）、`04`（`/project/[lessonId]` 工作区）、`05`（`/experience` 与 `standalone` 工作台）路由边界互不重叠，共用 `02` 交付的 `<AppTopRail>`、Light DOM Diff、`v2` 存储与 `<LearningRecordsModal />`。
4. **学习者文案铁律**：涉及任何面向**学习者**的文字新增或修改时，必须按 `AGENTS.md` 执行 `humanizer` 审读通读，并通过 `pnpm check:projects` 禁词扫描。

## 并发波次（Frontier Waves）

- **Wave 1（起点）**：`01`
- **Wave 2（`01` 完成后 6 票同时解锁）**：`02` + `06`、`07`、`08`、`09`、`10`
- **Wave 3（`02` 完成后 3 票同时解锁，可与 `06`–`10` 并行）**：`03`、`04`、`05`
- **Wave 4（收口总验）**：`11`（等待 `03`–`10` 全部完成）

## 施工票据列表（11 票 · 覆盖全部 110 课与 22 份初版快照）

1. **[01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）](issues/01-conversation-schema-gates-and-s1-e0.md)** — `Blocked by: None`
2. **[02: Blueprint Studio 视觉底座、零 Worker 代码/Diff 原语、v2 学习存储与 PKZIP 历史备份](issues/02-blueprint-primitives-diff-and-v2-storage.md)** — `Blocked by: 01`
3. **[03: 全站单轨外围壳层、首页三拍实操台、课程目录、知识点映射与 /project 分流](issues/03-site-shell-home-curriculum-and-routing.md)** — `Blocked by: 02`
4. **[04: 核心对话式课时工作区（/project/[lessonId]）重构](issues/04-conversational-lesson-workspace.md)** — `Blocked by: 02`
5. **[05: 成品体验（/experience）与独立导出包（standalone）共享业务助理工作台](issues/05-business-assistant-workbench-experience-and-standalone.md)** — `Blocked by: 02`
6. **[06: 课程对话化批次 S2 — 销售工具查询与有限 Agent 循环（15 课）](issues/06-content-batch-s2-tools-and-loop.md)** — `Blocked by: 01`
7. **[07: 课程对话化批次 S3–S5 — 会话预算、长期偏好、报告审批与持久任务（27 课）](issues/07-content-batch-s3-s5-context-preferences-reports-tasks.md)** — `Blocked by: 01`
8. **[08: 课程对话化批次 S6–S7 — MCP 外部工具接入与受限代码分析（16 课）](issues/08-content-batch-s6-s7-mcp-and-analysis.md)** — `Blocked by: 01`
9. **[09: 课程对话化批次 S8-A — 分析补丁修复、预算重试与查询缓存单飞（17 课）](issues/09-content-batch-s8a-repair-retry-and-cache.md)** — `Blocked by: 01`
10. **[10: 课程对话化批次 S8-B + S9–S10 — 熔断抗注入、双版本工程评测与毕业交付（24 课）](issues/10-content-batch-s8b-s10-circuit-hostile-eval-and-graduation.md)** — `Blocked by: 01`
11. **[11: 全量切流收口（Contract）、移除旧双工作区与 Monaco 依赖及总验收](issues/11-final-contract-cutover-and-e2e-verification.md)** — `Blocked by: 03, 04, 05, 06, 07, 08, 09, 10`
