---
name: Agent Lab
description: 中文 Agent 开发课程：每课一段能直接运行的 TypeScript 小代码，照着灰色占位代码敲，提交后看检查结果和执行轨迹。
colors:
  lab-teal: "oklch(0.462 0.077 191.2)"
  lab-teal-soft: "oklch(0.953 0.016 192.1)"
  lab-teal-soft-ink: "oklch(0.374 0.062 191.7)"
  builder-indigo: "oklch(0.466 0.200 267.1)"
  builder-indigo-soft: "oklch(0.957 0.021 274.0)"
  agent-green: "oklch(0.460 0.093 166.1)"
  agent-green-soft: "oklch(0.956 0.019 167.9)"
  reminder-amber: "oklch(0.468 0.118 51.9)"
  reminder-amber-soft: "oklch(0.972 0.023 75.9)"
  error-red: "oklch(0.515 0.195 27.3)"
  panel-white: "oklch(1 0 0)"
  canvas: "oklch(0.978 0.004 240)"
  code-surface: "oklch(0.968 0.006 245)"
  muted-surface: "oklch(0.953 0.008 245)"
  hairline: "oklch(0.908 0.011 245)"
  ink: "oklch(0.206 0.019 252.1)"
  secondary-ink: "oklch(0.497 0.034 253.2)"
  lab-teal-dark: "oklch(0.750 0.110 190.6)"
  panel-dark: "oklch(0.205 0.015 242)"
  canvas-dark: "oklch(0.168 0.012 240)"
  hairline-dark: "oklch(0.305 0.020 242)"
  ink-dark: "oklch(0.956 0.010 252.8)"
  secondary-ink-dark: "oklch(0.690 0.036 255.3)"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "44px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.025em"
  title-sm:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.75
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.625
  ui:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.25
  small:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.625
  code:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "5px"
  md: "7px"
  lg: "8px"
  xl: "10px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "48px"
  section: "80px"
components:
  button-primary:
    backgroundColor: "{colors.lab-teal}"
    textColor: "{colors.panel-white}"
    typography: "{typography.ui}"
    rounded: "{rounded.lg}"
    height: "32px"
    padding: "0 10px"
  button-primary-hover:
    backgroundColor: "oklch(0.462 0.077 191.2 / 0.8)"
  button-outline:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.lg}"
    height: "32px"
    padding: "0 10px"
  button-outline-hover:
    backgroundColor: "{colors.muted-surface}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.lg}"
    height: "32px"
    padding: "0 10px"
  button-ghost-hover:
    backgroundColor: "{colors.muted-surface}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    height: "32px"
    padding: "4px 10px"
  card:
    backgroundColor: "{colors.panel-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "20px"
  code-panel:
    backgroundColor: "{colors.code-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.xl}"
    padding: "12px 16px"
  pending-line:
    backgroundColor: "{colors.lab-teal-soft}"
    textColor: "{colors.secondary-ink}"
    typography: "{typography.code}"
  goal-callout:
    backgroundColor: "{colors.lab-teal-soft}"
    textColor: "{colors.lab-teal-soft-ink}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  trace-badge-model:
    backgroundColor: "{colors.builder-indigo-soft}"
    textColor: "{colors.builder-indigo}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  trace-badge-tool:
    backgroundColor: "{colors.agent-green-soft}"
    textColor: "{colors.agent-green}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.panel-white}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
---

# Design System: Agent Lab

## Overview

**Creative North Star: "实验记录本"（The Lab Notebook）**

Agent Lab 的界面是一本摊开的实验记录本：每一次运行都留下记录，每一步都能翻回去复查。代码、执行轨迹和检查结果是本子上的正文，界面本身只负责画好格线、编好页码，不和正文抢注意力。气质是克制、精确、手把手：像一位耐心的工程师坐在旁边，指着要写的那一行，告诉你哪个字符敲错了。

画面以冷调的中性灰为底，白色面板放在浅灰蓝画布上，层次靠细边框和两种底色区分，几乎没有阴影。颜色集中在内容里：实验室青标出"现在该做什么"，靛、绿、琥珀三种角色色只用来区分模型请求、工具调用和提醒。字体只有 Geist 和 Geist Mono 两种，Sans 负责说明，Mono 负责记录。组件紧凑利落，按下去有明确的反馈。

