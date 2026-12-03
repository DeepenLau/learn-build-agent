# 04: 核心对话式课时工作区（/project/[lessonId]）重构

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 将核心课时工作区 `/project/[lessonId]` 重构为 `48px` 单轨工作区顶栏配 `40% : 60%` 可拖拽非对称双舱（窄屏 `< 900px` 为三段只读分段阅读器），完整打通「观察**练习起点** → 自由输入**开发提示词**（含本地要素核对与双防卡关保底） → **模拟编码助手**生成并逐行揭示多文件只读 Diff → 在浏览器 QuickJS 沙箱真实运行**业务助理 Agent**、对照**执行轨迹**与源码青玉探针并跑通 `Red → Green` 自动化验收套件 → 单焦点进入下一课」的核心学习体验。

**Blocked by:** [02: Blueprint Studio 视觉底座、零 Worker 代码/Diff 原语、v2 学习存储与 PKZIP 历史备份](02-blueprint-primitives-diff-and-v2-storage.md)

**Context pointers:**
- 父规格：[spec.md 第 4 节与测试接缝 C、D](../../conversational-agent-course/spec.md)
- 交互模型与定稿原型：[02: 开发提示词交互机制与模拟编码助手对话模型](../../conversational-agent-course/issues/02-mock-coding-conversation-mechanics.md)、[03: 代码演进审阅、沙箱运行与跨课学习状态规则](../../conversational-agent-course/issues/03-code-review-sandbox-and-progression.md)、[05: 核心对话式课时工作区交互原型](../../conversational-agent-course/issues/05-conversational-workspace-prototype.md)（分支 `prototype/05-conversational-workspace` 及 [workspace-brief.md](../../conversational-agent-course/prototypes/05-conversational-workspace/workspace-brief.md)）
- 宿主钩子契约：[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](../../conversational-agent-course/issues/09-lesson-batch-classification-and-rollout-plan.md) 第 3.1 节

- [x] 交付 `48px` 工作区单轨顶栏：左侧集成 `课程目录` 抽屉（含 `S1–S10 + E0` 三态进度导航与底栏 `<LearningRecordsModal />` 入口）、`{} Agent Lab`、带前后课快捷箭头的阶段课号面包屑胶囊与三态进度胶囊；右侧集成 `成品体验` 入口、`模拟响应 / 真实调用` 环境参数弹窗（管理当前页面内存级临时 API Key）、`下载工程`（导出当前挂载 `ProjectSource` 对应的可独立运行归档）与深浅色切换。
- [x] 交付桌面端（`>= 900px`）左舱「导学与编码对话流」（默认宽 `40%`，拖拽范围 `30%–52%`，双击复位，支持一键收起左舱）：渲染 `LessonIntro`（目标摘要、脚手架边界锚点、可折叠原理辨析、软引导不硬锁的首步观察卡）、已发送提示词与**模拟编码助手**四段式紧凑回复（一句话确认 + 带 `+X -Y` 的可点击变更文件卡 + 带源码锚点与模拟边界说明的行级点拨 + `VerificationAction` 一键验证动作 + 可选 `localDeliveryChecklist`），以及底部单框提示词输入坞（`guided` 常显要素胶囊、`challenge` 初始折叠要素名称，支持填入参考提示词、连续 2 次缺项快捷继续、两轮课首轮写全诚实直达 `reference` 与 `重走本课对话`）；对过渡期内尚未迁移的课时提供无报错只读兼容回退。
- [x] 交付右舱上「多文件只读源码与 Diff 审阅台」：文件数 `<= 4` 时顶栏直接平铺文件签，文件数 `> 4` 时固定本课变更与 `relatedFiles` 简短标签并支持展开 `204px` 分组文件树（`本课变更 / 本课关联 / 累计工程模块` + 实时文件名过滤）；支持 `本次 Diff | 完整源码 | 练习起点` 切换并清晰标示当前沙箱挂载版本（`diagnostic` 课直接展示完整源码并隐藏 Diff 开关）；发送提示词生成新快照时按单向接力播放可跳过 Diff 揭示，点击文件卡、点拨行锚点或下方轨迹项均以同色 `3px` 青玉左探针双向同步定位。
- [x] 交付右舱下「渐进一级页签沙箱控制台」（彻底移除多层 `<details>` 抽屉堆叠）：常驻 `运行与轨迹`（课内独立业务输入、10 类模拟故障下拉胶囊且激活故障呈暖琥珀警示、`lesson.mirrorControl` 声明式关闭镜像 `backup: null` 对照胶囊、连续刻度**执行轨迹**时间轴）与 `验收套件`（对话完成前可跑 `starter / intermediate` 观察真实 `Red` 证据，对话完成后固定针对本课 `reference` 实跑全量模拟检查并在达成 `已通过验收` 后于顶栏浮现全场唯一的实心 `下一课` 主按钮）；`S3+` 按需挂出 `业务账本`（切换会话/偏好/报告/任务并提供新建会话与清空本类测试记录）；`S9–S10` 按需挂出 `工程评测`（直接对比当前挂载快照与内置基准 `evaluationBaseline / 练习起点 / 阶段参考版本`，并在 `lesson.evalPlanPreset === 'two-month-replay'` 时展示两月顺序回放只读预设胶囊）。
- [x] 交付窄屏（`< 900px`）只读分段阅读器：吸顶切换 `导学对话 | 代码变更 (+X -Y) | 示例结果` 并配常驻只读提示条，支持未开始课时展开参考对话回看及文件/行号跨段跳转定位，不加载沙箱 Worker。
- [x] 基于 `01` 已就绪的 `S1 + E0` 全题型课时（单轮课、两轮引导课、两轮挑战支架课、双轮诊断课、`E0` 选修课）及多文件/评测课时完成桌面明暗、窄屏 `390×844` 与刷新恢复浏览器端到端验收，跑通 `pnpm lint`、`pnpm build`、`pnpm check:projects --batch B1` 与 `pnpm test`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`1dfd07f`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
