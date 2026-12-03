# 02: Blueprint Studio 视觉底座、零 Worker 代码/Diff 原语、v2 学习存储与 PKZIP 历史备份

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 落地全站共享的 Blueprint Studio 明暗 `oklch` 语义变量、`48px` `<AppTopRail>` 单轨顶栏原语、零 Worker Light DOM 只读多文件源码与 Diff 渲染器（并将旧版只读归档代码片段高亮平滑切至同一高亮引擎），同时在 `RecordStorage` 上打通按课对话状态机、三态**学习进度** `v2`（含从 `v1` 非破坏性只读初始导入）及历史手写**工程草稿**客户端零依赖 PKZIP（`.zip`）/ `.json` 纯只读备份导出弹窗。

**Blocked by:** [01: 对话契约过渡扩展（Expand）、双速六门禁与 S1+E0 全批基准课（11 课）](01-conversation-schema-gates-and-s1-e0.md)

**Context pointers:**
- 父规格：[spec.md 第 2、4、7 节与测试接缝 B](../../conversational-agent-course/spec.md)
- 视觉与调研资产：[01: 对话式编码工作台与多文件代码 Diff 展示方案调研](../../conversational-agent-course/issues/01-conversational-code-workbench-research.md)（分支 `research/conversational-code-workbench`）、[03: 代码演进审阅、沙箱运行与跨课学习状态规则](../../conversational-agent-course/issues/03-code-review-sandbox-and-progression.md)、[04: 视觉北极星与三套首屏风格方向探索](../../conversational-agent-course/issues/04-visual-direction-and-hero-exploration.md)（分支 `prototype/04-blueprint-studio` 与 [design-brief.md](../../conversational-agent-course/design-brief.md)）
- 归档保护依据：[ADR 0008](../../../docs/adr/0008-archive-legacy-course.md)

- [x] 安装 `diff@9.0.0` 与 `shiki@4.6.0` 并同步更新锁文件；在全局样式表落地 Blueprint Studio 明暗双主题 `oklch` 语义变量（冷雾白画布、冷石代码底 `#F3F5F8` / 暗青板岩 `#0E141A`、深海青玉主色、靛青**模拟编码助手**通道、翡翠**业务助理 Agent** 通道、暖琥珀警示色），复核 `@tailwindcss/turbopack`、`shadcn/tailwind.css` 与 `Geist Sans / Mono` 字体映射正常，正文与辅字对比度满足 `>= 5.5:1`。
- [x] 交付共享 `48px` `<AppTopRail>` 单轨顶栏基础原语（固定 `1px` 发丝底边、左起 `16px` `{}` `Agent Lab` 品牌坐标、插槽化中部/右侧动作区与跟随系统/手动切换的深浅色开关）。
- [x] 交付基于 `shiki@4`（JavaScript 正则引擎单例，零 WASM、零 Web Worker）+ `diff@9` 的 Light DOM 只读源码与 Unified/Split Diff 渲染原语：先对前后 `ProjectSource` 全文分别分词以避免跨 Hunk 语法状态断裂，支持行号槽固定与代码列按词/缩进软折行、`45ms/行` 增量揭示动效（附悬浮 `跳过揭示`、用户主动上滚即停自动跟随、`prefers-reduced-motion` 零动画直出）及 `3px` 深海青玉左探针行定位高亮；同步将 `/lessons/[lessonId]` 旧版只读归档代码片段高亮切换至该共享 `shiki` 单例。
- [x] 在 `RecordStorage` 上实现 `agent-lab:lesson-conversations:v1` 按课对话状态存储：按 `lessonId` 持久化对话阶段（`unstarted / round-1 / completed`）、当前挂载快照（`starter / intermediate / reference`）、连续缺项次数与历史消息；当 `lessonVersion` 升级时平滑重置本课为 `unstarted`；刷新页面原样恢复挂载快照以保障 `S5` 恢复**任务检查点**时 `sourceDigest` 一致；执行 `重走本课对话` 仅复位当前课对话阶段。
- [x] 在 `RecordStorage` 上实现 `agent-lab:project-progress:v2` 三态**学习进度**存储（派生 `未开始 / 已完成对话 / 已通过验收`，其中 `diagnostic` 课须完成全部对话轮次且验收全绿才计为 `已通过验收`，`E0` 选修课不计入 `108` 课主线分母）并在根布局提供全局只读摘要上下文；首次初始化 `v2` 为空时，以只读方式从旧键 `agent-lab:project-progress:v1` 导入仍匹配当前 `lessonId` 与 `checksVersion` 的已通过 `checks` 及 `readings`，绝不修改或删除 `v1` 原记录。
- [x] 实现对 `agent-lab:project-draft:v1:business-assistant`、`agent-lab:project-progress:v1` 及其 `['migration-original', key]` 的零写入纯只读探测器、浏览器端零依赖标准 PKZIP 构建器与共享 `<LearningRecordsModal />`（「学习记录与备份」弹窗）：仅当检测到历史手写记录时点亮暖琥珀提醒角标，支持导出真实可解压的 `legacy-personal-project-r<revision>.zip`、完整检查点 `.json`、损坏/未迁移原文 `.json` 及新版 `v2` 进度 `.json`。
- [x] 围绕公开 Store 接缝、PKZIP 字节流真实解压与 Light DOM Diff 分词定位补齐单元测试，跑通 `pnpm lint`、`pnpm build`、`pnpm check:projects --batch B1` 与 `pnpm test`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`a1df60b`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