系统默认跟随操作系统的深浅色设置，两套主题使用同一组语义变量。

**Key Characteristics:**
- 平面为主，层次靠细边框（hairline）和画布/面板两种底色
- 一种主色（实验室青）只标记当前的操作或正在写的位置
- 靛、绿、琥珀是角色色，不是装饰色
- Geist 写说明，Geist Mono 写代码、课号、文件名、快捷键和计数
- 紧凑的工具尺寸：按钮和输入框高 32px，圆角 8px
- 灰色占位代码行（ghost line）是全站最有辨识度的元素

## Colors

一套冷灰蓝中性色加一种深青色主色，另有三种只表示角色和状态的辅助色。所有颜色以 OKLCH 定义在 `src/app/globals.css` 的语义变量里，深色模式在同名变量下重新赋值。

### Primary
- **实验室青 Lab Teal**（`lab-teal`，深色模式为 `lab-teal-dark`）：主按钮、选中的标签页下划线、进度条、当前课时圆点、占位行的行号、焦点环。它出现的地方就是学习者下一步要操作的地方。
- **实验室青浅底**（`lab-teal-soft`）与**浅底文字**（`lab-teal-soft-ink`）：灰色占位行的底色、课时目标提示条、选中的选项。

### Secondary
- **编写者靛 Builder Indigo**（`builder-indigo` / `builder-indigo-soft`）：代码高亮里的关键字，执行轨迹里"模型"那一轮的标签。

### Tertiary
- **Agent 绿 Agent Green**（`agent-green` / `agent-green-soft`）：代码高亮里的字符串、执行轨迹里"工具"那一步、已通过的检查和课时、敲完的占位行行号、轨迹里比上一轮新加的 input。
- **提醒琥珀 Reminder Amber**（`reminder-amber` / `reminder-amber-soft`）：代码高亮里的数字、起点代码里 `TODO` 所在行的底色、"和你猜的不一样"这类提醒。

### Neutral
- **面板白**（`panel-white`，深色 `panel-dark`）：页面主背景、卡片、编辑器和弹层。
- **画布灰蓝**（`canvas`，深色 `canvas-dark`）：交替的页面区块、文件栏和面板标题栏的底色。
- **代码底**（`code-surface`）：代码块和展开的轨迹详情，常以 60% 透明度叠在面板上。
- **浅灰面**（`muted-surface`）：行内 `code`、悬停底色、次要按钮。
- **细线**（`hairline`，深色 `hairline-dark`）：所有边框和分隔线。
- **墨色**（`ink`，深色 `ink-dark`）：正文和标题。
- **次级墨色**（`secondary-ink`，深色 `secondary-ink-dark`）：说明文字、元信息、未选中的标签；占位代码的灰字使用它的 55% 透明度。
- **错误红**（`error-red`）：敲错的字符（加波浪下划线）、未通过的检查、出错的行号。

### Named Rules
**The One Ink Rule.** 实验室青只标记一件事：学习者此刻能操作的主按钮、当前选中项，或者正在写的那几行。一屏里它占的面积很小，看到它就知道该往哪里点。

**The Role Color Rule.** 靛、绿、琥珀、红各自代表固定的角色或状态（模型请求、工具与通过、提醒、错误），在代码高亮、轨迹和检查里保持同一含义，不拿来做装饰或区分无关的类别。

**The Neutral Surface Rule.** 背景、面板、边框和文字都从同一组冷灰蓝中性色里取，颜色留给内容。

## Typography

**Display Font:** Geist（回退 ui-sans-serif, system-ui）
**Body Font:** Geist（回退 ui-sans-serif, system-ui）
**Label/Mono Font:** Geist Mono（回退 ui-monospace, SFMono-Regular）

**Character:** 一种无衬线负责说明，一种等宽负责记录。两者同属 Geist 家族，并排出现时字面和节奏一致，像记录本上同一支笔写的正文和数据。

