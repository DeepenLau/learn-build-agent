# 11: 全量切流收口（Contract）、移除旧双工作区与 Monaco 依赖及总验收

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 在全部 110 节**课时**与三大前端壳层（外围入口、核心课时工作区、**成品体验**与独立导出包）合入后，执行 `expand–contract` 的最终收缩收口：下线旧 `GuideBlock` 过渡联合契约、旧双工作区/手写草稿写回组件及网页端 Monaco Editor 包装与 Worker 预构建产线，将双速六门禁切换为全库 110 课零豁免强制模式，迁移旧测试套件并集中完成唯一一次全仓 16 套阶段验收、旧版归档验收与多视口浏览器总回归。

**Blocked by:** [03](03-site-shell-home-curriculum-and-routing.md), [04](04-conversational-lesson-workspace.md), [05](05-business-assistant-workbench-experience-and-standalone.md), [06](06-content-batch-s2-tools-and-loop.md), [07](07-content-batch-s3-s5-context-preferences-reports-tasks.md), [08](08-content-batch-s6-s7-mcp-and-analysis.md), [09](09-content-batch-s8a-repair-retry-and-cache.md), [10](10-content-batch-s8b-s10-circuit-hostile-eval-and-graduation.md)

**Context pointers:**
- 父规格：[spec.md 第 7、8 节与测试接缝 A–D 验证矩阵](../../conversational-agent-course/spec.md)
- 收口清单依据：[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md) 第 4.1 节 Final Cutover

- [x] 移除 `ProjectLesson` 中的 `GuideBlock` 过渡联合分支与旧代码片段行号截取函数，清理已无调用方的旧导读组件、旧「**我的工程** / **本课示例**」模式切换与草稿写回 Provider（保留历史草稿数据结构解析函数供 `<LearningRecordsModal />` 纯只读备份导出复用）。
- [x] 核实全站（含 `/lessons/[lessonId]` 旧版只读归档）已零引用 Monaco Editor 后，移除网页端 Monaco 包装组件及历史遗留单文件工作区死代码，从依赖清单与锁文件中卸载 `monaco-editor` 与 `@monaco-editor/react`，并从运行时预构建脚本中移除 `public/monaco` 与语言 Worker 拷贝步骤（完整保留 `quickjs.wasm`、沙箱执行 Worker 与独立导出资产构建）。
- [x] 将 `pnpm check:projects` 与 `pnpm check:polarity` 切换为全库 110 课零豁免强制模式（校验精确等于 `73 single-round + 22 two-round + 15 diagnostic` 与 `22 challenge + 88 guided`，零过渡残留、零断链、零禁词违例、`Red → Green` 极性 100% 成立）。
- [x] 将原断言旧 `lesson.blocks` 或旧双工作区编辑器的单元测试与浏览器测试脚本全面升级为断言 `LessonConversation`、`CodeAnchor`、`v2` 三态**学习进度**、历史草稿零写入 PKZIP 备份导出及新版单轨工作台交互。
- [x] 集中跑通全套最终质量门禁：`pnpm lint`、`pnpm build`、`pnpm test`、`pnpm check:projects`、`pnpm check:polarity`、`pnpm check:lessons`、`pnpm accept:course`、全部 16 套阶段 `pnpm accept:*` 脚本，以及覆盖 `/`、`/curriculum`、`/knowledge-map`、`/project`、`/project/[lessonId]`、`/experience`、`standalone`（`127.0.0.1:4102`）与 `/archive` 的桌面明暗双主题、`390×844` 窄屏与 `prefers-reduced-motion` 真实浏览器总验收。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`c2ba38d`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
