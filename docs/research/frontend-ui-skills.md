# 前端 UI 设计 Agent Skills 调研

核查日期：2026-10-20。

范围：作者仓库、实际 `SKILL.md`、官方文档；没有安装技能、运行生成样例或修改应用代码。
下面的推荐是基于工作流与依赖的判断，不是视觉效果实测排名。
引用指向当前主分支，后续内容可能变化；本报告不记录本机安装状态。

## 选型结论

对刚初始化的 Next.js 项目，建议先选一个主设计技能，再配一个审查技能。

- 轻量开始：Anthropic `frontend-design` + Vercel `web-design-guidelines`。
- 想先确定配色、字体、页面模式和设计系统：`ui-ux-pro-max`。
- 已有页面，需要持续调整视觉、文案、响应式与细节：`impeccable`。
- 确定采用 shadcn/ui：增加官方 `shadcn`，帮助组件组合与设计系统落地。
- 已有 Figma 稿：走 `figma-implement-design`，先获取设计上下文和截图。

这些是组合建议；各技能的职责和限制见下表及原文核查。

## 候选对比

| 技能 / 作者 | 主要职责 | 适用场景 | Codex 证据与依赖 |
| --- | --- | --- | --- |
| `frontend-design` / Anthropic | 视觉方向与生成指导 | 从零做页面、建立有辨识度的视觉表达 | 标准 `SKILL.md`，当前技能目录仅说明与许可；作者仓库主要面向 Claude |
| `impeccable` / pbakaus | 设计、评审、打磨、迭代 | 多轮改进产品 UI | 作者明确支持 Codex；有二进制引擎、可选 hooks 和网络功能 |
| `ui-ux-pro-max` / nextlevelbuilder | 检索式设计指导与设计系统 | 配色、字体、行业风格、图表和跨栈实现 | 作者明确支持 Codex；检索需要 Python 3 |
| `shadcn` / shadcn-ui | 组件与设计系统实现 | 表单、后台、设置页、组件一致性 | 官方采用支持 Codex 的 skills 安装器；工作流调用 shadcn CLI |
| `baseline-ui` 等 / ibelick | 局部 UI 打磨与专项修复 | 间距、层级、排版、可访问性、动画性能 | 同仓库路由技能明确提及 Codex；baseline 规则偏 Tailwind/React |
| `web-design-guidelines` / Vercel | 界面代码审查 | 检查交互、表单、焦点、可访问性 | 标准技能；每次审查要求联网获取最新规则 |
| `vercel-react-best-practices` / Vercel | React/Next.js 性能实现与审查 | 请求瀑布、bundle、服务端与重渲染 | 标准技能；核心是规则与代码示例 |
| Figma 相关 / OpenAI skills | 设计稿与代码、画布之间的工作流 | 已有 Figma 设计或需交付 Figma 页面 | 需要 Figma MCP；画布生成还依赖 `figma-use` 和设计系统 |