### Hierarchy
- **Display**（600，44px，窄屏 32px，行高 1.2，字距 -0.025em）：首页首屏标题，每页最多一处。课程介绍页标题用 40px。
- **Headline**（600，28px，窄屏 24px，行高 1.375）：首页和介绍页的区块标题。
- **Title**（600，22px，行高 1.375）：课时页的课时标题；卡片标题用 20px。
- **Title Small**（600，15px，行高 1.75）：章节名、常见问题的问题、步骤标题（16px）。
- **Body**（400，14px，行高 1.625）：课文和大部分界面文字。首页段落放大到 15px，宽度控制在约 36em 以内。
- **Small**（400，13px）：目录行、元信息、说明文字。
- **Code**（Geist Mono 400，12.5px，行高 20px）：编辑器和代码块；轨迹里的 JSON 用 11.5px。
- **Label**（Geist Mono 400，11～12px）：课号、快捷键、文件名、计数、标签页上的小字。

### Named Rules
**The Two Voices Rule.** Geist 说话，Geist Mono 记录。代码、课号（0.1、E3）、文件名、快捷键、数字计数一律用 Mono；说明、按钮和标题一律用 Sans。

**The Weight Ceiling Rule.** 字重只用 400、500、600。层级靠字号和颜色拉开，不靠加粗。

## Layout

- **课时页（工作区）**：占满整个视口（`100dvh`），顶栏高 52px。左边是课文，默认占 40%；右边上方是编辑器，中间一条操作栏，下方是结果区，默认占 36%。左右和上下的分隔都可以拖动调整。窄屏时课文、编辑器和结果区自上而下排列。
- **目录页**：单列，最大宽度 768px，左右留白 16px（sm 以上 24px），课时行高约 40px。
- **首页和课程介绍页**：内容最大宽度 1152px，左右留白 16/24px。区块上下留白 80px，相邻区块在面板白和画布灰蓝之间交替，以一条细线分隔。首屏和展示区在 lg（1024px）以上分成约 5:6 的左右两栏，以下单列堆叠。顶栏高 56px，吸顶，背景为面板白 90% 加背景模糊。
- **间距节奏**：以 4px 为基本单位。组内间距小于组间距：标签与标题之间 8px，标题与说明之间 16px，区块标题与内容之间 48px。
- **断点**：沿用 Tailwind 默认值，sm 640px、md 768px、lg 1024px、xl 1280px。

## Elevation & Depth

系统以平面为主。深度靠两种底色（画布灰蓝和面板白）以及一像素细线表达：卡片、编辑器、轨迹和弹层都用细边框或 `ring-1`，不用阴影。弹窗的遮罩是 10% 黑色加轻微背景模糊。

### Shadow Vocabulary
- **展示浮起**（`box-shadow: 0 1px 2px rgb(0 0 0 / 0.04), 0 12px 32px -12px rgb(0 0 0 / 0.18)`）：只用于首页首屏的产品画面（编辑器示意）。

### Named Rules
**The One Exhibit Rule.** 一页最多一个展示用的产品画面可以浮起；其余所有面板、卡片和弹层都靠细边框和底色分层。

## Shapes

小而统一的圆角，加一像素细线。基准圆角 8px（`--radius: 0.5rem`），按比例派生：

- **5px**（sm）：轨迹标签、徽标这类小元素。
- **7px**（md）：提示气泡、目标提示条、行内代码。
- **8px**（lg）：按钮、输入框、目录列表。
- **10px**（xl）：卡片、编辑器外框、轨迹面板、弹窗。
- **全圆**（full）：课时进度圆点、单选选项。

嵌套时内层圆角不大于外层。课时目标提示条只有右侧圆角，左边是一条 3px 的实验室青竖线，像记录本页边的批注线。

## Components

组件的手感是利落、确定，按下去有反馈：尺寸紧凑，状态变化快且明确。

### Buttons
- **Shape:** 8px 圆角，高 32px（另有 24/28/36px 尺寸），左右内边距 10px，图标 16px，图标与文字间距 6px。
- **Primary:** 实验室青底、白字，14px/500。每个区域最多一个，例如"提交""从第一课开始"。
- **Hover / Focus:** 悬停时底色降到 80%；按下时整体下移 1px；键盘焦点显示 3px 的半透明实验室青焦点环。禁用时透明度 50%。
- **Outline:** 面板白底加细线边框，悬停换成浅灰面，用于"运行""课程目录"等次要操作。
- **Ghost:** 无底无边，悬停显示浅灰面，用于同一行里的第三级操作，如"运行起点代码""格式化""课程介绍"。
- **快捷键：** 跟在按钮文字后面，用 11px Mono、70% 透明度显示，例如 ⌘↵、⌘⇧↵。

