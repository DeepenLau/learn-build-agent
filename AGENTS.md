<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Package management

- 使用 `package.json` 中 `packageManager` 指定的 pnpm，依赖变更同步更新 `pnpm-lock.yaml`。
- 项目脚本使用 `pnpm <script>`；已安装工具使用 `pnpm exec <command>`，临时工具使用 `pnpm dlx <package>`。
- 代码、依赖或构建配置变更后，运行 `pnpm lint` 和 `pnpm build`。

## Agent skills

### Issue tracker

任务使用本地 Markdown 管理。创建、读取或更新任务前，阅读 `docs/agents/issue-tracker.md`。

### Triage labels

使用五个默认分诊标签。分诊任务前，阅读 `docs/agents/triage-labels.md`。

### Domain docs

采用 single-context 布局。探索代码前，阅读 `docs/agents/domain.md`。
