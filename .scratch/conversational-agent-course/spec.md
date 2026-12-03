# 对话式构建 Agent：UI、交互与课程体验重设计规格

Status: ready-for-agent

本规格汇总并锁定[《对话式构建 Agent：UI、交互与课程体验重设计》地图](map.md)下全部前线决策（票据 [01](issues/01-conversational-code-workbench-research.md) 至 [10](issues/10-final-redesign-spec-and-handoff.md)）、[视觉设计说明](design-brief.md)与四套定稿可交互原型，作为后续拆票与并行施工的唯一基线。领域术语遵循 [GLOSSARY.md](../../GLOSSARY.md)，核心架构边界遵循 [ADR 0009](../../docs/adr/0009-conversational-mock-coding-practice.md)。

## Problem Statement

当前课程虽已实现「围绕同一份可独立运行的 TypeScript **成品工程**逐课演进」（[ADR 0004](../../docs/adr/0004-project-led-course.md)），但在学习交互、界面层级与状态延续上存在四处根本摩擦：

1. **手写跨课草稿与双工作区心智负担重**：现有课时要求**学习者**手动在多文件编辑器中修改 TypeScript 代码并跨 108 课延续个人**工程草稿**。一旦早期写法与后续课时的预设模块结构偏离，后续改动难以自动合并，迫使界面叠加「**我的工程** / **本课示例** / 练习起点 / 参考实现 / 备份后覆盖」等多重切换条，偏离「通过工程化提示词与代码审查驱动 AI 构建 Agent」的实际开发方式。
2. **核心工作区与成品界面控件层层堆叠**：课时页在同一视口内纵向堆叠双层工作区切换条、全宽 `<select>` 文件选择器（后期达 40+ 文件仍平铺下拉）、11 种条件渲染的模拟故障条，以及嵌套在底部的多层 `<details>` 抽屉（**执行轨迹**、运行信息、持久任务、长期偏好、报告审批、工程评测）；网页**成品体验**（`/experience`）与导出**成品工程**前端同样呈调试表单拼装态，掩盖了**业务助理 Agent** 作为交付产品的真实工作形态。
3. **全站导航壳层与入口叙事割裂**：首页（`/`）与课程目录（`/curriculum`）沿用常驻 `280px` 侧栏的旧文档壳层，首屏仅展示概述文字与静态链接，无法在 3 秒内传达「输入**开发提示词** → 审阅多文件 Diff → 沙箱真实运行并跑通验收」的核心闭环；`/project` 根路径挂载孤立的无课时最小工作区，`/knowledge-map` 208 项原课号缺乏实时检索与新版进度联动。
4. **重型编辑器依赖限制加载体验与窄屏兼容**：网页端依赖 Monaco Editor 及其 Web Worker 资产，不仅在首屏引入额外加载态、阻断 Tailwind CSS v4 `oklch` 语义变量同步与 `DiffEditor` 卸载稳定性，也无法在窄屏（`< 900px`）提供统一的高亮与 Diff 审阅视图。

重设计同时必须守住既有红线：不引入外部真实大模型充当编码助手（零额外密钥、零托管计费、100% 确定性验收），保持被构建的**业务助理 Agent** 在浏览器 QuickJS 沙箱与本地独立工程中真实运行，保留 [ADR 0003](../../docs/adr/0003-transient-model-credentials.md) 可选**真实调用**临时密钥边界，并妥善保护浏览器中既有的旧版手写草稿与 64 节历史归档记录（[ADR 0008](../../docs/adr/0008-archive-legacy-course.md)）。

## Solution

将整套课程升级为基于 **Blueprint Studio（精密仪器工坊 + 双角色通道信号色）** 视觉语言的对话式 AI 工程实验室：

1. **双层 Agent 职责清晰分离**：教学层的**模拟编码助手**（靛青通道）完全基于本地确定性意图要素匹配与预设工程快照运作，根据**学习者**输入的**开发提示词**生成并揭示**成品工程**代码改动，给出行级工程点拨；产物层的**业务助理 Agent**（翡翠通道）继续使用同一套 TypeScript 多文件工程，在网页 QuickJS 沙箱或本地 Node 服务中真实编译运行、输出**执行轨迹**并接受 `Red → Green` 自动化验收套件检验。
2. **移除跨课手写合并，聚焦只读多文件 Diff 审阅与沙箱实证**：每节**课时**从自带的**练习起点**出发，经单轮能力增量对话、两轮边界踩坑加固对话（含**初版快照**）或零源码变更的场景诊断对话推进至**参考实现**。全站代码区采用零 Worker 的 `diff@9` + `shiki@4` Light DOM 只读源码与 Diff 视图，支持行级探针联动、可跳过揭示动效与窄屏只读浏览；想自由手改代码的**学习者**随时可下载完整**成品工程**在本地 IDE 开发运行。
3. **统一 `48px` 单轨仪器顶栏与双端同源业务助理工作台**：根布局保持零可见顶栏，外围入口页（`/`、`/curriculum`、`/knowledge-map`）、核心课时工作区（`/project/[lessonId]`）与网页**成品体验**（`/experience`）共享同高同锚点的 `<AppTopRail>`。课时工作区收敛为「左 40% 导学与编码对话流 + 右上多文件只读 Diff 台 + 右下渐进一级页签沙箱控制台」；`/experience` 与独立导出包 `standalone` 共用「左栏会话账本 + 中舱开放画布业务对话与重产物签批工单 + 右侧定宽冷石工程透视抽屉」，并通过宿主适配器诚实呈现浏览器沙箱与本地 `127.0.0.1:4102` 服务的运行差异。
4. **110 课全量结构化对话契约与旧记录无损只读保护**：将全库 110 节课时（`S1–S10` 必修 108 课 + `E0` 选修 2 课）统一迁移至 `LessonConversation` 三拓扑契约，建立六项静态与沙箱极性门禁；新版学习状态写入独立命名空间，旧版 IndexedDB 手写草稿、检查点与历史归档提供安静完整的 `.zip` / `.json` 纯只读备份导出。

## User Stories

### 全站入口、目录与全局导航

1. 作为首次访问的开发者，我希望在首页首屏 3 秒内亲手体验「核对**开发提示词**要素 → 查看 TypeScript Diff 补丁 → 对照 QuickJS 沙箱**执行轨迹**与验收结果」的真实闭环，以便立即理解课程如何运作。
2. 作为首次访问的**学习者**，我希望首屏主行动点唯一且清晰指向 `从 S1 第 1 课开始构建`，并能同排切往 `/experience` 试玩**成品体验**或 `/curriculum` 查看完整目录，以便零犹豫开始学习。
3. 作为有本地**学习进度**的回访**学习者**，我希望首页首屏自动展示进度摘要并将唯一主按钮切换为 `继续 Sn · 第 X 课`（同时保留首课重看、成品体验与目录入口），以便一键回到上次中断处。
4. 作为**学习者**，我希望向下滚动首页时能看到 `agent-project/` 从 `S1–S2` 核心主干逐步生长出账本审批、MCP/受限分析、工程评测直至 `127.0.0.1:4102` 独立交付总线的完整工程拓扑，以便看清 10 个阶段如何汇成同一份可运行项目。
5. 作为**学习者**，我希望在 `/curriculum` 全页浏览 `S1–S10`（108 课）与 `E0`（2 课）的阶段目标、解锁模块与三态**学习进度**（`未开始 / 已完成对话 / 已通过验收`），支持按状态/题型筛选、关键词搜索及一键跳往对应阶段的**成品体验**预览，以便高效规划学习路径。
6. 作为熟悉原 17 章 208 课大纲的**学习者**或维护者，我希望在 `/knowledge-map` 按原章节导轨、归属分类与 `?q=` 关键词检索任意原课号，并在零横向跳动的单层展开区内查看原验收要求、新版承载**课时**（含三态进度、起止版本号、源码锚点与检查版本）及旧版只读归档链接，以便确认知识点无遗漏。
7. 作为直接访问 `/project` 根路径的**学习者**，我希望系统自动按本地记录跳转至最近停留**课时**（无记录时进入主线首课 `/project/first-model-request`），以便不再落入孤立的无课时空白工作区。
8. 作为在全站切换页面的**学习者**，我希望外围页、课时工作区与**成品体验**共用同一 `48px` 单轨顶栏高度与品牌坐标，不出现双顶栏嵌套或导航跳动。

### 导学对话流与开发提示词交互