### Cards / Containers
- **Corner Style:** 10px。
- **Background:** 面板白；放在画布灰蓝区块里时与底色形成层次。
- **Shadow Strategy:** 无阴影，见 Elevation & Depth。
- **Border:** 一像素细线；列表型卡片内部用细线分隔每一行。
- **Internal Padding:** 20～24px；列表行 10～20px。
- **占位卡片：** 用虚线边框表示"还没有内容的位置"，例如首页课程列表末尾的"下一门课"和选修章节。

### Inputs / Fields
- **Style:** 高 32px，8px 圆角，细线边框，透明背景（深色模式下为 30% 的输入底色），14px 文字。
- **Focus:** 边框变为实验室青，并加 3px 半透明焦点环。
- **Error / Disabled:** 出错时边框和焦点环变为错误红；禁用时透明度 50%。

### Navigation
- **站点顶栏：** 左边是文字标志"Agent Lab"（Geist 600，字距收紧），接着是 14px 次级墨色的锚点链接，悬停变墨色；右边是一个 Outline 按钮。窄屏时隐藏锚点链接。
- **课时页顶栏：** 高 52px，左边是标志和"章节 / 课时"路径，中间是一排进度圆点（已通过为 Agent 绿，当前课时为放大的实验室青圆点加外描边），右边是操作入口。
- **标签页：** 结果区的"输出 / 轨迹 / 检查"使用 14px 文字，选中项显示 2px 实验室青下划线，未选中为次级墨色。

### Ghost-Line Editor（签名组件）
编辑器是全站的核心画面。要学习者输入的行显示为灰色占位代码：整行铺实验室青浅底，行号是实验室青。敲对的字符恢复正常的语法颜色；敲错的字符变成错误红，加波浪下划线，行号也变红；一行敲完后底色消失，行号变成 Agent 绿。代码使用 Geist Mono 12.5px、行高 20px；行号右对齐，颜色为次级墨色的 60%。文件栏用画布灰蓝底，显示文件名、"照着灰色代码敲 · 已完成 / 总行数"和一条细进度条。

### Trace Rows（签名组件）
执行轨迹按顺序一行一条：左边是小圆角标签（模型请求用编写者靛的浅底和文字，工具调用用 Agent 绿），中间是一句话摘要，例如"input 3 项 +2 → 回复文字"，右边是展开箭头。展开后在代码底上列出完整的 input，比上一轮新增的项加 2px Agent 绿左边线和浅绿底，并标上 +。

### Check List
提交结果逐条列出：通过的条目用 Agent 绿对勾；第一条失败用错误红叉，下面用 Mono 小字在浅红底上写出实际值；之后的条目变灰，并注明"先解决上面那条"。

### Tooltip
墨色底、面板白字，12px，7px 圆角，带小箭头，出现时淡入并从 95% 放大。

## Do's and Don'ts

### Do:
- **Do** 所有颜色都用 `src/app/globals.css` 里的语义变量（`bg-primary`、`text-muted-foreground`、`border-border` 等），保证深浅两套主题自动跟随。
- **Do** 代码、课号、文件名、快捷键和计数使用 Geist Mono，其余使用 Geist。
- **Do** 用一像素细线和画布/面板两种底色区分层次；一页最多一处 `0 12px 32px -12px` 的展示阴影。
- **Do** 页面上的产品示意直接取自真实课时的代码、轨迹和检查信息（例如 1.3 课），不编造数据。
- **Do** 交互状态保持利落：悬停只换底色或文字颜色，按下下移 1px，焦点显示 3px 半透明焦点环。
- **Do** 基础组件优先复用 `src/components/ui`（基于 Base UI 的 shadcn），图标使用 Lucide 的 16px 线性图标。

### Don't:
- **Don't** 给卡片、列表或弹层加阴影来制造层次。
- **Don't** 把编写者靛、Agent 绿、提醒琥珀当装饰色使用，或者让它们表示与角色、状态无关的分类。
- **Don't** 使用 700 及以上的字重。
- **Don't** 使用渐变、发光或彩色阴影；整套系统没有这些元素。
- **Don't** 加经验值、徽章、连胜、排行榜这类游戏化元素；进度只用通过标记和进度圆点表示。
- **Don't** 用 emoji 当图标或装饰。
