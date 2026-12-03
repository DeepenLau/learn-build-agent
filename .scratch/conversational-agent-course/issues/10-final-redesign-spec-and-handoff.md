# 10: 最终重设计规格（spec.md）收束与实施切片交接

Type: task
Status: resolved
Blocked by: 08, 09
Parent: [对话式构建 Agent：UI、交互与课程体验重设计](../map.md)

## Question

在 [01: 对话式编码工作台与多文件代码 Diff 展示方案调研](01-conversational-code-workbench-research.md) 至 [09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](09-lesson-batch-classification-and-rollout-plan.md) 全部决策与定稿原型锁齐后，如何将各票据结论无遗漏收束为可直接拆票施工的《对话式构建 Agent 重设计规格》（`.scratch/conversational-agent-course/spec.md`）？需要完成并核验：

1. **统一规格文档编排**：完整汇总领域术语与双层 Agent 边界（[ADR 0009](../../../docs/adr/0009-conversational-mock-coding-practice.md)）、Blueprint Studio `oklch` 语义变量表、`<AppTopRail>` 三壳层路由架构、核心课时工作区（`/project/[lessonId]`）、成品体验与独立导出包工作台（`/experience` 与 `standalone`）、全站入口与目录映射（`/`、`/curriculum`、`/knowledge-map`、`/project` 分流、`/archive` 桥接），以及 `LessonConversation` 数据契约与 110 课改写门禁，确保跨章节引用全部指向对应票据与原型分支资产、无前后口径不一致。
2. **既有浏览器存储保护与 ADR 状态更新清单**：明确新版对话阶段与三态进度存储键命名空间、旧版 IndexedDB 跨课手写草稿/检查点与旧版进度迁移备份的只读检测与 `.zip` / `.json` 导出契约，以及实施阶段对 [ADR 0002](../../../docs/adr/0002-browser-course-practice.md) 与 [ADR 0005](../../../docs/adr/0005-project-drafts-and-code-guides.md) 的状态标注方式。
3. **可独立验收的施工切片（Implementation Slices）与验证矩阵**：将生产实施拆分为职责正交、依赖清晰、每片均可独立跑通 `pnpm lint`、`pnpm build`、`pnpm check:projects` 与对应浏览器验收脚本的施工切片序列，完成地图到施工阶段的交接。

## Answer

已完成全部前置票据（01–09）、领域模型、仓库存储与构建产线的核对收束，正式发布标注 `Status: ready-for-agent` 的重设计规格 [spec.md](../spec.md)：

1. **统一规格与跨票据对齐**：[spec.md](../spec.md) 按正式规格结构完整收敛双层 Agent 边界（[ADR 0009](../../../docs/adr/0009-conversational-mock-coding-practice.md)）、Blueprint Studio 明暗 `oklch` 语义变量表、无顶栏根布局与 `48px` `<AppTopRail>` 三壳层路由架构、核心课时工作区（`/project/[lessonId]` Light DOM `diff@9` + `shiki@4` 审阅台与渐进一级页签控制台）、`/experience` 与 `standalone` 共享 `<BusinessAssistantWorkbench />` 及四处宿主差异、全站入口与 208 项原课号检索台账，以及 110 课 `LessonConversation` 三拓扑契约与精确清单索引。
2. **浏览器存储命名空间与 ADR 更新口径锁定**：
   - **独立新命名空间与非破坏性导入**：新增 `agent-lab:lesson-conversations:v1`（按课持久化对话阶段与挂载快照，保障 `S5` 跨刷新恢复 `sourceDigest` 一致）与 `agent-lab:project-progress:v2`（首次为空时从 `v1` 只读导入有效 `checks` 与 `readings`，绝不覆盖或删除 `v1` 原文）。
   - **旧版手写记录零写入只读保护**：对 `agent-lab:project-draft:v1:business-assistant`、`agent-lab:project-progress:v1` 及其 `['migration-original', key]` 执行纯只读探测，在 `<LearningRecordsModal />` 提供客户端零依赖标准 PKZIP（`legacy-personal-project-r<revision>.zip`）与检查点/损坏原文 `.json` 只读导出；64 节旧课 `agent-lab:draft:v1:<lessonId>` 按 [ADR 0008](../../../docs/adr/0008-archive-legacy-course.md) 原封保留。
   - **ADR 与词汇表校准**：锁定首片施工对 [ADR 0002](../../../docs/adr/0002-browser-course-practice.md)（网页手改代码由对话式只读审阅 + 本地独立包替代）、[ADR 0005](../../../docs/adr/0005-project-drafts-and-code-guides.md)（跨课手写草稿与双工作区主线替代，保留源码锚定、行为验收防回归与同源参考工程原则）及 [GLOSSARY.md](../../../GLOSSARY.md) 的状态标注清单；并确认将旧版归档 `<CodeSnippet />` 切至共享 `shiki` 单例后，可在收口切片完整清退 `monaco-editor` 及其 Worker 拷贝产线。
3. **正交施工切片（`S01`–`S08`）与四接缝验证矩阵**：定义四处最高层测试接缝（双速六门禁 `check:projects` / `check:polarity`、`RecordStorage` 对话与备份 Store 边界、公共沙箱/评测/导出执行边界、多视口真实浏览器交互边界），并将生产实施拆分为 `S01`（主题与轻量 Diff/高亮基础）→ `S02`（P0 过渡契约、六门禁与 3 课黄金样板）→ `S03`（`v2` 存储与 PKZIP 历史备份）→ `S04`（全局单轨壳层与外围页）/ `S05`（核心课时工作区）/ `S06`（成品体验与独立包工作台）/ `S07-B1..B8`（22 模块零冲突八批次并行改写）→ `S08`（全量切流收口与旧依赖清理），地图全部决策票据至此结案交接。