9. 作为**学习者**，我希望课时背景、脚手架说明、首步观察引导与编码对话合并在同一纵向「导学与编码对话流」中，不再出现挤压代码视野的第三栏长文，以便专注单线推进。
10. 作为**学习者**，我希望每课首屏明确告知哪些脚手架和接口已提供、本课只改哪一处、后续在哪一课展开，并支持点击锚点直接在右侧代码区定位对应模块，以便不把预置脚手架误判为超纲要求。
11. 作为**学习者**，我希望流顶部的「先运行起点观察现象」卡片支持一键运行**练习起点**，但对底部**开发提示词**输入框只做软引导而不硬锁，以便初次学习时按序观察、回看复习时可直接输入提示词推进。
12. 作为**学习者**，我希望在自由文本输入框中用自然工程语言撰写**开发提示词**，由本地确定性规则实时/提交核对 2～3 项核心工程意图要素，无需等待或配置外部编码大模型。
13. 作为暂时没想全约束条件的**学习者**，我希望当提交的**开发提示词**遗漏要素时，**模拟编码助手**以结对工程师口吻先肯定已覆盖点、再提示遗漏风险，且输入框旁常驻「提示思路 / 填入参考提示词」入口，连续 2 次缺项时气泡内直接提供「使用推荐开发提示词继续」，以便绝不在提示词措辞上卡死。
14. 作为参加关键边界课（两轮对话课）的**学习者**，我希望当首轮提示词只写了基础目标而漏掉边界守卫时，助手先生成可运行的**初版快照**并引导我在沙箱故障场景下亲眼跑出红灯证据，再通过第二轮追问补齐守卫升级到**参考实现**，以便真正理解程序校验的必要性。
15. 作为经验丰富、首轮就把基础目标与边界约束全部写齐的**学习者**，我希望两轮课中的**模拟编码助手**诚实肯定并一步直接生成最终**参考实现**（仅补充点拨若漏掉该约束原本会触发何种故障），以便不产生被强塞缺陷代码的穿帮感。
16. 作为学习**阶段挑战**课或 `S10` 毕业综合课的**学习者**，我希望底部输入坞初始折叠具体要素名称（仅提示需独立拟定的工程约束项数），等我先在沙箱观察故障并尝试提交提示词或主动点开提示后再展开要素标签，以便检验独立迁移能力。
17. 作为学习零源码变更课（模型故障证据判断、沙箱资源隔离、评测回放对比、`E0` 供应商配置、`S10` 毕业核验）的**学习者**，我希望在同一对话工作台内通过切换模拟故障或只读对照开关观察证据并提交工程诊断结论，而不被要求做伪造的无意义代码修改。
18. 作为审阅助手回复的**学习者**，我希望**模拟编码助手**每次生成代码后固定输出「一句话意图确认 + 带 `+X -Y` 的变更文件徽章卡 + 1～3 条带源码锚点的关键点拨（含模拟边界说明）+ 一键下一步验证按钮」，避免在左栏重复张贴整段代码。

### 代码演进审阅、沙箱运行与跨课状态

19. 作为**学习者**，我希望在右舱代码台瞬时浏览语法高亮的多文件源码与行级/词级 Diff（浅色模式采用柔和冷石底、深色模式采用暗青板岩底），并在代码列按词软折行时保持行号槽对齐，以便无眩光、无横向截断地审阅长断言与类型定义。
20. 作为学习中后期（累计 40+ 模块）课时的**学习者**，我希望代码顶栏只固定展示本课变更与关联文件简短标签，其余模块按需展开分组文件树（`本课变更 / 本课关联 / 累计工程模块`）并支持文件名实时过滤，以便一眼聚焦本课改动面。
21. 作为刚发送提示词生成代码的**学习者**，我希望看到代码区按单向接力逐行压印本次 Diff，同时支持随时点击 `跳过揭示` 或向上滚动立即停止自动跟随；而当我刷新页面、回看已完成课时或系统开启 `prefers-reduced-motion` 时直接零动画展示终态。
22. 作为点击左舱文件卡、行号点拨或右下**执行轨迹**项的**学习者**，我希望代码区同步打开对应文件并以同色 `3px` 青玉左探针高亮目标源码行与对应轨迹步，以便打通「对话点拨 ↔ 源码实现 ↔ 运行事件」三向定位。
23. 作为在同一课内对照实验的**学习者**，我希望生成代码后既能查看 `本次 Diff` 与 `完整源码`，也能临时切回 `练习起点` 对照运行，且顶栏明确标示当前挂载进沙箱的快照版本。
24. 作为实践 `Red → Prompt → Diff → Green` 闭环的**学习者**，我希望对话完成前即可运行 `验收套件` 观察**练习起点**或**初版快照**的真实失败项（`Red`）；对话完成后运行 `验收套件` 则固定针对本课**参考实现**实跑全部模拟检查用例，全绿后点亮 `已通过验收` 并在顶栏浮现全场唯一的实心 `下一课` 主按钮。
25. 作为自由跳课或刷新页面的**学习者**，我希望初次打开任意**课时**直接加载该课**练习起点**，无需处理个人草稿备份弹窗；每课对话阶段按 `lessonId` 独立持久化，刷新或切课返回时原样恢复挂载快照（保障 `S5` 跨刷新恢复**任务检查点**时源码摘要一致），并支持随时点击 `重走本课对话` 而不丢失已获得的 `已通过验收` 徽章。
26. 作为在不同课时修改业务提问或注入故障的**学习者**，我希望每课默认加载各自的 `lesson.input` 与正常场景，当前课的输入和故障选择不串入下一课。
27. 作为使用多轮会话、长期偏好、报告审批、持久任务与工程评测的**学习者**，我希望这些业务能力按阶段渐进收纳在沙箱控制台的一级页签（`业务账本`、`工程评测`）中，10 类模拟故障统一收进运行栏紧凑胶囊，且在 `工程评测` 中无需手动打代码检查点即可直接对比当前工程与内置基准（预设缺陷基准、**练习起点**、**阶段参考版本**）。
28. 作为拥有 OpenAI 或 DeepSeek API Key 的**学习者**，我希望从工作区顶栏环境弹窗填入仅驻留当前页面内存的临时密钥体验**真实调用**，同时明确看到正式行为验收固定使用确定性模拟环境、零扣费且不把模拟全绿等同于真实密钥已验证。

### 成品体验与独立导出工程

29. 作为在 `/experience` 体验最终目标或阶段成果的**学习者**，我希望看到去除了调试表单堆叠的成熟**业务助理 Agent** 主界面：左侧收折式会话与账本导轨、中间开放画布业务对话与高权重签批工单（经营报告审批单、四步**任务检查点**/人工交接单、受限分析产物单）、右侧默认展开的冷石工程透视抽屉（`执行轨迹 / 阶段与源码 / 故障与环境 / 工程评测`）。
30. 作为下载**成品工程**在本地 `127.0.0.1:4102` 独立运行的开发者，我希望本地 Web 界面与 `/experience` 共用同一套 Blueprint Studio 工作台组件，但首次打开默认收起右侧 `工程透视` 以呈现纯粹的业务助理产品形态，同时诚实反映本地 `project/` 热加载、真实 MCP 子进程与 `.course-reports/` 磁盘确认回执。

### 窄屏浏览、历史草稿保护与课程维护

31. 作为在手机或窄屏（`< 900px`）上复习的**学习者**，我希望核心课时页与 `/experience` 自动切换为三段吸顶只读视图与软折行源码/Diff 展示，明确提示窄屏仅作阅读回看、不加载重型运行控件且零横向溢出。
32. 作为升级前曾在网页内手写过个人**工程草稿**或保存过**工程检查点**的老用户，我希望系统绝不静默删除我的旧记录，并在顶栏「学习记录与备份」弹窗点亮提醒角标，允许我将历史手写工程导出为真实可解压的 `.zip` 源码包与 `.json` 检查点备份，同时保留 `/archive` 与 `/lessons/[lessonId]` 64 节历史单文件旧课的只读访问与单课草稿导出。
33. 作为课程维护者与并行施工 Agent，我希望全部 110 节**课时**的代码片段锚点、多快照编译、Diff 极性、`Red → Green` 检查极性、提示词匹配规则与 `humanizer` 禁词约束均由快速自动化门禁强制校验，并能按互不冲突的模块批次独立推进与验收。

## Implementation Decisions

### 1. 领域词汇校准、双层 Agent 边界与 ADR 状态更新清单

- **双层 Agent 严格隔离**（[ADR 0009](../../docs/adr/0009-conversational-mock-coding-practice.md)）：
  - **教学层（模拟编码助手）**：仅存在于课程学习工作区（及首页三拍实操演示），负责接收**学习者**输入的**开发提示词**、执行本地确定性意图要素核对、切换/揭示预设**成品工程**快照并给出行级实现点拨与验证引导。全程纯本地确定性运行，绝不调用外部大模型或产生网络计费。
  - **产物层（业务助理 Agent）**：贯穿 `S1–S10` 被构建的目标工程（[ADR 0004](../../docs/adr/0004-project-led-course.md)），核心代码零 `course.*` 私有依赖，在网页 Worker QuickJS 沙箱或本地 Node 隔离子进程中真实编译执行，遵守「模型负责理解与组织、程序负责计算与边界校验」（[ADR 0006](../../docs/adr/0006-model-decisions-and-program-validation.md)）、持久**任务检查点**恢复（[ADR 0007](../../docs/adr/0007-durable-task-checkpoints.md)）及可选**真实调用**会话级临时凭据（[ADR 0003](../../docs/adr/0003-transient-model-credentials.md)）。
