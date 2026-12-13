# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

主要学习者是会写 TypeScript 的在职开发者（前端、全栈或后端），工作中开始接触大模型，想弄懂 Agent 及其外层 Harness 在底层怎么运转。他们熟悉函数、对象、数组和 async/await，不需要用过任何大模型 API。站点默认跟随浏览器语言提供 6 种语言（`zh-CN`、`zh-TW`、`en`、`ja`、`ko`、`es`，其余语言回退到 `en`）。每节课 5～10 分钟，可以利用零碎时间在浏览器里学完一节。

## Product Purpose

Agent Lab 是一个多语言 Agent 开发课程网站（简体中文原生编写，覆盖 6 种语言），帮开发者用最低的成本直观理解 Agent 的基本原理。每节课是一个能直接运行的 TypeScript 小文件：先运行起点代码看到问题，再照着灰色占位代码敲几行，提交后由平台按行为逐条检查，并可以查看执行轨迹。

成功的标准：学习者亲手写出决定 Agent 行为的关键几行（例如把 `function_call` 和 `function_call_output` 放回 `input`，在 `onStop` 里跑全量测试门禁，或给并行子 Agent 分配隔离工作区），看懂模型每一轮实际收到了什么。三门课学完后，学习者分别会写出一个约 150 行、可下载到本地运行的最小 Agent，一个能修好测试的 `mini pi`，以及一个带扩展管线、Plan Mode、Skills、前缀稳定与并行隔离合并的 `mini-harness`。

## Positioning

- 主线使用确定性的模拟模型，请求和返回结构与 OpenAI Responses API 一致：不需要 API Key，检查结果稳定；课里写的 `client.responses.create(...)`、`input`、`function_call` 换到官方 SDK 上照样能用。
- 学习方式是照着灰色占位代码敲，而不是读别人生成的代码或只写提示词；提交时检查函数的行为，不比对写法。
- 每次运行都留下执行轨迹，可以展开看到发给模型的完整 `input` 和模型返回的 `output`（`agent-harness` 课还支持嵌套展示子 Agent 运行与相邻请求相同前缀字节数），这是普通编程课里没有的部分。
- 每课只讲一件事，代码文件控制在 15～40 行。
- 简体中文原生编写，全站界面、课文、代码注释、检查提示、模拟模型与练习项目同步本地化到 6 种语言。

## Operating Context

- 学习者主要在桌面浏览器里学习，窄屏（320、390、768 px）时课时页的课文、编辑器和结果区自上而下排列，无横向滚动。
- 课时页左边是课文，右边是编辑器、操作栏和结果区（输出、轨迹、检查三个基础标签，以及按课程和课时出现的项目、会话文件、Harness 与已提供函数面板）；快捷键 ⌘↵ 运行、⌘⇧↵ 提交。
- 学习进度、代码草稿和提示展开状态存在浏览器 localStorage，不上传服务器。
- 学习者可以在课时页顶栏配置真实模型（OpenAI 或 DeepSeek 等兼容服务），之后「运行」请求真实模型，「提交」的检查始终用模拟模型；Key 默认存 sessionStorage，可选记住在本机。
- 通过 `build-agent` 结业课 8.1 后可以下载压缩包（`mini-agent.ts`、`runtime.ts`、`checks.ts`、`README.md`），在本地用 Bun 或 Node.js 24 运行。
- 三门课的练习情境各自独立：`build-agent` 使用查天气、管待办的示例助手；`coding-agent` 使用内存里的小网店项目 `shop`；`agent-harness` 使用内存里的多模块计费项目 `billing`（随课时渐进出现模块、测试、Skills、大日志和 `AGENTS.md`，测试和隔离工作区都在浏览器里真实运行）。

## Capabilities and Constraints