Vercel skills 安装器明确支持 Codex 的项目目录 `.agents/skills/` 和用户目录 `~/.agents/skills/`。
“支持安装”不等于已验证所有工具调用、动态上下文注入或最终设计效果。
来源：[安装器支持列表](https://github.com/vercel-labs/skills/blob/main/docs/agents.md)、[安装器说明](https://github.com/vercel-labs/skills)。

## 逐项核查

### 1. Anthropic：frontend-design

- 关注主题、受众、字体、配色、布局和视觉表达，要求先构思、对照需求、实现，再批评检查。
- 适合轻量引导页面设计；当前文件没有绑定特定组件库，也没有要求专用搜索引擎。
- 它提供设计判断方法，不提供现成组件库、完整设计 token 数据库或自动视觉验收。
- 作者仓库定位为 Claude 技能示例；迁移到 Codex 应区分标准格式兼容与作者针对 Codex 的实测支持。

来源：[实际 SKILL.md](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md)、[技能目录](https://github.com/anthropics/skills/tree/main/skills/frontend-design)、[仓库说明](https://github.com/anthropics/skills)。

### 2. pbakaus：Impeccable

- 当前入口名为 `impeccable`，覆盖 `shape`、`critique`、`audit`、`polish`、`adapt`、`animate` 等工作流。
- 会读取产品与设计上下文，区分营销、操作型应用、阅读、作品展示，要求查看真实渲染结果。
- 作者提供 Codex 专用说明；技能通过 launcher 调用自包含引擎，缺失时可首次下载。`npx` 安装器需要 Node，直接运行引擎不需要 Node。
- 安装器可安装设计 hooks；Codex 需要信任项目 hook。视觉方向抽取会调用 roll API，关闭遥测不会取消功能请求。
- 适合反复打磨，但工具链和项目产物比纯 Markdown 技能更多；不能按旧介绍视为一份静态提示词。

来源：[Codex 版 SKILL.md](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/SKILL.md)、[作者安装及网络说明](https://github.com/pbakaus/impeccable)、[官网](https://impeccable.style/)。

### 3. nextlevelbuilder：UI UX Pro Max

- 通过本地数据检索产品类型、视觉风格、配色、字体、图表及框架指导；支持生成设计系统建议。
- 当前技能区分新页面、局部问题和已知技术栈，要求使用匹配的搜索模式并核对结果。
- 作者明确列出 Codex CLI；检索脚本需要 Python 3，仅使用标准库，作者声明脚本不安装软件、不发网络请求。
- 适合需求尚未收敛时建立方案；检索匹配度仍需人工或代理判断，不能将推荐条目当作已验证设计。
- 当前 CLI 包名是 `ui-ux-pro-max-cli`；安装与检索是两套依赖，不应把“Python 检索离线”推广成整套安装无需网络。

来源：[实际 SKILL.md](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/.claude/skills/ui-ux-pro-max/SKILL.md)、[作者安装及依赖说明](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)。

### 4. shadcn/ui：shadcn

- 官方技能确实存在；读取 `components.json` 和 CLI 项目信息，识别组件、别名、图标库及底层原语。
- 重点是查找、添加、组合、定制组件，以及把 `DESIGN.md` 中的视觉规范映射到组件和 tokens。
- 适合已经决定使用 shadcn/ui 的项目；它不是脱离组件库的品牌创意工具。
- 工作流依赖包管理器、shadcn CLI 和在线组件文档；Skill 安装不等于已完成组件库初始化。
- 官方通过 skills 安装器分发；本文未验证 Codex 对其中动态项目信息注入语法的执行方式。

来源：[官方 Skills 文档](https://ui.shadcn.com/docs/skills)、[实际 SKILL.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/SKILL.md)。

### 5. ibelick：UI Skills 中的 baseline-ui

- 仓库及官网真实存在；目前同时包含自有技能与跨作者技能目录，不能把目录中所有内容都算作 ibelick 原创。
- `baseline-ui` 侧重快速修正间距、层级、排版和小布局问题；另外有可访问性与动画性能专项技能。
- 规则有鲜明取向：优先 Tailwind 默认值、可访问组件原语；需要 JS 动画时指定 `motion/react`，类名组合使用 `cn`。
- 因此它更适合已有 React/Tailwind 页面，不能无条件当作适用于所有技术栈的设计规范。
- 同仓库 `ui-skills-root` 明确面向 Codex 等代理，可经 CLI 挑选少量技能；CLI/MCP 是发现入口，不是使用本地 baseline 文本的必需条件。

来源：[baseline-ui 原文](https://github.com/ibelick/ui-skills/blob/main/skills/baseline-ui/SKILL.md)、[路由技能原文](https://github.com/ibelick/ui-skills/blob/main/skills/ui-skills-root/SKILL.md)、[作者仓库](https://github.com/ibelick/ui-skills)。

### 6. Vercel：web-design-guidelines

- 实际职责是审查界面代码，输出带文件和行号的问题。
- 涵盖可访问性、焦点、表单、动效、布局、主题、导航和内容等规则。
- 每次审查先拉取最新规范，因此需要网络读取能力；不会凭自身生成独特的视觉方向。
- 适合作为设计实现后的检查环节；代码规则通过不代表真实浏览器交互或无障碍测试全部通过。

来源：[SKILL.md](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md)、[实际审查规则](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md)。

### 7. Vercel：vercel-react-best-practices

- 目录名为 `react-best-practices`，实际技能名为 `vercel-react-best-practices`。
- 关注 React/Next.js 性能：请求瀑布、bundle、服务端、客户端数据获取、重渲染和渲染等。
- 可用于实现与重构；主要回答代码怎样运行得更好，不能代替视觉设计技能。
- 当前 README 与技能文件的规则数量表述不同，选型不依赖数量；实施时仍应以项目实际版本文档为准。

来源：[SKILL.md](https://github.com/vercel-labs/agent-skills/blob/main/skills/react-best-practices/SKILL.md)、[作者仓库说明](https://github.com/vercel-labs/agent-skills)。

### 8. OpenAI skills：Figma 工作流

- `figma-implement-design` 将指定 Figma 节点转为仓库代码，先读取设计上下文与截图，再映射现有组件和 tokens，并对照验收。
- 前提是 Figma MCP 可访问，以及明确的 frame/node 链接；桌面 MCP 也可使用当前选中节点。
- `figma-generate-design` 的交付物是 Figma 页面，需同时使用 `figma-use`，并复用已发布设计系统或团队库。
- 两者方向相反；没有设计稿时，不应把“设计稿转代码”当作从零视觉创作方案。

来源：[figma-implement-design](https://github.com/openai/skills/blob/main/skills/.curated/figma-implement-design/SKILL.md)、[figma-generate-design](https://github.com/openai/skills/blob/main/skills/.curated/figma-generate-design/SKILL.md)。

## 使用边界

- 设计生成、设计系统、组件实现、质量审查、性能优化是不同工作，不宜按一个“最好看”的排名混排。
- 少量组合优于同时加载多个广泛触发的设计技能；例如 baseline 的动效限制可能与强调视觉表现的工作流冲突。
- `frontend-design` 这类名字可能被不同仓库使用，安装时应记录作者、仓库与具体路径，不能只看名称。
- UI Skills 等目录适合发现候选；能力、依赖和安装方式最终应回到作者当前源码确认。
- 本项目应继续遵守 `AGENTS.md`，实现 Next.js 代码前读取已安装版本的本地文档，外部技能不能替代它。
- 建议先项目级试用一个设计技能，用同一需求比较实际页面，再决定是否扩展到全局。

本次只完成资料核查；未执行任何作者安装命令，也未验证生成质量、运行性能或 Codex 端到端兼容性。
