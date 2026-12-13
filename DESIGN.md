---
name: Agent Lab
description: 中文 Agent 开发课程：每课一段能直接运行的 TypeScript 小代码，照着灰色占位代码敲，提交后看检查结果和执行轨迹。
colors:
  link-blue: "#1a4be0"
  link-blue-soft: "#e8eefc"
  link-blue-soft-ink: "#1238ad"
  agent-green: "#1f7a4d"
  agent-green-soft: "#e5f2ea"
  reminder-amber: "#8a5a00"
  reminder-amber-soft: "#fbf2dd"
  error-red: "#c0352b"
  code-fn-teal: "#0b6b8a"
  paper: "#ffffff"
  canvas: "#f4f4f4"
  hover-fill: "#f0f0f0"
  code-surface: "#f7f7f7"
  hairline: "#e3e3e3"
  input-line: "#d6d6d6"
  ink: "#111111"
  muted-ink: "#6b6b6b"
  inverse-surface: "#1e1e1e"
  inverse-muted: "#9a9a9a"
  sand-ground: "#d9ccb7"
  sand-surface: "#e9e0d2"
  sand-ink: "#2a2622"
  cornflower: "#5ab9fc"
  cornflower-soft: "#12263a"
  cornflower-soft-ink: "#9dd5ff"
  agent-green-dark: "#5fd3a0"
  agent-green-soft-dark: "#10281e"
  reminder-amber-dark: "#f2c46b"
  reminder-amber-soft-dark: "#2a2211"
  error-red-dark: "#ff7b6e"
  code-fn-dark: "#6cc9dc"
  night: "#0a0d14"
  night-panel: "#10141d"
  night-card: "#131824"
  night-popover: "#161b27"
  night-code: "#0d1118"
  night-raised: "#1b2130"
  night-hairline: "#242b3a"
  night-input: "#2d3546"
  night-ink: "#e9edf3"
  night-muted: "#8891a1"
typography:
  display:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "clamp(38px, 3.24vw + 25.4px, 72px)"
    fontWeight: 500
    lineHeight: 1.04
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "clamp(30px, 1.72vw + 23.3px, 48px)"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  card-title:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  app-body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  small:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
  code:
    fontFamily: "DM Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "20px"
  mono-label:
    fontFamily: "DM Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "11px"
    fontWeight: 400
rounded:
  app-sm: "2.5px"
  app-md: "3.5px"
  app-lg: "4px"
  app-xl: "5px"
  btn: "4px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  full: "9999px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
  s-8: "64px"
  s-9: "96px"
  s-10: "128px"
components:
  button-primary:
    backgroundColor: "{colors.link-blue}"
    textColor: "{colors.paper}"
    typography: "{typography.body}"
    rounded: "{rounded.btn}"
    height: "44px"
    padding: "0 24px"
  button-primary-hover:
    backgroundColor: "color-mix(in oklab, #1a4be0 86%, #111111)"
  button-secondary-link:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    height: "44px"
    padding: "0 8px"
  button-closing:
    backgroundColor: "{colors.link-blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.btn}"
    height: "clamp(64px, 3vw + 40px, 88px)"
    padding: "0 48px"
  app-button-primary:
    backgroundColor: "{colors.link-blue}"
    textColor: "{colors.paper}"
    typography: "{typography.app-body}"
    rounded: "{rounded.app-lg}"
    height: "32px"
    padding: "0 10px"
  app-button-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.app-body}"
    rounded: "{rounded.app-lg}"
    height: "32px"
    padding: "0 10px"
  app-button-outline-hover:
    backgroundColor: "{colors.canvas}"
  app-button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.app-lg}"
    height: "32px"
    padding: "0 10px"
  app-input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.app-lg}"
    height: "32px"
    padding: "4px 10px"
  lit-frame:
    backgroundColor: "{colors.sand-ground}"
    rounded: "{rounded.lg}"
  ui-fragment:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
  code-editor:
    backgroundColor: "{colors.code-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
  pending-line:
    backgroundColor: "{colors.link-blue-soft}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.code}"
  goal-callout:
    backgroundColor: "{colors.link-blue-soft}"
    textColor: "{colors.link-blue-soft-ink}"
    rounded: "{rounded.app-md}"
    padding: "8px 12px"
  hint-callout:
    backgroundColor: "{colors.reminder-amber-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.app-md}"
    padding: "8px 12px"
  done-card:
    backgroundColor: "{colors.agent-green-soft}"
    textColor: "{colors.agent-green}"
    rounded: "{rounded.app-lg}"
    padding: "14px 16px"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.app-md}"
    padding: "6px 12px"
