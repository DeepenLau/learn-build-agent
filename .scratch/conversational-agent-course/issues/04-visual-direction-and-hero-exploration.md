# 04: 视觉北极星与三套首屏风格方向探索

Type: prototype
Status: resolved
Blocked by: 01, 02
Parent: [对话式构建 Agent：UI、交互与课程体验重设计](../map.md)

## Question

结合 [01: 对话式编码工作台与多文件代码 Diff 展示方案调研](01-conversational-code-workbench-research.md) 的工作台先例与 [02: 开发提示词交互机制与模拟编码助手对话模型](02-mock-coding-conversation-mechanics.md) 锁定的对话与导读关系，围绕「用对话一步步开发你的**业务助理 Agent**」这一定位，全站与核心工作区应确立怎样的视觉北极星、版式骨架、色彩系统、字体层级与控件语言？

按仓内 [oil-ui](../../../.agents/skills/oil-ui/SKILL.md) 流程执行：拆解同类优秀交互式工程教学与 AI 编码工作台标杆，提出三个在构图骨架、色彩气质与视觉重心上明显拉开的候选方向（先文字确认或按需输出同屏首屏对比原型页），最终选定唯一视觉方向，沉淀明暗双主题语义变量（兼容 `src/app/globals.css` 与 Geist 字体映射）及基础控件规范。

## Answer

已通过标杆实拍拆解、三方向对比与明暗双主题 `1440×900` 首屏原型确认，正式锁定全站与工作区视觉方向：

- **原型与设计说明归档**：独立临时分支 `prototype/04-blueprint-studio`（含 `.scratch/conversational-agent-course/design-brief.md` 与 `.scratch/conversational-agent-course/prototypes/04-blueprint-studio/index.html`；本地任务目录同步保留实拍截图 `prototypes/04-blueprint-studio/shots/{light,dark}/page.png` 供后续票据直接引用）。
- **视觉北极星（精密仪器工坊 · Blueprint Studio + 双角色信号色）**：像一台调校精准的现代结对开发台，把每一句**开发提示词**落成清晰可核验的工程补丁；强调色面积严格控制在 `< 8%`，单层 `1px` 发丝导轨线取代卡片套卡片与弥散发光。
- **空间与首屏骨架基线**：收起常驻左侧目录，采用顶部 `48px` 单轨仪器栏（抽屉目录触发器 + 阶段/课号胶囊面包屑 + 三态进度胶囊）配合 `41% : 59%` 非对称双舱——左舱为纵向「导学与编码对话流 + 底部提示词输入坞」，右舱为「上：多文件只读 Diff/源码台 + 下：**业务助理 Agent** 沙箱运行与**执行轨迹**台」。
- **色彩与双主题语义变量（对接 `src/app/globals.css` `oklch`）**：
  - **画布与台面**：浅色采用微冷雾白 `#F6F8FA` 托底、纯白 `#FFFFFF` 主舱与冷石代码底 `#F3F5F8`（消除死黑代码块眩光割裂）；深色采用暗青石墨板岩 `#0C1014` / `#12181F` / `#0E141A`。正文与辅助文字对比度均 `>= 5.5:1`。
  - **主操作（深海青玉）**：浅色 `#0B6663`（白字）、深色 `#45C4BE`（深墨字），仅用于「发送提示词」与「运行业务助理」主按键及当前文件/焦点行指示边线，配 `1px` 顶部内高光与 `0.98` 按下微缩放。
  - **双角色通道识别**：教学层 **模拟编码助手** 使用靛青徽章（浅 `#2948C7` on `#ECF0FF` / 深 `#93ADFF` on `#17223F`）；产物层 **业务助理 Agent** 运行台、提示要素达成勾号与验收通过状态使用翡翠徽章（浅 `#08684C` on `#E5F5EE` / 深 `#55D4A9` on `#102B23`）；待补充提示要素使用暖琥珀（浅 `#8C4305` on `#FFF4E5` / 深 `#F6BA6F` on `#2B1F10`）。
- **字体与控件语法**：沿用 `Geist Sans`（标题 `-0.03em`、`650` 字重；正文 `14px`、行高 `1.7`）与 `Geist Mono`（代码 `13px`、行高 `1.68`，行号/增删统计/毫秒耗时统一 `tabular-nums`）；圆角统一 `5px–7px`，过渡时长 `90ms–160ms` 并遵循 `prefers-reduced-motion`。
