# 03: 全站单轨外围壳层、首页三拍实操台、课程目录、知识点映射与 /project 分流

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 移除外围页面冗余常驻左侧目录，挂载统一 `48px` `<SiteTopRail>` 单轨导航壳层，交付首页（`/`）首屏 3 秒三拍对话构建实操台与五屏 `agent-project/` 开放图纸拓扑滚动叙事、全页课程目录（`/curriculum`）、208 项零横向跳动原课号映射检索台账（`/knowledge-map`）、`/project` 根路径按本地进度确定性分流，以及 `/archive` 与 `/lessons/[lessonId]` 旧版只读归档顶部返回桥接。

**Blocked by:** [02: Blueprint Studio 视觉底座、零 Worker 代码/Diff 原语、v2 学习存储与 PKZIP 历史备份](02-blueprint-primitives-diff-and-v2-storage.md)

**Context pointers:**
- 父规格：[spec.md 第 3 节与测试接缝 D](../../conversational-agent-course/spec.md)
- 定稿原型与说明：[08: 全站入口页、课程目录与全局导航动线原型](../../conversational-agent-course/issues/08-site-shell-and-entry-pages-prototype.md)（分支 `prototype/08-site-shell-and-entry-pages` 及 [site-shell-brief.md](../../conversational-agent-course/prototypes/08-site-shell-and-entry-pages/site-shell-brief.md)）
- 归档边界：[ADR 0008](../../../docs/adr/0008-archive-legacy-course.md)

- [x] 在 `/`、`/curriculum`、`/knowledge-map` 挂载基于 `<AppTopRail>` 的 `<SiteTopRail>`（含平滑位移胶囊导航、实时 `已通过 X/108` 计数、`成品体验` 直达入口、集成历史备份暖琥珀角标的 `<LearningRecordsModal />` 触发器、情境续学按钮与深浅色切换），确保跨页切换零双顶栏嵌套与品牌坐标零跳动。
- [x] 交付首页（`/`）首屏与五屏滚动叙事：首屏对新访客展示唯一实心主按钮 `从 S1 第 1 课开始构建 →`（同排附 `先试玩成品业务助理` 与 `完整目录 →`），对有 `v2` 本地进度的回访**学习者**自动切换为进度摘要条与 `继续 Sn · 第 X 课 →`；全宽三拍实操台预渲染提示词意图核对（靛青通道）、冷石底 TypeScript Diff 补丁与沙箱**执行轨迹**/验收印章（翡翠通道），首帧成对点亮 `3px` 青玉探针，支持切换真实课时切片、异常输入与增量压印重演（窄屏 `< 960px` 采用 `1 → 2 → 3` 分段切换并首屏直出代码补丁）；第 2–5 屏依次实现 `agent-project/` 黏滞滚动开放图纸拓扑生长、中轴卡尺双层 Agent 对照、11 行阶段路线台账与暗板岩 `127.0.0.1:4102` 终端交付坞（严格兼容 `prefers-reduced-motion`）。
- [x] 交付全页 `/curriculum`：左侧 `264px` 吸顶阶段导轨（`S1–S10` 必修 108 课 + `E0` 选修 2 课 + `E1–E10` 后续规划及实时通过计数），右侧内联三态**学习进度**条、状态/题型筛选胶囊、实时检索框、每阶段 `在成品体验预览 Sn`（`/experience?stage=Sn`）入口与 110 课单线台账。
- [x] 交付全页 `/knowledge-map`：左侧原 17 章完整标题导轨，顶部归属分类筛选（`全部 208 / 主线 154 / 主线+选修 9 / E0 选做 2 / 后续选修 43 / 含旧版已发布正文 64`）与 `?q=` 即时搜索（展开其余课号时保持当前分类不篡改状态）；常规「主线」采用素色文字，将翡翠绿专留给 `已通过验收`；点击 `映射详情 ▾` 零横向跳动单层展开原验收要求、新版承载**课时**（三态进度、起止版本号、源码锚点与检查规则版本）及旧版 `/lessons/[id]` 归档链接。
- [x] 将 `/project` 根路径改为确定性分流：读取本地 `v2` 进度，有有效 `lastLessonId` 时自动 `replace` 至 `/project/<lastLessonId>`，无记录时默认 `replace` 至 `/project/first-model-request`。
- [x] 为 `/archive` 与 `/lessons/[lessonId]` 维持既有只读归档结构与单课旧草稿导出，顶部增补清晰的返回新版 108 课目录与查找知识点位置入口，清理原归档目录机械重复套话。
- [x] 完成外围页面与历史备份弹窗在桌面明暗双主题、`390×844` 窄屏与 `prefers-reduced-motion` 下的浏览器验收（零横向溢出、零破版），跑通 `pnpm lint`、`pnpm build` 与 `pnpm test`。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`9faf0dd`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