- **实施阶段 ADR 与词汇表状态更新清单**（在首片基础设施施工中落地）：
  - **[ADR 0002](../../docs/adr/0002-browser-course-practice.md)（补充部分替代说明）**：保留「打开网页零配置开始学习、默认**模拟响应**、可选**真实调用**临时密钥、网页沙箱内运行与验收」四项核心决定；将其中的「网页内直接手动修改课时代码」标注为已由 [ADR 0009](../../docs/adr/0009-conversational-mock-coding-practice.md) 替代（改为对话式**开发提示词**推进、网页纯只读源码/Diff 审阅、下载独立**成品工程**在本地 IDE 自由改写）。
  - **[ADR 0005](../../docs/adr/0005-project-drafts-and-code-guides.md)（标注主线替代，保留有效子原则）**：在文档首尾明确标注「跨课延续个人手写**工程草稿**、手动保存**工程检查点**、以及『**我的工程** / **本课示例**』双工作区与备份覆盖流程」已由 [ADR 0009](../../docs/adr/0009-conversational-mock-coding-practice.md) 替代，既有浏览器存储转为纯只读备份导出；继续保留「导学解释直接锚定真实工程源码、验收按公开接口与业务行为检验并防止已有能力回归、**成品体验**与课程**阶段参考版本**同源运行」三项原则。
  - **[GLOSSARY.md](../../GLOSSARY.md)（词条边界微调）**：将**在线实践**的表述对齐为「通过**开发提示词**推进**成品工程**、审阅代码改动并在沙箱中运行与验证**业务助理 Agent**」；将**工程草稿**、**我的工程**、**本课示例**、**工程检查点**明确标注为旧版跨课手写记录的历史备份概念，不再出现在新版工作区界面文案中。

### 2. 视觉设计系统：Blueprint Studio 与双角色 `oklch` 语义变量表

锁定 [04: 视觉北极星与三套首屏风格方向探索](issues/04-visual-direction-and-hero-exploration.md) 与 [design-brief.md](design-brief.md) 确立的「精密仪器工坊（Blueprint Studio）+ 双角色信号色」规范（首屏定稿参考分支 `prototype/04-blueprint-studio`）：

- **版式、字体与动效约束**：
  - 保留 `Geist Sans`（工程标题 `-0.03em` 字距、`650` 字重；正文 `14px–15px`、行高 `1.7–1.75`）与 `Geist Mono`（代码与轨迹 `13px`、行高 `1.65–1.68`；所有行号、增删行数、毫秒耗时、字节与金额分值统一启用 `tabular-nums` 等宽数字对齐）。
  - 默认跟随系统深浅色模式并支持顶栏手动切换；全站强调色面积严格控制在 `< 8%`，采用 `1px` 发丝导轨线取代卡片套卡片与弥散阴影，容器圆角收敛在 `5px–8px`，无装饰性表情符号。
  - 常规控件过渡时长控制在 `90ms–220ms`（抽屉阻尼推合 `260ms cubic-bezier(0.22, 1, 0.36, 1)`），所有揭示、位移与滚动联动动效必须检测并遵守 `prefers-reduced-motion: reduce`（开启时零动画静态直出）。
- **明暗双主题核心语义变量契约**（对接全局样式表语义变量，保持与 `@tailwindcss/turbopack` 及 `shadcn/tailwind.css` 兼容）：

| 语义角色 | CSS 语义变量 | 浅色模式（Hex / `oklch`） | 深色模式（Hex / `oklch`） | 适用边界 |
| --- | --- | --- | --- | --- |
| 画布托底 | `--bg-canvas` / `--sidebar` | `#F6F8FA` / `oklch(0.978 0.004 240)` | `#0C1014` / `oklch(0.168 0.012 240)` | 全局画布托底、提示词输入坞外槽、`/experience` 左栏账本底 |
| 主工作舱 | `--background` / `--card` | `#FFFFFF` / `oklch(1 0 0)` | `#12181F` / `oklch(0.205 0.015 242)` | `48px` 单轨顶栏、左舱导学对话台、中舱开放业务画布、沙箱控制台底 |
| 冷石代码与透视底 | `--code-surface` | `#F3F5F8` / `oklch(0.968 0.006 245)` | `#0E141A` / `oklch(0.185 0.014 242)` | Shiki 只读源码与 Diff 视口、结构化 JSON 回执、`/experience` 右侧工程透视台底 |
| 次级胶囊底座 | `--muted` / `--secondary` | `#EDF1F5` / `oklch(0.953 0.008 245)` | `#1A222C` / `oklch(0.248 0.018 242)` | 选课面包屑胶囊、分段切换器底座、学习者已发送提示词气泡底 |
| 发丝导轨线 | `--border` | `#DCE2EA` / `oklch(0.908 0.011 245)` | `#25303D` / `oklch(0.305 0.020 242)` | 全站 `1px` 分舱导轨线、表格发丝横线与单层工单描边 |
| 主文字 / 辅文字 | `--foreground` / `--muted-foreground` | `#111820` / `#556476`（对比度 `>= 5.5:1`） | `#ECF1F7` / `#8D9DB2`（对比度 `>= 5.8:1`） | 正文标题与行号/耗时/次级说明文字 |
| 主操作与探针（深海青玉） | `--primary` / `--primary-foreground` | `#0B6663`（字 `#FFFFFF`） | `#45C4BE`（字 `#062120`） | 全屏唯一主行动按钮（发送提示词 / 运行助理 / 下一课）及 `3px` 源码与轨迹联动左探针 |
| 角色 1：模拟编码助手 | `--role-builder` / `--role-builder-soft` | `#2948C7` on `#ECF0FF` | `#93ADFF` on `#17223F` | 教学层**模拟编码助手**身份徽章、对话轮次状态胶囊 |
| 角色 2：业务助理 Agent | `--role-agent` / `--role-agent-soft` | `#08684C` on `#E5F5EE` | `#55D4A9` on `#102B23` | 产物层**业务助理 Agent** 控制台徽章、意图要素命中勾号、`已通过验收` 印章与账本入账脉冲 |
| 校验与异常警示（暖琥珀） | `--status-amber` / `--status-amber-soft` | `#8C4305` on `#FFF4E5` | `#F6BA6F` on `#2B1F10` | 提示要素待补充引导、非正常模拟故障注入警示、历史手写草稿备份提醒角标 |

### 3. 全局导航壳层、路由职责与外围入口页架构

依据 [08: 全站入口页、课程目录与全局导航动线原型](issues/08-site-shell-and-entry-pages-prototype.md)（原型与实拍证据见分支 `prototype/08-site-shell-and-entry-pages` 及 [site-shell-brief.md](prototypes/08-site-shell-and-entry-pages/site-shell-brief.md)）：

- **无顶栏根布局与三类同源壳层**：
  - 根布局仅挂载字体变量、系统深浅色同步、全局只读进度摘要、历史草稿只读检测及会话级模型临时配置 Provider，不渲染可见顶栏。
  - 外围页、核心课时工作区与**成品体验**共用同一高度（`48px`）、`1px` 发丝底边及左起 `16px` `{}` `Agent Lab` 品牌坐标的 `<AppTopRail>` 基础壳层，彻底消除双顶栏嵌套与跨页跳动：
    1. **外围入口与目录壳层（`<SiteTopRail>`，用于 `/`、`/curriculum`、`/knowledge-map`）**：左侧为 `{} Agent Lab` + 平滑位移胶囊导航（`首页` / `课程目录（已通过 X/108）` / `知识点映射（208）`）+ `成品体验` 直达入口；右侧为 `学习记录与备份` 弹窗触发器 + 情境续学入口（首页降为素面框线以保障首屏唯一实心主按钮，目录/映射页升为深海青玉实心按钮）+ 深浅色切换。移除常驻左侧 110 课侧栏，主内容采用 `1224px` 居中蓝图版心。
    2. **核心实践与成品体验壳层（用于 `/project/[lessonId]` 与 `/experience`）**：`100vw` 满宽分舱工作台，顶栏左侧紧接品牌锚点挂载各自任务态控件（课时目录抽屉与课号面包屑，或 `/ 成品体验` 与阶段选择器）。
    3. **旧版只读归档壳层（用于 `/archive` 与 `/lessons/[lessonId]`）**：遵循 [ADR 0008](../../docs/adr/0008-archive-legacy-course.md) 保持既有只读归档布局与基础主题变量兼容，顶部增补清晰的 `返回新版 108 课目录` 与 `查找知识点在新版的位置` 横幅（第 0–4 章维持 64 节已发布单文件旧课原文与单课草稿只读导出，第 5–16 章展示原规划课号与新版阶段映射，移除机械重复套话）。
- **`/project` 根路径确定性分流**：下线孤立的无课时 `project-minimal` 工作区。访问 `/project` 时读取本地学习进度：存在最近停留 `lastLessonId`（且为有效已发布课时）时自动 `replace` 至 `/project/<lastLessonId>`；无记录时默认 `replace` 至主线首课 `/project/first-model-request`。
- **首页（`/`）首屏三拍实操台与五屏滚动叙事**：
  - **第一屏（通栏题头 + 全宽三拍对话构建实操台）**：新访客主行动区展示唯一实心主按钮 `从 S1 第 1 课开始构建 →`、`先试玩成品业务助理` 与 `完整目录 →`；有进度回访者切换为进度摘要条与 `继续 Sn · 第 X 课 →`（附 `试玩成品体验 / 完整目录 / 首课重看`）。下方全宽预渲染「`1. 提示词意图要素核对`（靛青通道） → `2. 冷石底 TypeScript Diff 补丁` → `3. QuickJS 沙箱执行轨迹与验收印章`（翡翠通道）」，首帧默认成对点亮焦点源码行与对应轨迹步的 `3px` 青玉探针；支持切换 `S1·01 / S2·11 / S4·45` 真实课时切片、切换正常/越权异常输入及触发增量 DOM 压印重演。窄屏（`< 960px`）采用单行切片栏与 `1 → 2 → 3` 分段切换，首屏直出代码补丁。
  - **第二至第五屏**：依次为「黏滞滚动驱动的 `agent-project/` 开放冷石图纸拓扑生长（从 `S1–S2` 核心链路渐进展开 `S3–S5` 账本审批分支、`S6–S8` MCP 与受限分析分支，终态接通 `S9–S10` 评测与 `standalone/server.ts` 交付总线）」→「开放画布中轴卡尺双层 Agent 职责对照」→「`S1–S10 + E0` 共 11 行通栏阶段路线台账（含阶段预览与首课入口）」→「暗板岩本地 `pnpm install && pnpm start`（`127.0.0.1:4102`）终端交付坞与全站页脚」。