- 站点结构：带语言前缀的首页 `/[locale]` 介绍学法并列出全部课程；课程介绍页 `/[locale]/courses/<id>`；课程目录 `/[locale]/learn/<courseId>`；课时页 `/[locale]/learn/<courseId>/<lessonId>`。`src/proxy.ts` 按浏览器 `Accept-Language` 自动跳转至 6 种支持语言之一（`zh-CN`、`zh-TW`、`en`、`ja`、`ko`、`es`，其余回退 `en`），手动切换才写入 `agent-lab-locale` Cookie。课程登记在 `src/lib/courses.ts`，课时数据在 `src/lib/lessons/catalog.ts` 登记。
- 当前有三门课，共 105 节课时：
  - 《从零写一个 Agent》（`build-agent`）：第 0～8 章共 39 节必修课，加 8 节互不依赖的选修课（E1～E8），练习环境是示例助手。
  - 《从零写一个 coding agent》（`coding-agent`）：第 0～7 章共 28 节必修课，加 3 节互不依赖的选修课（E1～E3：进度事件、只给界面的 diff、没有界面时的确认），独立成课，第 0 章快速重温模型调用、工具调用和循环；实现参照开源的 pi（MIT），练习环境是内存里的小项目 `shop`，项目测试真的会跑。
  - 《从零写一个 Agent Harness》（`agent-harness`）：第 0～7 章共 23 节必修课，加 4 节互不依赖的选修课（E1～E4：权限规则表、Tool Search、裸循环与 Harness 对比评测、跨子 Agent 预算汇总），定位在 `coding-agent` 之上的扩展层，独立成课（基础工具和 `agentLoop` 由平台提供，介绍页和前置说明指向对应的 `coding-agent` 课时）；围绕 5 个固定事件点（`transformContext`、`beforeToolCall`、`afterToolCall`、`onStop`、`spawn_agent`），配备按课时显隐的 Harness 页签、嵌套子 Agent 轨迹与相同前缀字节数测量；练习环境是内存里的多模块 JavaScript 项目 `billing`，随课时渐进出现模块、测试、`.agents/skills/`、`logs/billing.log` 与 `AGENTS.md`，测试和 Overlay Worktree 都在浏览器里真实执行。
- 后续新增的课程都围绕 Agent 主题，Agent Lab 这个名字继续适用。
- 发布方式：公开，目前免费、不用注册。以后部分课程或功能可能收费，收费范围和形式尚未确定。
- 项目尚未上线，还没有用户。
- 路由和学习进度按课程拆分。第一门课的 localStorage 键保持旧格式，已有进度不丢；`coding-agent` 和 `agent-harness` 的键带课程 id（`agent-lab:lesson:<courseId>/<id>`）。结业下载包目前只有第一门课有。
- 不做游戏化：只保留进度和通过标记，不加经验值、宝箱、连胜和排行榜。
- 真实调用只出现在选修课和可选的「真实模型」设置里；模拟模型只按课程规则回答，不代表真实模型的能力；相同前缀字节数只是确定性的字节对照，不代表真实服务商的缓存命中，相关文案要守住这两条边界。
- 术语以 `GLOSSARY.md` 为准，例如课时、起点代码、占位代码、参考实现、检查、执行轨迹、模拟模型、真实调用、示例助手、Harness、扩展、事件点、子 Agent、Overlay Worktree、相同前缀字节数；避免「填空」「答案」「假模型」「测试用例」「缓存命中率」等说法。
- 技术实现：Next.js 16（App Router、`proxy.ts`、`cacheComponents`）、React 19、`next-intl` v4（6 语言词典、课时叠加层与沙箱运行时语言包）、Tailwind CSS v4、基于 Base UI 的 shadcn 组件、Lucide 图标；学习者代码在 Web Worker 里的 QuickJS 沙箱中运行，`coding-agent` 与 `agent-harness` 共享虚拟文件系统、模拟 shell 和项目测试运行器。

## Brand Commitments

- 名称是 Agent Lab，源语言为简体中文，完整支持 6 种语言（`zh-CN`、`zh-TW`、`en`、`ja`、`ko`、`es`）。
- 面向学习者的文字按 `AGENTS.md` 的要求用 humanizer 审读：自然、具体、不夸张，不用营销腔。
- 教学顺序固定为「先运行和观察，再拆解和实现」；练习只要求已讲解的知识。
- `AGENTS.md` 中的界面约定：主题默认跟随系统深色模式，保留 Geist 字体变量映射，基础组件优先复用 `src/components/ui`，样式优先使用 `src/app/globals.css` 中的语义变量。

## Evidence on Hand

- 三门课的真实课程内容：`src/lib/lessons/chapters/`（`build-agent`）、`src/lib/lessons/coding/`（`coding-agent`）和 `src/lib/lessons/harness/`（`agent-harness`）。其中的起点代码、练习代码、检查信息和模拟模型输出都可以作为页面展示素材（首页用的是 1.3 课）。
- 结业下载包的内容与说明：`src/lib/lessons/export/bundle.ts`。
- 决策记录：`docs/adr/`（含 `0011-harness-transform-context-non-mutating.md`）。
- 目前没有：用户数量、学员评价、学习数据、合作方、媒体报道和定价。任何页面都不得编造这些内容。

## Product Principles

1. 先运行，再动手：开场只写目标和现象，不提前给出做法，让学习者先自己看到问题。
2. 一课只讲一件事：学习者要读的内容不应多于要理解的内容。
3. 让模型那一侧看得见：每次运行都能查看模型实际收到和返回的内容。
4. 检查行为，不检查写法：参考实现只是一种写法，失败信息要写出实际值。
5. 如实说明模拟的边界：模拟模型不代表真实模型，不夸大课程能带来的效果。