---

# Design System: Agent Lab

## Overview

**Creative North Star: "实验记录本"（The Lab Notebook）**

Agent Lab 仍然是一本摊开的实验记录本：每次运行留下记录，每一步都能翻回去复查。系统分两层，共用一套配色。展示页（`/` 和 `/courses/build-agent`）是记录本的封面和展台：白纸、墨黑大字、一种链接蓝，真实的课时界面被放在沙色的光照画框里展出，像摆在实验台上的样本。应用页（`/learn` 目录和 `/learn/<id>` 课时页）是记录本的内页：紧凑、平整，代码、执行轨迹和检查结果是正文，界面只画格线。

展示页基于 design-taste-frontend 套件（`public/assets/`，原样复制，不改动；页面没有用到的 `effects/` 特效库未收录，需要时从技能目录拷回），发牌结果记录在 `.taste-skill/`：software 类型，collage 首屏，white-link-blue 配色（深色为 blue-black-cornflower），Figtree 搭 DM Mono，直角，arrow 按钮，arc 标志，nav-centre 顶栏，footer-statement 页脚，close-type 收尾，dark-band 节奏，sand 光照底。页面样式在 `public/site.css`。应用页用 Tailwind v4 加基于 Base UI 的 shadcn，语义变量在 `src/app/globals.css`。

两层都默认跟随系统深浅色。深色时纸面变成蓝黑，链接蓝换成矢车菊蓝；光照画框里的界面片段始终保持浅色。

**Key Characteristics:**
- 一套中性色加一种链接蓝；绿、琥珀、红只表示角色和状态
- Figtree 写说明，DM Mono 写代码、课号、文件名、快捷键和计数；标题字重 500
- 直角体系：应用侧基准圆角 4px，展示页按钮 4px、画框 8px
- 展示页一屏一节，深色反色带（#trace）打断白纸节奏
- 真实课时界面放在沙色光照画框里，只有这些界面片段带阴影
- 灰色占位代码行是两层共有的签名元素

## Colors

白纸、墨黑和一种链接蓝，另有三种角色色。浅色值来自 white-link-blue，深色值来自 blue-black-cornflower；应用侧在 `globals.css` 里以十六进制定义，深色写在 `prefers-color-scheme` 和 `[data-theme=dark]` 下；展示页在 `site.css` 的 `--p-*` 里。

### Primary
- **链接蓝 Link Blue**（`link-blue` #1a4be0，深色 `cornflower` #5ab9fc）：展示页的主按钮、标志、焦点环、章节序号；应用侧的 `--primary`、`--ring`，也就是主按钮、当前课时圆点、占位行行号、代码关键字。编写者角色（`--role-builder`）用的就是它。
- **链接蓝浅底**（`link-blue-soft` #e8eefc / 深色 #12263a）与**浅底文字**（`link-blue-soft-ink` #1238ad / 深色 #9dd5ff）：占位行底色、课时目标提示条、选中的选项、轨迹里新加的 input。

### Secondary
- **Agent 绿**（`agent-green` #1f7a4d / 深色 #5fd3a0，浅底 #e5f2ea / #10281e）：Agent 角色、字符串、通过的检查和课时、敲完的占位行行号、"通过了"卡片、进度条。

### Tertiary
- **提醒琥珀**（`reminder-amber` #8a5a00 / 深色 #f2c46b，浅底 #fbf2dd / #2a2211）：数字、`TODO` 所在行、提示卡、"和你猜的不一样"。
- **函数青**（`code-fn-teal` #0b6b8a / 深色 #6cc9dc，`--code-fn`）：代码里的函数名。