- **全页课程目录（`/curriculum`）与知识点映射（`/knowledge-map`）**：
  - **`/curriculum`**：左侧 `264px` 吸顶阶段导轨（`S1–S10` 必修 108 课 + `E0` 选修 2 课 + `E1–E10` 后续规划，实时显示各阶段 `已通过/总课数`），右侧页头内联三态进度条、四维筛选胶囊（全部 / 待完成 / 已完成对话 / 已通过验收 / 阶段挑战）与实时搜索框，正文渲染 110 课单线台账；每阶段头部附 `在成品体验预览 Sn`（`/experience?stage=Sn`）快捷入口；底部安静陈列后续选修与独立课程规划，明确标示不阻塞必修毕业。
  - **`/knowledge-map`**：左侧提供原 17 章完整标题导轨，顶部提供归属筛选（`全部 208 / 主线 154 / 主线+选修 9 / E0 选做 2 / 后续选修 43 / 含旧版已发布正文 64`）与 `?q=` 即时搜索（点击展开其余课号时保持当前分类过滤不篡改状态）；常规「主线」标签采用素色文字，将翡翠绿专留给展开详情内的 `已通过验收`；点击 `映射详情 ▾ / 收起详情 ▴` 零横向跳动原地单层展开「原能力验收要求 + 新版承载课时（三态进度、`starter → reference` 版本号、由 `CodeAnchor` 派生的源码行号锚点、`checksVersion`）+ 旧版 `/lessons/[id]` 只读归档入口」。

### 4. 核心课时工作区（`/project/[lessonId]`）交互、只读 Diff 与沙箱控制台架构

依据 [01: 对话式编码工作台与多文件代码 Diff 展示方案调研](issues/01-conversational-code-workbench-research.md)、[02: 开发提示词交互机制与模拟编码助手对话模型](issues/02-mock-coding-conversation-mechanics.md)、[03: 代码演进审阅、沙箱运行与跨课学习状态规则](issues/03-code-review-sandbox-and-progression.md) 与 [05: 核心对话式课时工作区交互原型](issues/05-conversational-workspace-prototype.md)（调研报告见分支 `research/conversational-code-workbench`，交互原型见分支 `prototype/05-conversational-workspace` 及 [workspace-brief.md](prototypes/05-conversational-workspace/workspace-brief.md)）：

- **桌面端（`>= 900px`）单轨顶栏与非对称可拖拽双舱**：
  - **工作区顶栏（`48px`）**：左侧集成「`课程目录` 抽屉触发器（内含 `S1–S10 + E0` 三态进度导航与底栏历史备份入口）+ `{} Agent Lab` + 带前后课切换箭头的阶段课号面包屑胶囊 + 三态进度胶囊（`未开始` / `已完成对话 · 待跑验收` / `已通过验收`）」；右侧集成「`成品体验` 幽灵入口 + `模拟响应 / 真实调用` 环境弹窗触发器 + `下载工程` 按钮（导出当前挂载 `ProjectSource` 对应的可独立运行归档包）+ 深浅色切换」。
  - **左舱：导学与编码对话流**（默认宽 `40%`，可拖拽范围 `30%–52%`，双击分隔线复位 `40%`，支持一键收起左舱释放全宽代码与评测视野，整列内容共享 `24px` 左垂直锚线）：
    1. 顶部渲染 `LessonIntro`：1～2 句目标摘要、脚手架边界说明（附可点击源码定位胶囊）、最多 1～2 条可折叠原理辨析问答，以及首步「先运行起点观察现象」软引导卡（提供一键运行**练习起点**与预期现象对照，不硬锁底部输入框）。
    2. 中部纵向排列已发生的**学习者****开发提示词**（或诊断回答）与**模拟编码助手**四段式紧凑回复：① 一句话工程接缝或诊断确认；② 带增删统计的可点击变更文件徽章卡（如 `src/main.ts +12 -3`，自动由前后快照对比派生，`diagnostic` 课省略）；③ 1～3 条带源码锚点的行级点拨（明确区分程序确定性校验与模型职责，按需附模拟边界说明）；④ 一键触发右舱验证动作的引导按钮（`VerificationAction`）。`S10` 含本地终端交付要求的诊断课在回复下方附结构化只读复验清单（`localDeliveryChecklist`）。
    3. 底部固定提示词输入坞：采用单框内嵌工具栏配无外框要素状态行（`guided` 课常显 2～3 枚要素胶囊，`challenge` 课初始折叠要素名称仅提示约束项数，首轮缺项、点开提示或触发二次保底时展开），提供 `提示思路 / 填入参考提示词` 轻入口（填入输入框供编辑后发送）、连续 2 次缺项后的气泡内 `使用推荐开发提示词继续` 快捷动作，以及 `重走本课对话` 复位入口。
  - **右舱上：零 Worker Light DOM 只读源码与 Diff 审阅台**（默认高 `54%`，上下拖拽范围 `28%–72%`）：
    1. **技术选型**：统一使用 `diff@9`（`structuredPatch` / `diffWordsWithSpace`）+ `shiki@4` JavaScript 正则引擎单例渲染 Light DOM 视图。先对前后 `ProjectSource` 全文分别分词以保证跨 Hunk 多行语法着色不断裂，再按行号槽固定、代码列按词/缩进软折行排版。彻底移除网页端 Monaco Editor。
    2. **多文件自适应导航（`40px` 单层代码栏）**：工程文件数 `<= 4` 时直接在顶栏平铺文件标签；文件数 `> 4` 时顶栏仅固定本课变更文件（标 `+X -Y`）与 `relatedFiles` 简短标签，左侧按需展开 `204px` 分组文件树（`本课变更` / `本课关联` / `累计工程模块` + 实时文件名过滤）；右侧放置版本分段切换器（未生成时展示 `练习起点`；生成后默认聚焦 `本次 Diff`，可切换 `完整源码 | 练习起点`，顶栏清晰标示沙箱当前挂载版本；`diagnostic` 课直接展示 `完整源码` 并隐藏 Diff 开关）。
    3. **单向传导揭示与青玉探针联动**：仅在当次刚提交提示词触发新快照生成时播放 `45ms/行` 增量补丁揭示动效（右上角悬浮 `跳过揭示` 胶囊不挤动文件标签，用户主动上滚立即停止自动滚屏跟随；刷新恢复、回看旧课或 `prefers-reduced-motion` 下零动画直出终态）。当前聚焦源码行与右下对应**执行轨迹**事件共用 `3px` 深海青玉左探针高亮条，点击左舱文件卡、行号点拨或轨迹项均精准滚入定位。
  - **右舱下：渐进一级页签沙箱控制台**（默认高 `46%`，切至 `验收套件` 或 `工程评测` 时默认调整为 `44% / 56%`，并提供一键展开至 `70%` 审阅长表格）：
    1. **`运行与轨迹`（全阶段常驻）**：单层输入与运行栏承载业务提问输入框（默认填充 `lesson.input`，修改仅在当前课时会话内生效）、10 类模拟故障场景下拉胶囊（无故障课隐藏，非正常场景呈暖琥珀警示态）、声明式镜像对照开关（仅 `lesson.mirrorControl === true` 的课时展示 `本地镜像：默认开启 | 关闭镜像（backup: null）`，向 `SandboxRequest.data` 注入 `{ primary, backup: null }`）以及主运行/停止按钮；下方并排或分段展示结构化业务回答与连续刻度**执行轨迹**时间轴（支持 `file:line:column` 逆向映射回挂载的 TypeScript 源文件）。
    2. **`验收套件`（全阶段常驻）**：将 `runProjectChecks` 呈现为多场景自动化测试套件。对话完成前允许运行以观察 `starter` 或 `intermediate` 的真实失败证据（`Red`）；对话完成后点击运行固定针对本课 `reference` 实跑全部模拟用例（防止临时切看起点源码造成假失败），100% 通过后点亮 `Green`（`diagnostic` 课须同时满足已完成全部对话轮次才升级 `已通过验收`）。
    3. **`业务账本`（`S3+` 按课时能力动态出现）**：内部分段切换 `连续会话 / 长期偏好 / 报告审批 / 持久任务`，读写课程主线浏览器账本，并提供显式的 `新建会话 / 清空本类测试记录` 操作。
    4. **`工程评测`（`S9–S10` 动态出现）**：直接选用内置基准（预设缺陷基准 `evaluationBaseline`、本课**练习起点**、各阶段**阶段参考版本**）与当前挂载快照跑同样本双版本对比表，支持一键重放失败样本与全量回归；当 `lesson.evalPlanPreset === 'two-month-replay'` 时，顶部额外提供 `默认六例主计划 | 两月比较顺序回放预设（loop-reversed / loop-sequential）` 只读计划切换胶囊，直接向 `runProjectEvaluation` 传入 `frozenPlan` 而不改动源码摘要。
  - **单一主行动焦点流转**：代码生成完毕且输入框为空时，底部发送按钮自动置灰降级；当本课达成 `已通过验收` 时，控制台重跑按钮降为幽灵态，顶栏浮现全场唯一的深海青玉实心 `下一课` 主按钮。
