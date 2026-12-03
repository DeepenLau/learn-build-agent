# 对话式构建 Agent：UI、交互与课程体验重设计

Labels: `wayfinder:map`

## Destination

产出一份可直接拆票施工的《对话式构建 Agent 重设计规格》（`spec.md`）及配套定稿可交互原型：敲定「学习者输入开发提示词 → 模拟编码助手在代码区展示多文件变更 → 浏览器沙箱真实运行业务助理 Agent 并完成验收」的全套视觉语言、核心工作区与全站页面交互、跨课状态规则，以及现有 108 课对话化脚本的数据契约与改写规范。

## Notes

- **领域词汇与架构决策**：统一使用 [GLOSSARY.md](../../GLOSSARY.md) 中的领域术语，核心架构边界见 [ADR 0009](../../docs/adr/0009-conversational-mock-coding-practice.md)。严格区分教学层的**模拟编码助手**（纯本地预设响应与代码生成，不调用外部大模型）与产物层的**业务助理 Agent**（沿用 [ADR 0004](../../docs/adr/0004-project-led-course.md) 同一份可下载独立运行的 TypeScript 成品工程，在网页 QuickJS 沙箱中真实运行、查看执行轨迹、执行行为检查，并在选修课保留 [ADR 0003](../../docs/adr/0003-transient-model-credentials.md) 真实调用能力）。
- **主线演进原则**：主线工程随每课编码对话从 `练习起点`（`starter`）推进到 `参考实现`（`reference`），代码区聚焦多文件结构浏览、生成揭示与 Diff 改动审阅，不再跨课维护手写个人代码草稿合并或「我的工程 / 本课示例」双工作区切换。
- **规划优先（Plan, don't do）**：地图阶段只产出决策记录、领域模型更新、调研报告、独立原型资产与最终 `spec.md`，不直接修改 `src/` 生产业务组件或 108 课正式数据文件。
- **各票据必读技能**：
  - `grilling` 票据：同时读取 `grilling` 与 `domain-modeling`；涉及模块边界与契约时结合 `codebase-design`。
  - `prototype` 票据：读取 `prototype` 与仓内 [oil-ui](../../.agents/skills/oil-ui/SKILL.md)（按 `oil-ui` 定视觉北极星、制作首屏对比页与关键状态原型；遵循 Next.js、Tailwind CSS、Base UI、Lucide、Geist 字体与系统深浅色约定）。
  - `research` 票据：读取 `research`，基于一手仓库与官方文档核查并写入 `research/<slug>` 分支的 `docs/research/`。
  - 涉及面向学习者的示例文案与提示词文案时：按 `AGENTS.md` 使用 `humanizer` 审读润色。
- **设备边界**：桌面端（`>= 900px`）承载完整的对话开发、代码审阅与沙箱运行验证闭环；移动端聚焦舒适阅读、对话步骤回看与只读代码/Diff 浏览。

## Decisions-so-far

<!-- 每解决一张票据追加一行：- [<票据完整标题>](issues/<NN>-<slug>.md)：<一句话结论摘要> -->