### Neutral
- **纸白**（`paper` #ffffff）：页面和面板底色；深色时应用面板为 `night-panel` #10141d，展示页为 `night` #0a0d14。
- **画布灰**（`canvas` #f4f4f4）：应用侧的 `--bg-canvas`、`--muted`、`--secondary`；展示页的 `--p-surface`。深色为 `night` 和 `night-raised` #1b2130。
- **代码底**（`code-surface` #f7f7f7，深色 #0d1118）：编辑器和 JSON 块，常以 60% 叠在面板上。
- **细线**（`hairline` #e3e3e3，深色 #242b3a）与**输入框线**（`input-line` #d6d6d6，深色 #2d3546）。展示页的线由墨色按 11%/20% 混出。
- **墨色**（`ink` #111111，深色 #e9edf3）与**次级墨色**（`muted-ink` #6b6b6b，深色 #8891a1）。占位代码的灰字是次级墨色的 55%。
- **反色带**（`inverse-surface` #1e1e1e、`inverse-muted` #9a9a9a，底为墨色 #111111）：#trace 一节。深色页上反色带取高一级的 `night-card` #131824，不翻成白底。
- **沙色光照底**（`sand-ground` #d9ccb7、`sand-surface` #e9e0d2、`sand-ink` #2a2622）：放课时界面的画框。
- **错误红**（`error-red` #c0352b，深色 #ff7b6e）：敲错的字符、未通过的检查、运行出错。

### Named Rules
**The One Ink Rule.** 链接蓝只标记能操作或正在写的地方：主按钮、当前选中项、占位行。一屏里它占的面积很小。

**The Role Color Rule.** 蓝是编写者，绿是 Agent 与通过，琥珀是提醒，红是错误。代码高亮里关键字用蓝、字符串用绿、数字用琥珀、函数名用 `--code-fn`，两层保持同一含义，不拿来做装饰。

**The Lit Fragment Rule.** 沙色画框里的界面片段固定用浅色（`.frame--lit` 把片段颜色钉在 #ffffff / #f4f4f4 / #111111 / #1a4be0），深色页上也一样。

## Typography

**Display Font:** Figtree（回退 system-ui）
**Body Font:** Figtree（回退 system-ui）
**Label/Mono Font:** DM Mono 400/500（回退 ui-monospace, SFMono-Regular, Menlo）

**Character:** 一种圆润的几何无衬线负责说明，一种等宽负责记录。标题统一 500，字距收紧到 -0.025em。

### Hierarchy
- **Display**（500，`clamp(38px, 3.24vw + 25.4px, 72px)`，行高 1.04）：展示页首屏标题，每页一处。
- **Headline**（500，`clamp(30px, 1.72vw + 23.3px, 48px)`，行高 1.1）：展示页区块标题；后半句可用次级墨色接在同一行。
- **Title**（500，24px，≥1024px 为 28px，行高 1.2）：展示页 h3。应用侧课时标题 24px、行高 1.375；目录页标题 30px，sm 以上 36px，行高 1.25。
- **Card Title**（500，18px，≥1024px 为 20px，行高 1.3）：卡片、事实数值、章节序号。
- **Body**（400，16px，行高 1.55）：展示页正文；导语 18/20px。应用侧正文 14px，说明与元信息 13px。
- **Label**（500，13px，字距 0.01em）：展示页导航菜单的分组名。
- **Code**（DM Mono 400，13px/20px）：应用侧编辑器；展示页片段里为 12.5px/20px，JSON 12px/19px，轨迹细节 11.5px。
- **Mono Label**（DM Mono，11px）：快捷键（70% 透明度）、计数、课号。

### Named Rules
**The Two Voices Rule.** Figtree 说话，DM Mono 记录。代码、课号、文件名、快捷键、数字计数用 Mono；说明、按钮和标题用 Figtree。

**The Medium Weight Rule.** 字重只用 400 和 500，层级靠字号和颜色拉开。唯一的 600 是编辑器里出错的行号。

## Layout