- **窄屏只读分段阅读器（`< 900px`）**：隐藏顶栏次级长文案，吸顶渲染 `导学对话 | 代码变更 (+X -Y) | 示例结果` 三段切换与常驻只读说明条；未开始课时支持一键展开参考对话回看，点击对话中的文件徽章或行号锚点自动切至 `代码变更` 并滚入目标行，不加载 QuickJS 运行 Worker。

### 5. 成品体验（`/experience`）与独立导出包（`standalone`）共享工作台及宿主适配契约

依据 [06: 成品体验与独立导出工程的业务助理界面重设计](issues/06-business-assistant-product-ui-prototype.md)（原型与实拍证据见分支 `prototype/06-business-assistant-ui` 及 [assistant-ui-brief.md](prototypes/06-business-assistant-ui/assistant-ui-brief.md)）：

- **三段表面温差工作台（桌面端 `>= 900px`，共用 `<BusinessAssistantWorkbench />`）**：
  1. **左栏：会话与业务账本导轨（画布底，定宽 `232px` 可一键收折）**：`S3+` 管理新建/切换最多 8 个连续会话（显示单会话字节占用，`S1–S2` 展示单次问答解锁提示）；`S4+ / S5+` 集中列出待审/已处理经营报告（`RPT-*`）与持久**任务检查点**/人工交接单（`TSK-*`），点击直达对应业务对话轮，批准完成时触发翡翠入账脉冲；底栏单按钮唤出跨会话偏好弹窗（完整保留显式同意勾选、关键词与纠正旧偏好键约束）。
  2. **中舱：开放画布业务对话与重产物签批台（主工作舱纯白/暗板岩底，会话头、对话流与底部输入底座严格对齐同一 `720px` 垂直左锚线）**：
     - 普通业务回答与**已核对事实依据**（`row-01`、`row-04`、金额分值、数据集版本与传输方式）采用无外框开放排版配 `1px` 上下发丝横线与 `tabular-nums` 对齐表，局部读取异常紧邻展示非空 `errors` 警示条。
     - 完整 `1px` 描边卡片体量仅保留给三类高权重工程工单：**经营报告审批单**（`S4+`，呈现 `reportId`、版本、`local-device`、`one-report-file`、限定查询范围与剩余有效期，批准采用「原位换章展开回执 → `110ms` 联动左栏账本与右侧轨迹脉冲」两拍反馈，核准后清除过期倒计时残留）、**持久任务检查点/人工交接单**（`S5+ / S8+`，四步顶部导轨直观展示 `position`、已冻结事实与 `revision`，退避耗尽时渲染结构化 `handoff` 交接单）、**受限分析 JSON 产物单**（`S7+`，展示 `SHA-256`、回归结论、`repair_analysis` 单行补丁定位与独立 Blob 下载）。
     - 底部单层自然语言输入底座按当前阶段已解锁能力动态提供轻量快捷填充入口（`起草待审周报`、`新建分阶段核查任务`）及按需展开的 `限定查询授权范围（月份 / 地区 / 渠道）` 栏，废除底层三段路由模式锁。
  3. **右侧：冷石定宽工程透视抽屉（冷石底，默认 `428px`，支持 `360px–540px` 拖拽与定宽内胆水平裁剪阻尼推合，内部零重排）**：顶置四枚单层页签——`执行轨迹`（汇总缓存/并发峰值指标 + 连续 `1px` 垂直刻度时间轴 + 点击切源码点亮 `3px` 青玉探针）、`阶段与源码`（按解锁阶段过滤可见源码文件并采用悬挂缩进只读渲染）、`故障与环境`（模型模式切换 + 单一下拉故障注入器，激活故障时顶栏 `工程透视` 按钮点亮暖琥珀圆点）、`工程评测`（`S9+` 独立内存夹具双版本同样本对比与差异重放）。
- **两套宿主的四处显式适配差异**（同步升级独立导出包前端样式表，替代原简陋默认样式）：

| 适配维度 | 网页成品体验（`/experience`） | 独立导出工程（`standalone` · `127.0.0.1:4102`） |
| --- | --- | --- |
| **工程透视默认开合与顶栏** | 首次进入默认**展开**透视抽屉；顶栏显示 `Agent Lab / 成品体验`、`最终成品 + S1–S10` 11 档阶段版本切换器、`下载所选工程` 与 `进入对应课时 →`（彻底移除旧顶栏「查看我的工程快照」入口） | 首次打开默认**收起**透视抽屉（点击顶栏 `工程透视` 按需唤出）；纯产品顶栏显示 `经营业务助理`、`127.0.0.1:4102 · project/ 热加载就绪` 与 `MCP HTTP 子进程已连接` |
| **报告审批动作与回执措辞** | 待审标 `沙箱未登记`，主按钮为 `批准并生成下载预览`，完成后显示 `已登记沙箱回执 · 可下载预览`（诚实说明不写宿主机磁盘） | 待审标 `尚未写入磁盘`，主按钮为 `批准并交付本机文件`，完成后显示 `已确认写入 · <filename>`（核对本地 `.course-reports/` 写入并读回 `confirmed`） |
| **业务账本存储与评测基准** | 浏览器独立 `:experience` 命名空间（与课程学习账本隔离）；评测对比当前所选阶段版本与相邻阶段参考基准 | 本地工程目录 `.project-conversations.json`、`.course-preferences.json`、`.course-reports/`（PID 文件锁）、`.course-tasks/`；评测对比本地 `project/` 与 `base/` |
| **执行器与模型凭据边界** | 浏览器 Worker QuickJS + SDK 内存 MCP 传输 + 当前页面内存临时密钥后端代理转发（[ADR 0003](../../docs/adr/0003-transient-model-credentials.md)） | 本地 Node 隔离子进程 QuickJS（`env: {}`）+ 真实 MCP `stdio / HTTP` 子进程 + 父进程 `.env`（`pnpm start:configured`）只读状态 |

- **`/experience` 窄屏只读边界（`< 900px`）**：采用单行只读提示条与 `业务对话 | 会话与账本 | 工程透视` 三段切换，隐藏底部输入底座并将工单操作栏替换为只读状态胶囊。

### 6. 110 课对话化数据契约、意图匹配规则与分批清单

依据 [07: 108 课对话化脚本数据模型与内容改造规范](issues/07-lesson-conversational-schema-and-migration.md) 与 [09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](issues/09-lesson-batch-classification-and-rollout-plan.md)：

- **全库基线与版本冻结原则**：
  - 课程全集共 **110 节已发布课时**（`S1–S10` 必修 **108 课** + `E0` 选修 **2 课** `configure-openai`、`configure-deepseek`），分布在 22 个课程模块中。
  - 从 `ProjectLesson` 移除手写时代的 `blocks: GuideBlock[]`，替换为 `conversation: LessonConversation`，并补充可选声明式开关 `evalPlanPreset?: 'two-month-replay'` 与 `mirrorControl?: boolean`。知识点映射表自动从 `conversation` 内的 `CodeAnchor` 派生源码起止行定位。
  - 全部 110 课既有的 `starter`、`reference`（含 `id`、`version`、`files` 内容摘要）及 `checksVersion` 保持冻结，确保现有 16 套阶段验收脚本与任务恢复摘要兼容；22 节两轮课新增的**初版快照**统一命名为 `<reference.version>-initial` 独立 `ProjectSource`。对话化改写统一递增 `lesson.version`。
- **`LessonConversation` 核心数据契约**（源自票据 07 与票据 09 定稿类型定义）：

```ts
export type SnapshotTarget = 'starter' | 'intermediate' | 'reference';

/** 唯一代码片段寻址：禁止手写行号，审计与加载时在目标快照文件内强制唯一精确匹配 */
export interface CodeAnchor {
  target: SnapshotTarget;
  file: string;
  snippet: string;
  endSnippet?: string;
}

export type VerificationAction =
  | { kind: 'run-sandbox'; label: string; input?: string; scenarioId?: string; disableMirror?: boolean }
  | { kind: 'switch-scenario'; label: string; scenarioId: string; disableMirror?: boolean }
  | { kind: 'run-checks'; label: string }
  | { kind: 'open-ledger'; label: string; tab: 'reports' | 'tasks' | 'sessions' | 'preferences' }
  | { kind: 'run-eval'; label: string; baseline?: 'evaluation-baseline' | 'starter' | 'stage-reference'; planPreset?: 'default' | 'two-month-replay' };

export interface LessonIntro {
  summary: string;
  scaffoldNotice: { text: string; anchors?: CodeAnchor[] };
  observe: { prompt: string; expectedPhenomenon: string; presetScenarioId?: string; disableMirror?: boolean; anchor?: CodeAnchor };
  notes?: { title: string; body: string }[];
}

export interface IntentCriterion {
  id: string;
  label: string;
  hint: string;
  /** 小写与标点归一化后的同义词或轻量顺序共现模式；紧邻否定前缀（不/不用/无需/跳过/别）默认不计命中 */
  anyOf: string[];
  allowNegated?: boolean;
}

export interface AssistantTurn {
  intentSummary: string;
  callouts: { anchor: CodeAnchor; text: string; simulationNote?: string }[];
  nextAction: VerificationAction;
}

interface ConversationBase {
  intro: LessonIntro;
  relatedFiles?: string[];
  promptScaffold: 'guided' | 'challenge';
}

export interface SingleRoundConversation extends ConversationBase {
  mode: 'single-round';
  criteria: [IntentCriterion, IntentCriterion, ...IntentCriterion[]];
  referencePrompt: string;
  assistant: AssistantTurn;
}

export interface TwoRoundConversation extends ConversationBase {
  mode: 'two-round';
  intermediate: ProjectSource;
  round1: {
    baseCriteria: [IntentCriterion, ...IntentCriterion[]];
    partialPrompt: string;
    intermediateAssistant: AssistantTurn;
  };
  round2: {
    boundaryCriteria: [IntentCriterion, ...IntentCriterion[]];
    referencePrompt: string;
    fullReferencePrompt: string;
    finalAssistant: AssistantTurn;
    fastForwardNote: string;
  };
}

export interface DiagnosticRound {
  question: string;
  criteria: [IntentCriterion, IntentCriterion, ...IntentCriterion[]];
  referencePrompt: string;
  assistant: AssistantTurn;
}

export interface DiagnosticConversation extends ConversationBase {
  mode: 'diagnostic';
  rounds: [DiagnosticRound, ...DiagnosticRound[]];
  localDeliveryChecklist?: string[];
}

export type LessonConversation =
  | SingleRoundConversation
  | TwoRoundConversation
  | DiagnosticConversation;
```