- [01: 对话式编码工作台与多文件代码 Diff 展示方案调研](issues/01-conversational-code-workbench-research.md)：参考 `bolt.diy` / `OpenHands` / `Cline` 收敛为「对话流内嵌变更文件卡 ↔ 单层顶栏代码/运行工作台」，Diff 与只读代码优先采用零 Worker 的 `diff@9` + `shiki@4`（JS 引擎）Light DOM 方案以打通深浅色 `oklch` 主题、轨迹行定位、分步揭示与窄屏只读（详见分支 `research/conversational-code-workbench` 上的 `docs/research/conversational-code-workbench.md`）。
- [02: 开发提示词交互机制与模拟编码助手对话模型](issues/02-mock-coding-conversation-mechanics.md)：采用「自由输入 + 2～3 项本地意图要素匹配 + 填入参考提示词与二次缺项一键继续双保底」，常规课单轮闭环、重点课两轮踩坑加固（首轮写全则诚实直达终态）、无源码改动课转为场景诊断对话；导读与对话合并为左侧纵向导学对话流（首步观察软引导不硬锁），助手回复固定为「意图确认 + 变更文件卡 + 行级点拨 + 验证引导」四段结构。
- [03: 代码演进审阅、沙箱运行与跨课学习状态规则](issues/03-code-review-sandbox-and-progression.md)：网页代码区定为纯只读 `diff + shiki` 源码与 Diff 审阅视图（移除 Monaco 编辑），仅首次生成播放可跳过揭示动效；跳课直入起点、按课持久化对话阶段支撑刷新恢复、业务输入按课独立，进度收敛为「未开始 / 已完成对话 / 已通过验收」并将行为检查定位为 `Red → Green` 自动化验收套件，主线共享业务账本、评测改用内置版本基准、旧手写草稿保留只读导出。
- [04: 视觉北极星与三套首屏风格方向探索](issues/04-visual-direction-and-hero-exploration.md)：确立「精密仪器工坊（Blueprint Studio）+ 双角色信号色」视觉方向——顶部 `48px` 单轨面包屑导航释放全宽，浅色冷石代码底 `#F3F5F8` / 深色暗青板岩 `#0E141A` 消除眩光割裂，深海青玉主操作配靛青（模拟编码助手）与翡翠（业务助理 Agent）双通道徽章及 `oklch` 变量表（详见分支 `prototype/04-blueprint-studio` 与 [design-brief.md](design-brief.md)）。
- [05: 核心对话式课时工作区交互原型](issues/05-conversational-workspace-prototype.md)：锁定 `48px` 单轨顶栏 + `40% : 60%` 可拖拽双舱工作台——`> 4` 文件课采用「固定变更文件签 + 可折叠分组文件树」与按词软折行只读 Diff，右下沙箱控制台以一级页签渐进收纳 `运行与轨迹 / 验收套件 / 业务账本（S3+）/ 工程评测（S9–S10）` 并将 10 类故障注入收进运行栏胶囊，配「左提示词 → 右上补丁压印 → 右下沙箱」单向接力动效、同色青玉探针行联动、单一 `下一课` 主焦点与 `< 900px` 三段只读阅读器（详见分支 `prototype/05-conversational-workspace`）。
- [06: 成品体验与独立导出工程的业务助理界面重设计](issues/06-business-assistant-product-ui-prototype.md)：`/experience` 与导出工程 `standalone` 共用「左栏会话与账本 + 中舱开放画布业务对话与单一重产物工单 + 右侧定宽冷石工程透视抽屉（体验页默认展开、本地独立包默认收起）」及 Blueprint Studio 主题，通过宿主适配器区分 `S1–S10` 阶段切换与 `:experience` 沙箱预览回执 vs `127.0.0.1:4102` 本地 `project/` 热加载、MCP 子进程与 `.course-reports/` 落盘回执，移除体验页顶栏旧个人草稿入口并收口至全局只读备份（详见分支 `prototype/06-business-assistant-ui`）。
- [07: 108 课对话化脚本数据模型与内容改造规范](issues/07-lesson-conversational-schema-and-migration.md)：校准全库共 110 条 `ProjectLesson`（108 必修 + 2 节 `E0` 选修，含 15 节零源码变更课），移除 `GuideBlock[]` 并统一为 `single-round / two-round / diagnostic` 三拓扑 `LessonConversation` 契约——采用唯一代码片段锚点、纯数据同义词要素与否定词守卫、约 18～25 节精选边界课**初版快照**（`-initial`）及冻结既有 `starter/reference` 摘要，配套六项静态门禁、阶段挑战折叠支架与三角色 `humanizer` 声线规范。
- [08: 全站入口页、课程目录与全局导航动线原型](issues/08-site-shell-and-entry-pages-prototype.md)：无顶栏根布局配合共享 `48px` `<AppTopRail>` 统一外围 `<SiteTopRail>` 与工作区顶栏（消除双顶栏与坐标跳动）；首页以「唯一主行动分流 + 首帧配对探针的三拍实操台 + `agent-project/` 开放图纸拓扑滚动生长」传达课程闭环，`/curriculum` 与 `/knowledge-map` 改为无重复侧栏的全页阶段/章节导轨与单层零跳动台账，`/project` 根路径按本地进度自动定位最近课时或首课，顶栏 `学习记录与备份` 弹窗统一承载历史手写草稿真实 `.zip` 只读导出与 `/archive` 归档入口（详见分支 `prototype/08-site-shell-and-entry-pages`）。
- [09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](issues/09-lesson-batch-classification-and-rollout-plan.md)：锁定全库 `73 single-round + 22 two-round + 15 diagnostic（9 单轮 / 6 双轮）` 与 22 课 `challenge` 支架精确清单（22 份 `<ref>-initial` 初版快照全部实测通过编译、正常路径与 `runProjectChecks` 必红，校准 `diagnostic` 课为完成对话加全绿双条件通关），仅补入 `evalPlanPreset`（两月顺序回放只读预设）与 `mirrorControl`（`backup: null` 只读关闭镜像）两处声明式宿主钩子，并按「P0 过渡联合接缝与 3 课黄金样板 + B1–B8 八批次 22 模块无冲突并行改写 + 双速门禁（`check:projects` / `check:polarity`）+ 收口清理」推进施工。
- [10: 最终重设计规格（spec.md）收束与实施切片交接](issues/10-final-redesign-spec-and-handoff.md)：发布 `ready-for-agent` 的统一重设计规格 [spec.md](spec.md)，锁定双层 Agent 与 `oklch` 设计变量、`<AppTopRail>` 三壳层与双端业务助理工作台、`LessonConversation` 全库契约、`v2` 进度与历史手写草稿客户端 PKZIP 只读备份保护、[ADR 0002](../../docs/adr/0002-browser-course-practice.md) / [ADR 0005](../../docs/adr/0005-project-drafts-and-code-guides.md) 状态更新清单，以及围绕四处高层测试接缝验证的 `S01`–`S08`（含 `S07-B1..B8` 并行批次与收口清退 Monaco）正交施工切片序列。

## Not yet specified

<!-- Fog：范围内但需等待前线票据推进后才能精确拆票的迷雾区域（当前迷雾已全部毕业为具体票据） -->

## Out of scope

- **旧版只读归档界面重设计（`/archive` 与 `/lessons/[lessonId]`）**：遵循 [ADR 0008](../../docs/adr/0008-archive-legacy-course.md) 维持 64 节历史单文件旧课与旧草稿的只读归档定位，仅保持共享主题变量的基础兼容，不改为对话式流程。
- **移动端（`< 900px`）在线编辑与沙箱执行**：窄屏不加载重型代码编辑器，也不在手机浏览器内执行 QuickJS 沙箱运行或验收。
- **接入外部真实大模型作为编码助手**：教学层编码对话固定为确定性本地 Mock，不引入外部 Coding LLM 调用、实时代码生成代理或对应计费与密钥机制。
- **Web 聊天界面本身的工程实现教学与其他 Agent 形态新课开发**：遵循 [ADR 0004](../../docs/adr/0004-project-led-course.md)，课程核心教学目标仍是「业务助理 Agent」的后端/核心能力构建，Web 壳层与 coding agent 等其他形态归属后续独立课程。
