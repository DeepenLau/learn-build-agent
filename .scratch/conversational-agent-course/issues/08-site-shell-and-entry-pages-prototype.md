# 08: 全站入口页、课程目录与全局导航动线原型

Type: prototype
Status: resolved
Blocked by: 04, 05, 06
Parent: [对话式构建 Agent：UI、交互与课程体验重设计](../map.md)

## Question

在 [04: 视觉北极星与三套首屏风格方向探索](04-visual-direction-and-hero-exploration.md) 锁定「精密仪器工坊（Blueprint Studio）+ 双角色信号色」、[05: 核心对话式课时工作区交互原型](05-conversational-workspace-prototype.md) 敲定 `/project/[lessonId]` 的 `48px` 单轨仪器顶栏与抽屉目录壳层，且 [06: 成品体验与独立导出工程的业务助理界面重设计](06-business-assistant-product-ui-prototype.md) 锁定 `/experience` 同样采用 `48px` 单轨仪器顶栏并将旧版个人工程草稿收口至全局/归档只读备份后，全站外围入口与信息架构（首页 `/`、新版课程目录 `/curriculum` 与 `/project` 入口、原知识点映射 `/knowledge-map`、全局布局 `src/app/layout.tsx` 及 `/archive` 归档衔接）如何统一设计？

通过可交互原型（遵循 `oil-ui` 说服型与目录浏览页规范）敲定：
1. **首页（`/`）首屏叙事与直达动线**：如何在首屏 3 秒内以真实「开发提示词 → 代码补丁 → **业务助理 Agent** 运行验证」实物交互传达课程定位（而非空泛宣传卡片），并清晰分流「从 S1 第一课开始 / 继续上次课时」、「先试玩 `/experience` **成品体验**」与「浏览完整课程目录」？
2. **全页课程目录（`/curriculum`）与知识点映射（`/knowledge-map`）体验**：如何呈现 `S1–S10` 主线与 `E0` 选修共 108 课的阶段演进蓝图、三态**学习进度**（`未开始 / 已完成对话 / 已通过验收`）及与 64 节历史旧课知识点的映射检索，明确 `/project` 根路径的承接或跳转规则？
3. **全局导航壳层与核心工作区顶栏的衔接规则**：外围页面顶栏与课时工作区 `48px` 单轨仪器栏如何共享导航组件而不产生双顶栏嵌套，同时为旧版只读归档（`/archive`）与本地历史手写草稿只读备份保留克制清晰的入口？

## Answer

已完成全站外围入口、课程目录、知识点映射与全局单轨导航壳层的可交互原型、多视口动效取证及三轮独立视觉评审确认，正式锁定全站外围页面与导航架构：

- **原型与证据归档**：独立临时分支 `prototype/08-site-shell-and-entry-pages`（提交 `6bf769f`，含 `.scratch/conversational-agent-course/prototypes/08-site-shell-and-entry-pages/site-shell-brief.md`、`index.html` 与离线 `vendor/`；本地任务目录同步保留桌面明暗、整页、滚动序列帧与窄屏实拍证据 `prototypes/08-site-shell-and-entry-pages/shots/{desktop,dark,mobile,full,scroll}/`）。
- **1. 首页（`/`）首屏实物交互、双态分流与五屏滚动节奏**：
  - **首屏 3 秒实物闭环（通栏双栏对齐题头 + 全宽三拍实操工作台）**：摒弃左右分栏概念配图与特性卡片，首帧静态直出「1. 提示词意图要素核对（靛青**模拟编码助手**通道） → 2. 冷石底 TypeScript Diff 补丁 → 3. QuickJS 沙箱**执行轨迹**与验收印章（翡翠**业务助理 Agent** 通道）」，默认成对点亮焦点源码行与对应轨迹步的 `3px` 青玉探针；支持现场切换 `S1·01 / S2·11 / S4·45` 真实课时切片、切换正常/越权故障注入及触发增量 DOM 压印重演。手机端（`< 960px`）采用单行切片条 + `1 → 2 → 3` 自然顺序三拍分段切换，首屏直出代码补丁。
  - **唯一主行动焦点与新老访客分流**：首屏全场仅保留一枚深海青玉实心主按钮（首页态将顶栏右侧按钮降为素面框线避免抢焦）——无记录新访客同排呈现 **`从 S1 第 1 课开始构建 →`**、`先试玩成品业务助理`（`/experience`）与 `完整目录 →`（`/curriculum`）；有本地进度的回访**学习者**自动切换为续学摘要条与 **`继续 Sn · 第 X 课 →`**（附 `试玩成品体验 / 完整目录 / 首课重看`）。
  - **五屏构图与滚动叙事**：依次为 `三拍实操工作台` → `黏滞滚动驱动的 agent-project/ 开放图纸拓扑生长`（从 `S1–S2` 核心主干逐阶段展开 `S3–S5` 账本审批分支、`S6–S8` MCP/受限分析分支，终态以 `100%` 比例接通 `S9–S10` 评测与 `standalone/server.ts` 独立交付总线）→ `开放画布中轴卡尺双层 Agent 职责对照` → `S1–S10 + E0 共 11 行阶段路线台账` → `暗板岩本地 127.0.0.1:4102 终端交付坞与全站页脚`（兼容 `prefers-reduced-motion`）。