- **全库拓扑与支架精确分布**（逐课规格与剥离守卫明细以 [票据 09](issues/09-lesson-batch-classification-and-rollout-plan.md) 第 2、3 节表格为准）：
  - **`single-round`（73 课）**：常规能力增量课，满足全部 `criteria` 后挂载 `reference`。
  - **`two-round`（22 课）**：锁定 `stream-interruption`、`validate-model-fields`、`structured-answer-challenge`、`validate-sales-call`、`compare-sales-months`、`debug-sales-query`、`context-whole-turns`、`verify-context-summary`、`choose-persistent-preferences`、`budget-retrieved-memory`、`request-report-approval`、`review-report-version`、`validate-task-resume`、`end-mcp-connection`、`bound-mcp-data`、`bounded-analysis-contract`、`analysis-repair-patch`、`wait-within-retry-budget`、`share-inflight-queries`、`verify-query-fallback`、`report-allowed-part`、`evaluation-rules`。首轮若同时命中 `baseCriteria` 与全部 `boundaryCriteria`，直接挂载 `reference` 并附加 `fastForwardNote`；若仅命中 `baseCriteria`，挂载 `intermediate` 进入第二轮追问。
  - **`diagnostic`（15 课，含 9 课单轮、6 课双轮）**：锁定 `configure-openai`、`configure-deepseek`、`model-failure-evidence`（2 轮）、`bounded-analysis-errors`（2 轮）、`bounded-analysis-resources`（2 轮）、`bounded-analysis-stop`、`analysis-repair-boundaries`、`contain-hostile-analysis`、`evaluation-replay`（2 轮，启用 `evalPlanPreset: 'two-month-replay'`）、`evaluation-rating`、`evaluation-comparison`、`define-graduation-outcomes`（2 轮）、`graduate-under-failure`（2 轮，启用 `mirrorControl: true`）、`deliver-and-restart-project`（含 `localDeliveryChecklist`）、`explain-and-demonstrate-project`（含 `localDeliveryChecklist`）。
  - **`promptScaffold: 'challenge'`（22 课）**：覆盖 `S1–S8` 全部 15 节 `*-challenge` **阶段挑战**课、`debug-sales-query` 及 `S10` 全部 6 节毕业课；其余 88 课为 `'guided'`。
- **三角色文案声线规范**：全部面向**学习者**的课程文字必须经 `humanizer` 审读通读——导学与观察文案平实克制，精准保留金额分值、记录标识（`row-01`、`s5`）、预算阈值与模拟边界；`referencePrompt` / `partialPrompt` 采用自然第一人称工程指令，禁止硬编码测试样例字面量；**模拟编码助手**采用零寒暄结对工程师交接语体，紧扣代码片段说明程序确定性拦截与模型生成的职责边界。

### 7. 浏览器存储命名空间、迁移兼容与历史记录只读保护契约

所有新版学习状态与既有用户历史记录严格按以下命名空间运作，确保零覆盖、零静默丢失：

| 存储类别 | 引擎与键名 | 读写策略与迁移/保护契约 |
| --- | --- | --- |
| **按课对话阶段与对话流**（新增） | `RecordStorage`（IndexedDB `agent-lab-project-records`）<br>`agent-lab:lesson-conversations:v1` | 按 `lessonId` 记录 `{ lessonVersion, phase: 'unstarted' \| 'round-1' \| 'completed', activeSnapshot: 'starter' \| 'intermediate' \| 'reference', failedAttempts, observedStarter?, turns, updatedAt }`。`lessonVersion !== lesson.version` 时平滑重置该课为 `unstarted`；刷新页面原样恢复 `activeSnapshot`（保障 `S5` 任务恢复 `sourceDigest` 一致）；点击 `重走本课对话` 仅重置本课对话阶段。 |
| **新版三态学习进度**（新增 `v2`） | `RecordStorage`<br>`agent-lab:project-progress:v2` | 记录 `{ schema: 2, lastLessonId, completedDialogs, checks }`。首次初始化 `v2` 为空时，以只读方式从旧键 `agent-lab:project-progress:v1` 导入仍匹配当前 `lessonId` 与 `checksVersion` 的已通过 `checks` 及 `readings`（映射为 `manualRead`），绝不改写或删除 `v1` 原记录。`diagnostic` 课须同时满足全部对话轮次已完成且 `checks[id].status === 'passed'` 才派生为 `已通过验收`；2 节 `E0` 选修课不计入 `108` 课分母。 |
| **课程主线与成品体验业务账本**（沿用） | `localStorage` / `RecordStorage`：<br>• `agent-lab:project-conversations:v1:business-assistant`<br>• `agent-lab:persistent-preferences:v1`<br>• `project-course-report-ledger-v1`<br>• `agent-lab:task-checkpoints:v1`<br>• `business-assistant:project-evaluations:v1` | 课时工作区跨课共享上述主线账本；`/experience` 统一追加 `:experience` 后缀严格隔离。`业务账本` 与 `工程评测` 面板提供显式的 `新建会话 / 清空本类测试记录` 操作，不影响学习进度与历史备份。课内业务输入与模拟故障选择仅驻留当前课时组件内存。 |
| **模型真实调用凭据**（沿用） | 页面会话内存（React Context） | 遵循 [ADR 0003](../../docs/adr/0003-transient-model-credentials.md)，刷新即清空，禁止写入 `localStorage`、`IndexedDB`、日志或导出归档。 |
| **旧版跨课手写草稿、检查点与进度原文**（只读保护） | `RecordStorage` 及 `localStorage` 残留：<br>• `agent-lab:project-draft:v1:business-assistant`<br>• `['migration-original', 'agent-lab:project-draft:v1:business-assistant']`<br>• `agent-lab:project-progress:v1`<br>• `['migration-original', 'agent-lab:project-progress:v1']` | 新工作区与 `/experience` 不再挂载草稿写回 Provider。全局通过纯只读事务探测是否存在非空历史记录：仅当存在记录时，在顶栏 `<LearningRecordsModal />` 点亮暖琥珀提醒角标，提供三项纯客户端只读导出：① 使用浏览器端零依赖标准 PKZIP 构建器将 `current.project.files` 与只读 `manifest.json` 打包为真实可解压的 `legacy-personal-project-r<revision>.zip`（并支持可选调用导出接口生成可运行 `.tar` 归档）；② 原样导出含全部 `checkpoints[]` 的 `.json`；③ 当记录损坏或存在 `migration-original` 时原样导出原始字符串备份 `.json`。 |
| **64 节历史单文件旧课归档**（沿用） | `localStorage`：<br>• `agent-lab:progress:v1`<br>• `agent-lab:draft:v1:<lessonId>` | 遵循 [ADR 0008](../../docs/adr/0008-archive-legacy-course.md)，由 `/archive` 与 `/lessons/[lessonId]` 原封不动提供只读浏览与单课草稿导出。 |

### 8. 可独立验收的施工切片序列（Implementation Slices）

生产实施拆分为以下职责正交、依赖单向的施工切片。任意切片合入后，全仓必须保持 `pnpm lint`、`pnpm build`、`pnpm check:projects` 与现有阶段测试可绿：

1. **Slice S01：领域文档校准、Blueprint Studio 主题基础与轻量只读代码/Diff 引擎**（无前置依赖）
   - 完成第 1 节所列 `ADR 0002`、`ADR 0005` 状态标注与 `GLOSSARY.md` 微调。
   - 安装 `diff@9.0.0` 与 `shiki@4.6.0`（同步更新锁文件，核验 Next.js `@tailwindcss/turbopack`、`shadcn/tailwind.css` 与 Geist 字体变量映射无回归）。
   - 将 Blueprint Studio + 双角色通道 `oklch` 语义变量写入全局样式表；构建零 Worker 的 `shiki` JS 正则引擎单例、Light DOM 全文分词源码/Diff 软折行渲染器（含 `45ms/行` 可跳过揭示、`prefers-reduced-motion` 直出、`3px` 青玉左探针定位）及 `CodeAnchor` 唯一片段解析工具；将旧版归档只读片段高亮平滑切换至同一 `shiki` 单例。
