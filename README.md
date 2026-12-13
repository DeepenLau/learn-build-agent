<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**在浏览器里逐行写出能运行的 Agent — 面向 TypeScript 开发者的交互式 Agent 实战课程**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-3_%E9%97%A8_%2F_105_%E8%AF%BE-1a4be0" alt="3 Courses / 105 Lessons" />
  <img src="https://img.shields.io/badge/i18n-6_Languages-5a4be0" alt="6 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <strong>简体中文</strong> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a>
</p>

<p>
  <a href="#课程总览">课程总览</a> ·
  <a href="#界面预览">界面预览</a> ·
  <a href="#核心特性">核心特性</a> ·
  <a href="#多语言支持">多语言支持</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#常用命令">常用命令</a> ·
  <a href="#项目结构">项目结构</a> ·
  <a href="#文档与决策记录">文档与决策记录</a>
</p>

<br />

<img src="docs/images/home.jpg" alt="Agent Lab 首页：课程介绍与课时页预览" width="840" />

</div>

---

## 这是什么

**Agent Lab** 是一套在浏览器内运行的交互式 Agent 开发课程。每节课时是一个 15～40 行的单文件 TypeScript 练习，围绕一个具体问题展开，遵循固定的三步节奏：

1. **运行起点代码**：先跑一段能执行但结果不对的代码，直观看到问题出在哪里。
2. **照着占位代码手写**：待写行以灰色占位代码显示，敲对恢复着色、敲错标红；支持 `Tab` 补全一行，也可以隐藏灰色提示自己写。
3. **提交检查并查看执行轨迹**：平台换多种输入调用你导出的函数，按行为逐条断言（不比对代码写法）；每次运行都会按轮次记录发给模型的完整 `input`、返回的 `output`、工具调用、文件改动与会话记录。

> **关于模拟模型与真实调用的边界**  
> 主线课时默认使用与 OpenAI Responses API 请求/响应结构一致的确定性**模拟模型**：不需要 API Key，同一输入的响应可重复，便于稳定检查。模拟模型只按课程规则响应，不代表真实模型的能力。在课时页顶栏打开「真实模型」并填入服务地址、模型名与 Key 后，每课的「运行」都会从浏览器直接请求 OpenAI、DeepSeek 或其他兼容 Responses API 的服务；「提交」的检查始终使用模拟模型。

---

## 课程总览

站点目前包含 **3 门独立课程、共 105 节课时**（每节 5～10 分钟，在浏览器 QuickJS 沙箱中直接运行）：

| 课程 | 课程 ID | 必修 | 选修 | 核心产出与练习环境 |
| --- | --- | --- | --- | --- |
| **从零写一个 Agent** | `build-agent` | 9 章 · 39 节 | 8 节（E1–E8） | 从单次调用到工具、循环、上下文、结构化输出、重试、安全边界与评测；通过 8.1 结业课可下载 `my-mini-agent.zip`（约 150 行），本地用 Bun / Node.js 24 运行 |
| **从零写一个 coding agent** | `coding-agent` | 8 章 · 28 节 | 3 节（E1–E3） | 参照开源项目 `pi`（MIT），在内存虚拟项目 `shop` 中真实执行 `npm test`，实现 `read`/`write`/`edit`/`bash`、系统提示词、`AGENTS.md`、压缩、安全钩子与 JSONL 会话树，最终组装 `mini pi` |
| **从零写一个 Agent Harness** | `agent-harness` | 8 章 · 23 节 | 4 节（E1–E4） | 在基础 coding agent 外层围绕 5 个事件点搭建控制层，在内存多模块项目 `billing` 中实现扩展管线、停机测试门禁、Plan Mode、Skills、前缀稳定、并行子 Agent 与 Overlay Worktree 三方合并审查，最终组装 `mini-harness` |

<details>
<summary>展开查看三门课程的完整章节大纲</summary>

### 1. 《从零写一个 Agent》（`build-agent`）

| 章 | 主题 | 目标 | 课时数 |
| :-: | --- | --- | :-: |
| 0 | 模型是一个函数 | 会调用模型，知道模型能看到什么 | 4 |
| 1 | 让模型请求工具 | 模型请求工具，程序执行并将结果交回 | 6 |
| 2 | Agent 循环 | 把一来一回放进循环，并确保可停止、可观测 | 6 |
| 3 | 上下文 | 对话变长后，估算长度、滑动裁剪与摘要压缩 | 5 |
| 4 | 结构化输出 | JSON Schema、Zod 校验、失败修复与程序算术 | 4 |
| 5 | 出错与重试 | 错误分类、指数退避、幂等设计与韧性循环 | 4 |
| 6 | 安全边界 | 工具白名单、危险操作确认、防提示词注入与最小权限 | 5 |
| 7 | 评测 | 行为评测用例、轨迹检查、LLM Judge 与提示词回归 | 4 |
| 8 | 结业 | 只给需求和检查，为最小 Agent 接入自定义工具并导出本地包 | 1 |
| E | 选修（E1–E8） | 流式输出、MCP 客户端与服务端、Plan-and-Execute、Sub-Agent、检查点、跨会话记忆、对照 LangGraph / Agents SDK | 8 |