- **展示页**：一节一屏（套件的 `--h`/`--hm` 控制一屏或两屏）。顶栏固定，高 72px（手机 56px）；每节上留 120px、下留 72px（手机 96/48px）。内容宽 1280px，两侧 `--gut` 为 80px（≥1024）、48px（≥640）、24px（手机）。12 列网格，列间距 24px（手机 12px）；标题到内容 48px（手机 32px）。首屏 collage：文字占 5 列，画框从第 7 列占 6 列。课程介绍页首屏为 split，两边各 6 列。
- **节奏**：白纸区块连续排列，#trace 一节是反色带（`ground-inverse`），#statement 一节只有一句大字。
- **应用目录页**：最大宽度 1152px，两侧 16px（sm 以上 24px），顶栏 56px。lg 以上分成 4:7 两栏，左栏吸顶。
- **课时页**：占满视口，顶栏 52px。课文默认 40%（最小 280px，最大 60%），编辑器最小 480px；右侧上下分为编辑器和结果区，结果区默认 36%。分隔线都可拖动；窄屏自上而下排列。
- **间距**：4/8 刻度，`s-1` 到 `s-10` 为 4、8、12、16、24、32、48、64、96、128px。
- **断点**：640px、1024px、1280px（展示页）；应用侧沿用 Tailwind 默认。

## Elevation & Depth

两层的页面本身都是平的：区块、画框、面板、卡片靠底色和一像素细线分层。阴影只给展示页画框里的界面片段，让它们像放在沙色台面上的实物；片段底色越深，阴影越重，并出现顶部高光。应用侧的弹窗用 `ring-1` 加 10% 墨色描边，遮罩是 10% 黑加轻微模糊。

### Shadow Vocabulary
- **片段浮起**（`--u-shadow`：`inset 0 1px 0 var(--u-hi), 0 1px 1px, 0 2px 4px -1px, 0 12px 24px -8px, 0 32px 64px -24px`，颜色由 `--u-sh` 按片段底色计算）：首屏编辑器和检查卡、课时页示意窗口、轨迹和对话框示意。
- **小片段**（`--u-shadow-sm`：`inset 0 1px 0 var(--u-hi), 0 1px 2px, 0 6px 16px -6px`）：套件里较小的片段。

### Named Rules
**The Exhibit Rule.** 只有展示页画框里的界面片段可以浮起；页面、画框和应用侧的所有面板都靠底色和细线分层。

## Shapes

直角体系（`data-radius="sharp"`）。展示页：按钮 4px（`--r-btn`），小元素 4px，界面片段 6px（`--r-md`，片段内的小按钮和输入框 4px），画框 8px（`--r-lg`）。应用侧基准 `--radius: 0.25rem`：按钮、输入框、卡片 4px，提示条和气泡 3.5px，目录行 2.5px，弹窗 5px；进度条和课时圆点全圆。

标志是 arc：一道拱门形，路径 `M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z`，在展示页是 22px 的遮罩色块，在应用侧是 `BrandMark` 组件，favicon 也用它，颜色随主色。课时目标提示条只有右侧圆角，左边一条 3px 链接蓝竖线。

## Components

利落、确定：状态变化快（180ms，`cubic-bezier(.2, .8, .2, 1)`），按下下移 1px。

### Buttons
- **展示页 Primary：** 链接蓝底白字，高 44px，左右 24px，4px 圆角，Figtree 500 16px，文字后跟一支画出来的箭头；悬停底色向墨色混 14%，箭头右移 3px；按下下移 1px 并缩到 98.5%。焦点为 2px 链接蓝描边，外移 2px。
- **展示页 Secondary：** arrow 发牌下是带下划线的文字链接，和按钮同高，悬停时下划线变实。
- **收尾按钮：** 页脚上方整行宽的大按钮，高 `clamp(64px, 3vw + 40px, 88px)`，用标题字体，文字和箭头分在两端。
- **应用侧：** 高 32px（另有 24/28/36px），左右 10px，4px 圆角，14px/500，图标 16px。Primary 链接蓝，悬停降到 80%；Outline 纸白加细线，悬停画布灰；Ghost 无底无边。焦点为 3px 的 50% 链接蓝焦点环，禁用 50% 透明度。快捷键跟在文字后，11px Mono、70% 透明度。目录页的主操作加高到 40px。

