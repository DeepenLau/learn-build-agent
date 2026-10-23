# 工作树清理范围

已核对本任务附加的 42 个工作树。集成工作树保留用于交付；其余实现、支撑和最终验证工作树拟在合入后归档。检查发现的忽略文件均为可重新生成的依赖、构建输出、Monaco/运行时资源、Next 类型声明或 TypeScript 缓存；原浏览器现场的既有文件已另存入本目录的 `30-original-browser-backups.tar.gz`，未读取或改写当前浏览器状态。

对 `project-course-01` 与 `project-course-28` 分别调用应用的 `archive_worktree`，均返回：

> This worktree is protected by a pinned task or workspace.

因此本轮未删除任何工作树，也未改动置顶状态。没有使用 `git worktree remove` 或文件删除绕过保护。完成的代码仍保存在 `codex/project-course-refactor` 集成分支，各工作树和其 Git 历史继续保留。解除置顶保护后才能使用应用的可恢复归档流程完成清理。

2026-10-23 21:28（Asia/Shanghai）用户要求继续后，复核28工作树仍干净，忽略项只有可再生成文件；再次调用应用归档接口，仍返回相同置顶保护错误，未删除工作树。

2026-10-24 当前续办聊天复核：本聊天 list_artifacts 为空；最新置顶列表未再列出原任务，但 attach_worktree 明确返回 This worktree is owned by another task。当前阻塞是归属，不能沿用历史置顶判断。全部旧工作树保留，应由原聊天执行应用可恢复归档。
