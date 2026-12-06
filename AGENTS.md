<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Implementation research

- 遇到不熟悉的功能，不要立即从零实现。先检索 GitHub 上维护活跃、许可证明确的同类开源项目，比较实现思路、依赖和已知问题。优先借鉴经过验证的设计，不要直接复制不兼容或来源不明的代码。

## Package management

- 使用 `package.json` 声明的 Node.js 和 pnpm 版本，依赖变更同步更新 `pnpm-lock.yaml`。
- 项目脚本使用 `pnpm <script>`；已安装工具使用 `pnpm exec <command>`，临时工具使用 `pnpm dlx <package>`。

## UI and styling

- 基础组件优先复用 `src/components/ui`；新增组件使用 `pnpm exec shadcn add <component>`，遵循 `components.json`。当前组件基于 Base UI，组合方式按其 API 处理。
- 界面样式优先使用 `src/app/globals.css` 中的语义变量；图标使用 Lucide，类名合并复用现有 `cn`。
- 主题默认跟随系统深色模式，保留 Geist 字体变量映射。通过 shadcn CLI 更新后，复核主题行为和字体映射。

## Build and validation

- 调整 CSS 构建或打包方式前，检查 `next.config.ts` 中的 `@tailwindcss/turbopack` 规则，并验证相应样式。
- 全局样式依赖 `shadcn/tailwind.css`；调整 `shadcn` 依赖时，一并检查这项构建引用。
- 代码、依赖或构建配置变更后，运行 `pnpm lint` 和 `pnpm build`。
- 纯文档变更只检查格式与引用。

## Agent skills

### Course content

- 新增、修改或审核任何面向学习者的课程文字时，必须使用 [humanizer:humanizer](/Users/deepen/.agents/skills/humanizer/SKILL.md) 审读并修改，包括目录目标、正文、前置知识、练习说明、提示、验收文案和参考讲解。交付前通读全文，确认表述自然、含义准确，代码、数据、接口名称和引用保持一致。
- 按“先运行和观察，再拆解和实现”安排学习。练习只要求已讲解的知识；提前出现的代码要标明哪些已提供、本课只改哪里，以及后续在哪一课展开。前置知识指向具体能力或课时，必修课不依赖选修配置。
- 重点高亮用于关键判断和操作，保留必要的术语解释、数据依据与模拟边界；正文与起点、提示、验收保持一致。

### Issue tracker

任务使用本地 Markdown 管理。创建、读取或更新任务前，阅读 `docs/agents/issue-tracker.md`。

### Triage labels

使用五个默认分诊标签。分诊任务前，阅读 `docs/agents/triage-labels.md`。

### Domain docs

采用 single-context 布局。探索代码前，阅读 `docs/agents/domain.md`。

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