2. **Slice S02：P0 对话契约过渡接缝、双速六门禁审计脚本与 3 课黄金样板**（依赖 `S01`）
   - 在课程类型定义中引入 `LessonConversation` 三拓扑、`evalPlanPreset`、`mirrorControl` 及排他联合过渡 `ProjectLesson`（兼容未迁移课时的 `blocks` 与已迁移课时的 `conversation`）；实现纯函数意图要素匹配引擎（归一化、否定词守卫、双轮直达判断与二次缺项保底）；升级知识点映射表支持从 `CodeAnchor` 派生定位。
   - 升级 `pnpm check:projects [--batch B1..B8]`（`< 3s` 静态校验门禁 1/2/3/5/6）并新增 `pnpm check:polarity [--batch B1..B8]`（QuickJS 沙箱校验门禁 4 `Red → Green` 极性）。
   - 率先完成并经 `humanizer` 定稿 3 节黄金样板课：`first-model-request`（`single-round`）、`validate-model-fields`（`two-round`，含 `<ref>-initial` 快照）、`model-failure-evidence`（`diagnostic` 双轮），确立后续并行改写基准。
3. **Slice S03：按课对话状态机、三态进度 `v2` 存储与历史草稿 PKZIP 只读备份层**（依赖 `S02`）
   - 实现基于 `RecordStorage` 的按课对话状态 Store（`agent-lab:lesson-conversations:v1`）与三态进度 Store（`agent-lab:project-progress:v2` 含 `v1` 只读初始导入）。
   - 实现历史手写草稿、`checkpoints` 与 `migration-original` 纯只读探测器、客户端零依赖真实 PKZIP `.zip` / `.json` 导出器及共享 `<LearningRecordsModal />` 弹窗。
4. **Slice S04：全局 `<AppTopRail>` 单轨壳层、首页 `/`、`/curriculum`、`/knowledge-map`、`/project` 分流与 `/archive` 桥接**（依赖 `S01`、`S03`）
   - 落地无可见顶栏根布局与 `<AppTopRail>` / `<SiteTopRail>`；实现首页首屏三拍实操工作台（新老访客分流）与五屏拓扑滚动叙事；重构全页 `/curriculum` 阶段蓝图、`/knowledge-map` 208 项零跳动检索台账、`/project` 根路径按进度 `replace` 分流及 `/archive` 顶部返回横幅。
5. **Slice S05：核心对话式课时工作区 `/project/[lessonId]` 重构**（依赖 `S01`、`S02`、`S03`）
   - 实现 `WorkspaceTopRail`（课程目录抽屉、课号面包屑、三态进度胶囊、单一 `下一课` 主焦点、环境/临时密钥弹窗）与 `40% : 60%` 可拖拽非对称双舱（对过渡期尚未迁移的模块提供只读兼容兜底，已迁移模块启用完整导学与编码对话流）。
   - 集成右上自适应文件标签/分组文件树与 Light DOM Diff 台、右下渐进一级页签沙箱控制台（`运行与轨迹` 含故障胶囊与 `mirrorControl`、`验收套件`、`业务账本`、`工程评测` 含内置基准与 `evalPlanPreset`）及 `< 900px` 三段只读阅读器。
6. **Slice S06：成品体验 `/experience` 与独立导出工程 `standalone` 共享工作台重构**（依赖 `S01`、`S03`）
   - 构建 `<BusinessAssistantWorkbench />`（左 `232px` 会话与账本导轨 + 中 `720px` 开放画布业务对话与报告/任务/分析签批工单 + 右 `428px` 定宽冷石工程透视抽屉）与双宿主适配器。
   - 重构 `/experience`（含 `< 900px` 只读视图，移除旧个人草稿入口）与 `standalone` 导出前端及 Blueprint Studio 样式表，重生成独立导出资产并通过导出与本地传输验证。
7. **Slices S07-B1 ～ S07-B8：110 课对话化脚本与 22 份初版快照八批次正交并行改写**（仅依赖 `S02`，可与 `S03–S06` 并行，且 8 个批次归属文件完全正交零冲突）：
   - **S07-B1（`S1 + E0`，11 课）**：`stage-one`（2）、`streaming`（2）、`structured`（4）、`model`（3），含 3 节 `two-round` 与 3 节 `diagnostic`。
   - **S07-B2（`S2`，15 课）**：`sales`（5）、`loop`（5）、`sales-query`（5），含 3 节 `two-round`。
   - **S07-B3（`S3`，16 课）**：`context`（4）、`context-budget`（6）、`preference`（6），含 4 节 `two-round`。
   - **S07-B4（`S4–S5`，11 课）**：`report`（5）、`task`（6），含 3 节 `two-round`。
   - **S07-B5（`S6–S7`，16 课）**：`mcp`（5）、`mcp-http`（5）、`analysis`（6），含 3 节 `two-round` 与 3 节 `diagnostic`。
   - **S07-B6（`S8-A`，17 课）**：`analysis-repair`（5）、`retry`（5）、`query-cache`（7），含 3 节 `two-round` 与 1 节 `diagnostic`。
   - **S07-B7（`S8-B`，11 课）**：`circuit`（5）、`hostile`（6），含 2 节 `two-round` 与 1 节 `diagnostic`。
   - **S07-B8（`S9–S10`，13 课）**：`evaluation`（7）、`graduation`（6），含 1 节 `two-round` 与 7 节 `diagnostic`（挂载 `evalPlanPreset`、`mirrorControl` 与 `localDeliveryChecklist`）。
8. **Slice S08：全量切流收口、移除旧双工作区/Monaco 依赖与总验收**（依赖 `S04`、`S05`、`S06` 及 `S07-B1..B8`）
   - 移除 `GuideBlock`、`referenceCode` 过渡联合分支、旧导读渲染器、旧双工作区切换/预览模块及网页端 Monaco Editor 包装器；从依赖清单与运行时预构建脚本中卸载 `monaco-editor`、`@monaco-editor/react` 及其 Worker 拷贝步骤（保留 `quickjs.wasm` 与 `exercise-worker.js`）。
   - 将 `pnpm check:projects` 与 `pnpm check:polarity` 切换为全库 110 课零豁免强制模式，将原断言 `lesson.blocks` 或双工作区的旧测试全面迁移至新对话与单轨工作区契约，完成全站总回归。

## Testing Decisions

### 1. 有效测试准则与既有测试先例

- **只验证外部可观察行为，不绑定内部实现细节**：测试通过公开导出入口、存储接口、HTTP/Worker 边界与真实浏览器 DOM 操作驱动系统，断言返回的检查状态、**执行轨迹**、持久化记录、导出包解压结构与可见界面反馈，不为内部私有组件拆分编写脆弱快照或替身。
- **沿用仓内高可信测试先例**：
  - 沙箱与阶段验收测试（既有 16 套 `accept:*` 脚本与 `project-*.test.ts`）通过真实 QuickJS 编译执行多文件 TypeScript 工程，只替换外部模型/服务传输与声明式故障注入，验证变化数据、防写死答案、资源隔离、取消清理与跨进程恢复。
  - 存储与迁移测试（既有 `project-record-storage.test.ts`、`project-progress.test.ts`）在真实保存格式与模拟损坏/并发冲突适配器上验证不静默覆盖旧记录。
  - 课程静态审计测试（既有 `check-project-types.ts` 与 `project-type-audit.test.ts`）直接遍历 `projectLessons` 校验虚拟 TypeScript 编译与版本冲突。

### 2. 四处最高层测试接缝（Testing Seams）

全仓围绕最少且最高层的四处公开接缝建立自动化验证，避免在子模块间制造冗余替身：

1. **接缝 A：课程内容与对话契约双速审计接缝（`pnpm check:projects` + `pnpm check:polarity`）**
   - 直接输入公开导出的 `projectLessons` 数组，强制执行六项门禁：
     - **门禁 1（全快照编译与版本唯一）**：110 课全部 `starter`、22 课 `intermediate` 与 110 课 `reference` 通过严格 TypeScript 类型检查与 QuickJS 打包，`(project.id, project.version)` 零冲突。
     - **门禁 2（代码锚点与关联文件零断链）**：所有 `CodeAnchor` 与 `relatedFiles` 存在于目标 `ProjectSource.files`，且 `snippet`（及 `endSnippet`）在文件内**精确唯一命中**。
     - **门禁 3（拓扑与源码摘要极性一致）**：`single-round` 与 `two-round` 各阶段快照两两 `sourceDigest` 不同且 Diff 非空；`diagnostic` 的 `starter` 与 `reference` `sourceDigest` 完全一致。
     - **门禁 4（`Red → Green` 沙箱验收极性）**：95 节有源码变更课的 `starter` 与 22 节 `two-round` 课的 `intermediate` 在 `runProjectChecks` 下必现至少 1 项 `Red`；全部 110 课的 `reference` 100% 为 `Green`。
     - **门禁 5（意图匹配规则确定性自测）**：空白输入与无关短句 0 命中；`referencePrompt` 与 `fullReferencePrompt` 100% 命中对应要素；`partialPrompt` 100% 命中 `baseCriteria` 且 0 命中 `boundaryCriteria`；紧邻否定前缀的反例（`allowNegated` 除外）不误判命中。
     - **门禁 6（历史残留词与 AI 套话扫描）**：全量扫描 110 课文本字段，硬性拦截旧双工作区/手改指令词（`工程检查点`、`代码检查点`、`个人工程`、`我的工程`、`本课示例`、`草稿保存`、`补入本课提供的文件`、`不用参考 main 覆盖`、`阅读标记由你自己决定`）以及破折号连接符与 Chatbot 寒暄套话（`好问题`、`太棒了`、`你完全正确`、`希望这对你有帮助`、`接下来让我们`）。