### 2. 《从零写一个 coding agent》（`coding-agent`）

| 章 | 主题 | 目标 | 课时数 |
| :-: | --- | --- | :-: |
| 0 | 从对话到 coding agent | 把文件交给模型、按需读文件并循环到说完 | 3 |
| 1 | 读：看清项目 | 实现 `ls`、`read`（分段读）、`grep` 只读工具与只读助手 | 4 |
| 2 | 改：write 和 edit | 新建文件、精确替换、唯一性校验与原子多处修改 | 5 |
| 3 | 跑：bash 与测试 | 执行命令并交回输出/退出码、尾部截断、超时中止与修绿测试 | 4 |
| 4 | 提示词与上下文 | 从工具定义生成系统提示词、向上查找 `AGENTS.md` 与摘要压缩 | 4 |
| 5 | 钩子与控制 | 工具前拦截钩子、危险命令确认、受保护路径与运行中用户插话 | 4 |
| 6 | 会话 | 持久化 JSONL 会话、断线恢复与会话树分支切换 | 3 |
| 7 | 结业 | 只给需求和检查，组装 `mini pi` 修好整个 `shop` 项目 | 1 |
| E | 选修（E1–E3） | 循环进度事件、只给人看的 diff、无界面模式下的确认策略 | 3 |

### 3. 《从零写一个 Agent Harness》（`agent-harness`）

| 章 | 主题 | 目标 | 课时数 |
| :-: | --- | --- | :-: |
| 0 | Harness 骨架 | 把多条钩子组合成管线，再把动态状态拼在每次请求的末尾 | 2 |
| 1 | 反馈、停机与回退 | 改完自动跑模块测试、停机前跑全量测试、失败时回退快照并拦住重复调用 | 4 |
| 2 | 模式与任务清单 | 不改工具列表实现只读规划，批准后切回执行，并用清单盯住多步任务 | 4 |
| 3 | Skills | 系统提示词里只放技能索引，命中任务时再按需加载正文与参考文件 | 2 |
| 4 | 上下文预算与前缀稳定 | 测量相邻请求的相同前缀字节数，大输出落盘、批量裁剪旧结果、压缩后恢复状态 | 4 |
| 5 | Sub-Agent | 用独立上下文派发探索任务，按角色限制权限与深度，并把取消信号传下去 | 3 |
| 6 | 隔离、合并与审查 | 给并行子 Agent 分配隔离工作区，做文件级三方合并，再加一轮独立审查 | 3 |
| 7 | 结业 | 只给需求和检查，组装 `mini-harness` 并补上一条你自己的策略 | 1 |
| E | 选修（E1–E4） | 权限规则表、Tool Search、裸循环与 Harness 对比评测、跨子 Agent 预算汇总 | 4 |

</details>

---

## 界面预览

| 提交后逐条查看检查结果 | 展开每次运行的执行轨迹 |
| --- | --- |
| <img src="docs/images/lesson-checks.jpg" alt="课时页：占位代码写完后提交，4 项检查全部通过" /> | <img src="docs/images/lesson-trace.jpg" alt="课时页轨迹面板：模型请求、get_weather 工具调用与结果" /> |

<img src="docs/images/coding-agent.jpg" alt="《从零写一个 coding agent》课程页：mini pi 在 shop 项目中修复失败的测试" width="840" />

---

## 核心特性

