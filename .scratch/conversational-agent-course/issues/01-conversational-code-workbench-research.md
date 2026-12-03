# 01: 对话式编码工作台与多文件代码 Diff 展示方案调研

Type: research
Status: resolved
Blocked by: None
Parent: [对话式构建 Agent：UI、交互与课程体验重设计](../map.md)

## Question

在 Next.js 16 + React 19 + Tailwind CSS v4 技术栈及本仓已安装 `monaco-editor@0.57.0` / `@monaco-editor/react@4.7.0` 的前提下，同类活跃开源 AI 编码工作台与代码 Diff 展示方案分别是如何设计与实现的？需要核查一手仓库、官方文档与本地依赖，回答：

1. **对话式编码工作台布局与交互先例**：维护活跃、许可证明确的开源项目（如 Bolt.new、OpenHands、LobeChat Artifacts、Cline/Continue 等）如何组织「编码对话流 ↔ 变更文件树/文件徽章 ↔ 代码/Diff 视图 ↔ 运行结果与轨迹控制台」，如何在单屏内避免控件层层堆叠？
2. **多文件代码 Diff 与流式揭示技术选型对比**：对比直接复用已安装的 `@monaco-editor/react`（`DiffEditor` / 装饰器行高亮）与轻量只读方案（如 Shiki + `@shikijs/transformers`、`diff` 计算行级补丁、`react-diff-view` 等）在包体积、Web Worker 依赖、Unified vs Split Diff 切换、特定行定位高亮、流式/分步揭示动画可控性、深浅色主题同步及 `< 900px` 移动端只读渲染上的优劣与已知限制。

## Answer

完整一手调研报告保存在独立临时分支 `research/conversational-code-workbench`（提交 `27c6f9f`，文件 `docs/research/conversational-code-workbench.md`；本仓未配置 Git 远端，分支保留于本地仓库，可通过 `git show research/conversational-code-workbench:docs/research/conversational-code-workbench.md` 读取）。

核心结论：

1. **开源工作台布局收敛先例**：活跃 MIT/Apache-2.0 项目（`stackblitz-labs/bolt.diy`、`OpenHands/OpenHands`、`cline/cline`；注：`lobehub/lobehub` 自 1.0 起改为带限制的自定义许可证，仅参考交互结构、不复用代码）一致采用「**左/中编码对话流（底部固定开发提示词输入 + 回复内嵌带增删统计的变更文件徽章卡）↔ 右侧单层顶栏工作台**」，右侧顶栏仅保留一级视图切换（如 `Diff / 源码 / 运行结果`），低频环境与模型设置收入单个 Popover/Dialog，窄屏（`< 900px`）用单层顶栏页签切换「对话 ↔ 代码/Diff ↔ 结果」，分步揭示在用户主动上滚时立即停止抢占滚动条。
2. **代码 Diff 与分步揭示推荐方案**：优先采用 **`diff@9.0.0`（BSD-3-Clause，零依赖）+ `shiki@4.6.0` JS 正则引擎（MIT，零 WASM、零 Web Worker）自建 Light DOM 视图**——先对 `starter` 与 `reference` 全文分别分词以避免跨 Hunk 多行语法状态断裂，再结合 `structuredPatch` / `diffWordsWithSpace` 渲染 Unified 或 Split 视图，天然支持 Tailwind v4 / `oklch` 深浅语义变量、对话徽章与**执行轨迹** `file:line:column` 原生 DOM 定位、确定性分步揭示动画及 `< 900px` 移动端只读展示。
3. **既有依赖与备选排除依据**：`@pierre/diffs` 使用 Shadow DOM 会阻断项目 Tailwind v4 样式与外部行锚点查询；`react-diff-view` 停留在 React 18 旧依赖栈；现有 `@monaco-editor/react@4.7.0` `DiffEditor` 依赖 Worker、不支持移动端与 `oklch` 颜色，且本地源码实证默认卸载顺序会触发 `TextModel` 先于 `DiffEditor` 销毁的 `BugIndicatingError`（仅在后续决定保留桌面端可选手改编辑器时按需复用单文件 `Editor` 或配置 `keepCurrentOriginalModel` / `keepCurrentModifiedModel`）。