- **2. 全页课程目录（`/curriculum`）、知识点映射（`/knowledge-map`）与 `/project` 根路径规则**：
  - **`/curriculum` 全页阶段蓝图**：移除旧 `<CourseShell>` 冗余左目录，采用「左侧 `264px` 吸顶阶段导轨（`S1–S10` 必修 108 课 + `E0` 真实模型连接选做 2 课 + `E1–E10` 后续规划，实时标出 `已通过/总课数`）+ 右侧三态**学习进度**（`已通过验收 / 已完成对话 / 未开始`）内联进度条、四维筛选胶囊、实时检索框与 110 课单线台账」。每阶段头部提供 `在成品体验预览 Sn`（`/experience?stage=Sn`）快捷入口；底部安静陈列 `E1–E10` 及独立 Web / Coding 规划范围，明确标注不阻塞毕业交付。
  - **`/knowledge-map` 208 项原课号检索台账**：左侧提供原 17 章完整标题导轨，顶部支持 `全部 208 / 主线 154 / 主线+选修 9 / E0 选做 2 / 后续选修 43 / 含旧版已发布正文 64` 筛选与 `?q=` 即时搜索（展开全部时保持当前筛选不篡改分类）；常规「主线」降噪为素色文字，把翡翠绿专留给 `已通过验收`；点击 `映射详情 ▾` 零横向跳动原地单层展开「原能力验收要求 + 新版承载课时（含三态进度、`starter → reference` 版本号、源码行号锚点与检查规则版本）+ 旧版 `/lessons/[id]` 只读归档外链」。
  - **`/project` 根路径确定性分流**：取消孤立的无课时 `project-minimal` 工作区；访问 `/project` 时读取本地 `ProjectProgressStore`，存在学习记录则自动 `replace` 至最近停留课时，无记录则默认进入主线首课 `/project/first-model-request`，全量浏览统一收口至 `/curriculum`。
- **3. 全局导航壳层衔接、历史草稿只读保护与旧版归档入口**：
  - **无顶栏根布局 + 同源 `48px` `<AppTopRail>`**：`src/app/layout.tsx` 保持无可见顶栏的纯 Provider 根布局；外围页（`/`、`/curriculum`、`/knowledge-map`）挂载 `<SiteTopRail>`（含平滑位移的 `.nav-slider` 胶囊导航与 `成品体验` 直达入口），与 `/project/[lessonId]`（`WorkspaceTopRail`）及 `/experience`（`ExperienceTopRail`）共用同一 `48px` 高度、`1px` 底边与左起 `16px` `{}` `Agent Lab` 品牌坐标，彻底消除双顶栏嵌套与跨页跳动。
  - **历史备份与旧版归档克制收口**：顶栏右侧设 `学习记录与备份` 弹窗 `<LearningRecordsModal />`（仅当检测到旧版 IndexedDB 跨课手写草稿或检查点时点亮暖琥珀角标，提供新版进度 `.json`、真实可解压的历史手写工程 `.zip` 与检查点 `.json` 只读导出）；`/archive` 与 `/lessons/[lessonId]` 遵循 [ADR 0008](../../../docs/adr/0008-archive-legacy-course.md) 维持既有只读归档结构（第 0–4 章展示 64 课原文与单课旧草稿导出，第 5–16 章标明原规划课号与新版映射阶段），顶部增补清晰的返回新版目录横幅。