2. **接缝 B：对话状态机、三态进度 `v2` 与历史备份存储接缝（`RecordStorage` 公开 Store 边界）**
   - 覆盖单轮/两轮踩坑/两轮首轮写全直达/诊断课双条件通关状态流转、连续 2 次缺项保底解锁、`lessonVersion` 递增平滑重置、跨刷新恢复 `activeSnapshot` 保持 `S5` 任务 `sourceDigest` 连续性、`v1 → v2` 进度非破坏性只读导入，以及旧版手写草稿/检查点/损坏原文的零写入探测与客户端 PKZIP `.zip` 真实解压校验。
3. **接缝 C：业务助理沙箱执行、内置基准评测与独立包交付接缝（`executeProject` / `runProjectChecks` / `runProjectEvaluation` / `createProjectArchive`）**
   - 验证 `mirrorControl`（`backup: null`）与 `evalPlanPreset`（`two-month-replay` 冻结计划）在不改动工程源码摘要的前提下驱动对应实验行为；验证内置评测基准（`evaluationBaseline` / `starter` / `stage-reference`）双版本对比准确；验证导出的 `my-business-assistant.tar` 在独立目录解压后可通过 `node verify.mjs` 与 `127.0.0.1:4102` HTTP 传输回归。
4. **接缝 D：真实浏览器多视口端到端交互接缝（浏览器验收脚本驱动生产/开发服务）**
   - 在桌面端（`1440×900` 明暗双主题）、窄屏（`390×844`）与 `prefers-reduced-motion` 下实测：跨路由 `48px` `<AppTopRail>` 零双顶栏与零跳动、首页三拍实操台与新老访客分流、`/project` 根路径重定向、`/curriculum` 与 `/knowledge-map` 筛选搜索零横向跳动、`/project/[lessonId]` 完整 `Red → Prompt → Diff 揭示与青玉探针联动 → Green → 下一课` 闭环、`/experience` 与 `standalone` 四处宿主差异及签批脉冲、以及 `<LearningRecordsModal />` 历史草稿只读导出与 `/archive` 访问。

### 3. 施工切片验证矩阵

| 施工切片 | 必跑静态与单元验证 | 必跑沙箱 / 阶段 / 浏览器验收 |
| --- | --- | --- |
| **S01** 主题与轻量 Diff/高亮基础设施 | `pnpm lint`、`pnpm build`、Light DOM Diff 分词与 `CodeAnchor` 单元测试 | 浏览器核查明暗双主题 `oklch` 对比度、`390px` 软折行零横向溢出与 `/lessons/0.1` 归档高亮正常 |
| **S02** P0 过渡契约、六门禁与 3 课样板 | `pnpm lint`、`pnpm build`、`pnpm check:projects --batch B1`（样板范围）、意图匹配自测单测 | `pnpm check:polarity`（3 课黄金样板 `Red → Green` 实跑全过） |
| **S03** 对话/进度 `v2` 存储与历史备份 | `pnpm lint`、`pnpm build`、对话状态机与 `v2` 进度单测、PKZIP 字节流真实解压单测 | 注入真实 `v1` 草稿/检查点/`migration-original` 夹具验证零写入探测与 `.zip` / `.json` 下载 |
| **S04** 全局单轨壳层与外围入口页 | `pnpm lint`、`pnpm build`、目录与 208 项知识点映射派生单测 | 浏览器验收 `/`、`/curriculum`、`/knowledge-map`、`/project` 分流与 `/archive` 桌面/窄屏/深浅色交互 |
| **S05** 核心对话式课时工作区 | `pnpm lint`、`pnpm build`、`pnpm check:projects` | 浏览器端到端跑通 `S1` 单轮课、`S2` 两轮课（含踩坑与写全双路径）、`S9` 40+ 文件与评测课及 `< 900px` 只读模式 |
| **S06** `/experience` 与 `standalone` 工作台 | `pnpm prepare:export`、`pnpm lint`、`pnpm build`、体验区与独立传输单测 | `pnpm accept:export` + 浏览器实测 `/experience`（默认展开透视、沙箱回执）与本地 `standalone`（默认收起透视、磁盘确认回执） |
| **S07-B1 ～ B8** 110 课八批次内容改写 | 每批必跑 `pnpm check:projects --batch Bn`、`pnpm lint`、本批 `humanizer` 通读复核 | 每批必跑 `pnpm check:polarity --batch Bn` 及票据 09 第 4.1 节列出的本阶段 `pnpm accept:*` / 专项测试 |
| **S08** 全量切流收口与旧依赖清理 | `pnpm lint`、`pnpm build`、`pnpm test`、`pnpm check:projects`（110 课零豁免）、`pnpm check:lessons` | `pnpm check:polarity`（110 课全量）+ 全部 16 套 `pnpm accept:*` + `pnpm accept:course` + 全站浏览器多视口总验收 |

## Out of Scope

- **旧版只读归档界面对话化改造（`/archive` 与 `/lessons/[lessonId]`）**：遵循 [ADR 0008](../../docs/adr/0008-archive-legacy-course.md) 保持 64 节历史单文件旧课与单课草稿的只读归档定位，仅切换共享只读语法高亮器与基础主题变量并补充返回新版目录入口，不改造为对话式流程。
- **移动端（`< 900px`）在线沙箱执行与代码编辑**：窄屏聚焦舒适阅读、对话步骤回看与只读源码/Diff 分段浏览，不在手机浏览器内运行 QuickJS 沙箱或验收套件。
- **接入外部真实大模型充当编码助手**：教学层**模拟编码助手**固定为本地确定性意图匹配与预设快照揭示，不接入外部 Coding LLM、实时代码生成代理或对应计费与密钥机制。
- **网页端自由手写多文件编辑器维护**：不再在网页工作区内维护可自由手改的代码编辑器或跨课个人草稿合并；个性化自由改码统一通过下载独立**成品工程**在本地 IDE 完成。
- **Web 聊天界面本身的工程实现教学与其他 Agent 形态新课开发**：遵循 [ADR 0004](../../docs/adr/0004-project-led-course.md)，主线专注**业务助理 Agent** 核心能力构建，Web 壳层教学、完整 coding agent 及 `E1–E10` 未上线选修实现归属后续独立规划。

## Further Notes

- **前线决策票据与定稿资产索引**：
  - 地图总览：[对话式构建 Agent：UI、交互与课程体验重设计](map.md)
  - 调研与领域/内容决策：[01: 对话式编码工作台与多文件代码 Diff 展示方案调研](issues/01-conversational-code-workbench-research.md)（分支 `research/conversational-code-workbench`）、[02: 开发提示词交互机制与模拟编码助手对话模型](issues/02-mock-coding-conversation-mechanics.md)、[03: 代码演进审阅、沙箱运行与跨课学习状态规则](issues/03-code-review-sandbox-and-progression.md)、[07: 108 课对话化脚本数据模型与内容改造规范](issues/07-lesson-conversational-schema-and-migration.md)、[09: 110 课对话化分批改写清单、两轮课选型与验收校准方案](issues/09-lesson-batch-classification-and-rollout-plan.md)、[10: 最终重设计规格（spec.md）收束与实施切片交接](issues/10-final-redesign-spec-and-handoff.md)
  - 视觉与交互定稿原型：[04: 视觉北极星与三套首屏风格方向探索](issues/04-visual-direction-and-hero-exploration.md)（分支 `prototype/04-blueprint-studio`，[design-brief.md](design-brief.md)）、[05: 核心对话式课时工作区交互原型](issues/05-conversational-workspace-prototype.md)（分支 `prototype/05-conversational-workspace`，[workspace-brief.md](prototypes/05-conversational-workspace/workspace-brief.md)）、[06: 成品体验与独立导出工程的业务助理界面重设计](issues/06-business-assistant-product-ui-prototype.md)（分支 `prototype/06-business-assistant-ui`，[assistant-ui-brief.md](prototypes/06-business-assistant-ui/assistant-ui-brief.md)）、[08: 全站入口页、课程目录与全局导航动线原型](issues/08-site-shell-and-entry-pages-prototype.md)（分支 `prototype/08-site-shell-and-entry-pages`，[site-shell-brief.md](prototypes/08-site-shell-and-entry-pages/site-shell-brief.md)）
- **工程与构建护栏**：
  - 本仓使用 Next.js 16 + React 19 + Tailwind CSS v4 + Base UI（`shadcn`），施工任何路由或组件前须先核查 `node_modules/next/dist/docs/` 对应版本文档、保留 `next.config.ts` 中 `@tailwindcss/turbopack` 与全局样式表对 `shadcn/tailwind.css` 的引用，并使用 `package.json` 声明的 `pnpm` 版本管理依赖。
  - 工作树中若存在规划前遗留的未提交旧双工作区实验改动，进入 `S01` 施工前应先核对并妥善归档或清理，避免将废弃的预览路由改动混入新切片。