- **浏览器内 QuickJS WASM 沙箱**：在 Web Worker 中用 `ts-blank-space` 擦除 TypeScript 类型并运行于 `quickjs-emscripten` 沙箱，支持死循环打断、超时保护、流式输出、实时执行轨迹以及交互式 `confirm()` 弹窗。
- **全链路可视化面板**：课时工作区内置「输出」「轨迹（含子 Agent 嵌套与相同前缀字节数）」「检查」「Harness（按课时展示 `harness.state` 与前缀字节数）」「会话文件（JSONL 树）」「项目（目录树与逐行 Diff）」「已提供函数源码」七个观测面板。
- **与 OpenAI Responses API 对齐**：课内直接写 `client.responses.create(...)`、`input`、`function_call`、`function_call_output`，代码迁移到官方 SDK 可直接复用；配置真实模型时，请求从浏览器直发目标服务，不经过本站服务器（见 [ADR 0003](docs/adr/0003-transient-model-credentials.md)）。
- **结业本地可运行导出包**：通过 `build-agent` 8.1 结业课后，可一键下载 `my-mini-agent.zip`（含 `mini-agent.ts`、`runtime.ts`、`checks.ts`、`README.md`），本地用 `bun` 或 `node`（Node.js 24+）直接运行。
- **零注册纯本地存储**：学习进度、代码草稿、分栏宽度与提示展开状态均保存在浏览器 `localStorage` 中，不上传服务器。
- **原生多语言支持**：基于 [`next-intl`](https://next-intl.dev)（MIT）与 Next.js 16 `proxy.ts`，覆盖 6 种语言的站点界面、全部 105 节课时内容与沙箱模拟运行时，支持语言自动协商、手动切换持久化与 `hreflang` 元数据。

---

## 多语言支持

项目支持 **6 种语言**，默认语言**自动跟随用户浏览器语言**（通过 `src/proxy.ts` 解析 `Accept-Language` 跳转至 `/<locale>`；若浏览器语言不在以下 6 种之内则回退至 `en`）。仅当用户通过语言切换器手动切换时，才会把偏好写入 `agent-lab-locale` Cookie；直接打开他人分享的特定语言链接不会覆盖浏览器默认语言。

| 代码 | 语言（原生名） | 路由示例 |
| --- | --- | --- |
| `zh-CN` | 简体中文 | `/zh-CN` |
| `zh-TW` | 繁體中文 | `/zh-TW` |
| `en` | English（兜底回退） | `/en` |
| `ja` | 日本語 | `/ja` |
| `ko` | 한국어 | `/ko` |
| `es` | Español | `/es` |

---

## 快速开始

### 环境要求

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0`（见 [`package.json`](package.json) 中的 `packageManager`）

### 安装与启动

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

启动后访问 [http://localhost:4000](http://localhost:4000)（自动按浏览器语言跳转至 `/<locale>`）。

> `pnpm dev` 和 `pnpm build` 会自动先执行 `pnpm prepare:runtime`，将 Web Worker、QuickJS WASM 以及沙箱内使用的 Zod 运行时打包到 `public/runtime/` 与 `src/lib/lessons/generated/`。

### 路由说明

| 路由 | 说明 |
| --- | --- |
| `/[locale]` | 站点首页（介绍学法、实时示意与全部课程入口） |
| `/[locale]/courses/[courseId]` | 课程介绍页与完整大纲（`build-agent` / `coding-agent` / `agent-harness`） |
| `/[locale]/learn/[courseId]` | 课程目录页（展示章节列表与本地通过进度） |
| `/[locale]/learn/[courseId]/[lessonId]` | 课时工作区（课文、代码编辑器、运行/提交与观测面板） |

旧路由（如 `/learn/<lessonId>`、`/lessons`、`/curriculum`）保留重定向，自动跳转至新地址并补全语言前缀。

---

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 准备沙箱运行时并在 `4000` 端口启动开发服务器 |
| `pnpm build` | 准备沙箱运行时并构建生产包（含 6 种语言的静态预渲染） |
| `pnpm start` | 启动生产服务器 |
| `pnpm test` | 运行全量测试（全部 105 节课时沙箱验证、模拟 shell、轨迹、会话、真实模型桥接、导出包与 6 语言 i18n 校验） |
| `pnpm lint` | 运行 ESLint 代码检查 |
| `pnpm typecheck` | 生成 Next.js 路由类型并运行 TypeScript 严格类型检查 |
| `pnpm format:lessons` | 用 Prettier 格式化所有课时的起点代码与参考实现 |
| `pnpm prepare:runtime` | 单独重新打包 QuickJS WASM 与 Worker 运行时 |

按需运行单项测试：

```sh
# 仅验证 coding-agent 或 agent-harness 课程的全部课时
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts
COURSE=agent-harness pnpm exec tsx --test tests/lessons.test.ts

# 仅验证 6 种语言的词典、课时翻译结构与路由协商
pnpm exec tsx --test tests/i18n.test.ts
```

---

## 技术栈

| 分类 | 选型 |
| --- | --- |
| 框架与路由 | Next.js 16.5（App Router、`cacheComponents`、`partialPrefetching`、`proxy.ts`）、React 19 |
| 国际化 | `next-intl` v4（6 语言路由、词典按需加载） |
| 样式与组件 | Tailwind CSS v4（`@tailwindcss/turbopack`）、Base UI + shadcn 组件、Lucide 图标、`react-resizable-panels` |
| 沙箱与执行 | `quickjs-emscripten`（Web Worker WASM）、`ts-blank-space`、Zod v4、Prettier、`diff` |
| 测试与构建 | Node.js 原生测试运行器（`tsx --test`）、esbuild、TypeScript 5、ESLint 9 |

---

## 项目结构

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy（next-intl 语言协商与旧路由跳转）
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # 首页与课程介绍页（独立根布局）
│   │   │   └── (app)/                # 课程目录与课时工作区（Tailwind + shadcn 根布局）
│   │   ├── global-not-found.tsx      # 全局 404 兜底页
│   │   └── globals.css               # 语义设计变量与深浅色主题
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn 基础组件
│   │   ├── site/                     # 展示页导航、示意卡片与语言切换器
│   │   └── lessons/                  # 工作区、编辑器、轨迹/Harness/项目/会话面板、真实模型设置
│   ├── i18n/
│   │   ├── config.ts                 # 6 种语言元数据
│   │   ├── routing.ts                # next-intl 路由配置、协商与 hreflang 生成
│   │   ├── request.ts                # next-intl 服务端请求配置
│   │   ├── messages/<locale>.json    # 6 种语言的 UI 与站点词典
│   │   ├── lessons/<locale>.json     # 5 种目标语言的课程/章节/课时翻译叠加层
│   │   └── runtime/<locale>.json     # 5 种目标语言的沙箱模拟运行时与代码字面量词典
│   └── lib/
│       ├── courses.ts                # 站点课程登记表
│       └── lessons/
│           ├── catalog.ts            # 课程数据总入口
│           ├── chapters/             # 《从零写一个 Agent》第 0–8 章与选修 E1–E8
│           ├── coding/               # 《从零写一个 coding agent》全部章节与 shop 虚拟项目运行时
│           ├── harness/              # 《从零写一个 Agent Harness》全部章节、billing 虚拟项目与 Harness 运行时
│           ├── shared-coding-runtime.ts # coding-agent 与 agent-harness 共用的虚拟文件系统、模拟 shell 与测试运行器
│           ├── export/               # 结业压缩包生成（mini-agent.ts / runtime.ts / checks.ts）
│           ├── guest-runtime.ts      # 通用沙箱运行时与确定性模拟模型
│           ├── real-model.ts         # 浏览器直连真实模型桥接与 SSE 解析
│           └── runner.ts / worker.ts # QuickJS WASM 沙箱与 Web Worker 通信
├── scripts/
│   ├── prepare-runtime.mjs           # 打包 Worker、QuickJS WASM 与沙箱 Zod
│   └── format-lessons.mjs            # 批量格式化课时代码
├── tests/                            # 课时、沙箱、轨迹、会话、真实模型、导出与 i18n 测试
└── docs/                             # 截图、agent 工作流说明与架构决策记录（ADR）
```

---

## 参与贡献与新增课程

- **修改或新增课时**：
  1. 课程内容分别位于 [`src/lib/lessons/chapters/`](src/lib/lessons/chapters)（`build-agent`）、[`src/lib/lessons/coding/`](src/lib/lessons/coding)（`coding-agent`）和 [`src/lib/lessons/harness/`](src/lib/lessons/harness)（`agent-harness`），在 [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) 与 [`src/lib/courses.ts`](src/lib/courses.ts) 中登记。
  2. 修改起点代码或练习代码后，运行 `pnpm format:lessons` 保证代码格式一致。
  3. 同步更新 `src/i18n/lessons/<locale>.json`（或 UI 文案对应的 `src/i18n/messages/<locale>.json`）。
- **提交前验证**：确保 `pnpm test`、`pnpm lint`、`pnpm typecheck` 与 `pnpm build` 全部通过。
- **编写约定**：贡献指南见 [`CONTRIBUTING.md`](CONTRIBUTING.md)，安全说明见 [`SECURITY.md`](SECURITY.md)，术语以 [`GLOSSARY.md`](GLOSSARY.md) 为准，工程与内容规范见 [`AGENTS.md`](AGENTS.md)。

---

## 许可证

本项目基于 [MIT License](LICENSE) 开源；第三方开源组件与素材的版权归属说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

---

## 文档与决策记录

- **产品与设计**：[PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **架构决策记录（ADR）**：
  - [ADR 0001：本地课程练习](docs/adr/0001-local-course-practice.md)
  - [ADR 0002：浏览器内课程练习](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003：临时模型凭证与浏览器直连](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006：模型决策与程序校验](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007：持久化任务检查点](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010：单文件跟写课时](docs/adr/0010-single-file-type-along-lessons.md)
  - [ADR 0011：Harness 的 transformContext 不覆盖持久 input](docs/adr/0011-harness-transform-context-non-mutating.md)