### Cards / Containers
- **画框（展示页）：** 8px 圆角，一像素细线，`--surface` 底；`frame--lit` 换成沙色光照底，首屏画框里叠 gradient-mesh 着色器效果。
- **界面片段：** 纸白底，6px 圆角，一像素边，片段浮起阴影，标题栏为 3.5% 墨色底。
- **应用卡片：** 4px 圆角，一像素细线，无阴影；虚线边框表示"还没有内容的位置"。

### Inputs / Fields
- **Style:** 高 32px，4px 圆角，`input-line` 边框，透明底（深色下为 30% 输入底色）。
- **Focus:** 边框变链接蓝，加 3px 半透明焦点环；出错时换成错误红。

### Navigation
- **展示页顶栏（nav-centre）：** 左边 arc 标志加"Agent Lab"（Figtree 500，22px），中间是锚点链接，"课程"展开两列菜单，右边一个主按钮。窄屏收成菜单按钮。
- **页脚（footer-statement + close-type）：** 一句大字标题、一行说明和整行收尾按钮，下面是标志、简介和三列链接。
- **应用顶栏：** 15px/500 的标志和站名回首页；课时页中间是进度圆点（通过为 Agent 绿，当前课时为放大的链接蓝圆点加外描边）。

### Ghost-Line Editor（签名组件）
要学习者输入的行整行铺链接蓝浅底，行号是链接蓝。敲对的字符恢复语法颜色；敲错的字符变红并加波浪下划线，行号变红加粗；一行敲完后底色消失，行号变成 Agent 绿。未敲到的部分是次级墨色 55% 的灰字。`TODO` 所在行铺琥珀浅底。文件栏显示"照着灰色代码敲 · 已完成/总行数"和一条 80px 的细进度条。展示页首屏用 `.lab-code` 复刻同一套状态。

### Trace
执行轨迹一轮一行：模型那一轮用链接蓝的机器人图标和"第 n 轮"，展开后在代码底上列出 input、tools 和返回的 output，比上一轮新加的 input 铺链接蓝浅底。展示页的 `.lab-trace` 用小标签、标签页下划线和绿色的新增标记展示同样的内容。

### Check List
通过的条目用 Agent 绿对勾，全部通过时顶部出现绿色浅底条；失败用错误红叉；跳过的条目用一个点并变灰。

### Tooltip
墨色底、纸白字，12px，3.5px 圆角，带小箭头，淡入并从 95% 放大。

## Do's and Don'ts

### Do:
- **Do** 应用侧所有颜色走 `src/app/globals.css` 的语义变量（`bg-primary`、`text-role-agent`、`text-code-fn`、`border-border` 等）；展示页走 `site.css` 的 `--p-*` 和套件的地面变量。
- **Do** 新增展示页样式写进 `public/site.css` 的 `.lab-*`，复用套件类名。
- **Do** 代码、课号、文件名、快捷键和计数用 DM Mono，其余用 Figtree，标题 500。
- **Do** 展示页的产品画面直接取自真实课时的代码、轨迹和检查（例如 1.3 课），放进沙色光照画框。
- **Do** 交互保持利落：180ms 过渡，按下下移 1px，焦点显示链接蓝描边或焦点环。

### Don't:
- **Don't** 修改 `public/assets/` 里的套件文件。
- **Don't** 给应用侧的卡片、列表或面板加阴影；阴影只属于展示页画框里的界面片段。
- **Don't** 把 Agent 绿、提醒琥珀、错误红当装饰色，或让它们表示与角色、状态无关的分类。
- **Don't** 在区块标题上方加小号眉标或分类标签。
- **Don't** 加经验值、徽章、连胜、排行榜这类游戏化元素；进度只用通过标记、进度圆点和进度条表示。
- **Don't** 用 emoji 当图标或装饰；图标用 Lucide 或套件的线性图标。
