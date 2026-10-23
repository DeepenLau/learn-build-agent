# 工作树清理范围

当前状态（2026-10-24）：清理已完成。用户删除的19项已逐一核对磁盘路径及Git登记均不存在，19个分支保留；本任务仅保留集成工作树。以下为历史过程，最新证明见[清理核对](30-latest-code/cleanup-final.json)。

已核对本任务附加的 42 个工作树。集成工作树保留用于交付；其余实现、支撑和最终验证工作树拟在合入后归档。检查发现的忽略文件均为可重新生成的依赖、构建输出、Monaco/运行时资源、Next 类型声明或 TypeScript 缓存；原浏览器现场的既有文件已另存入本目录的 `30-original-browser-backups.tar.gz`，未读取或改写当前浏览器状态。

对 `project-course-01` 与 `project-course-28` 分别调用应用的 `archive_worktree`，均返回：

> This worktree is protected by a pinned task or workspace.

因此本轮未删除任何工作树，也未改动置顶状态。没有使用 `git worktree remove` 或文件删除绕过保护。完成的代码仍保存在 `codex/project-course-refactor` 集成分支，各工作树和其 Git 历史继续保留。解除置顶保护后才能使用应用的可恢复归档流程完成清理。

2026-10-23 21:28（Asia/Shanghai）用户要求继续后，复核28工作树仍干净，忽略项只有可再生成文件；再次调用应用归档接口，仍返回相同置顶保护错误，未删除工作树。

2026-10-24 当前续办聊天复核：本聊天 list_artifacts 为空；最新置顶列表未再列出原任务，但 attach_worktree 明确返回 This worktree is owned by another task。当前阻塞是归属，不能沿用历史置顶判断。全部旧工作树保留，应由原聊天执行应用可恢复归档。

## 2026-10-24 原聊天中的归档请求

已回到原聊天。只读审计当前Git清单有20个旧project-course工作树，保留integration；其余19个干净、无独有忽略文件、无进程cwd依赖。应用附件清单仍列42个旧工作树，与物理清单不同；没有将此前已不在Git清单的项目算作本轮删除。

19个旧候选已按应用附件的精确identityKey调用archive_worktree，本次修复工作树在合入、测试与进程退出后也已调用，合计20个请求。全部仅返回queued，尚无可恢复归档完成回执，实际移除未确认。原聊天当前未置顶且能够找到自己的附件，不能继续将当前原因写为置顶或另一个聊天的归属拒绝。

审计及19个旧请求回执见[清理审计](30-alternative/cleanup-audit.json)、[请求列表](30-alternative/archive-requests.json)。本次修复树identityKey为project-course-30-legacy-replay/learn-build-agent，最新请求同样queued。没有使用原始Git或文件删除绕过应用；集成工作树、原目录与其他任务工作树继续保留。

最终复核：project-course-30-legacy-replay已出现在archived_worktree附件中，且不在Git工作树清单；本次修复树的可恢复归档已确认。19个旧候选仍在，其中01在附件元数据更新后再请求一次仍返回queued。当前Git清单剩20个本任务工作树（含保留的integration），旧候选移除未确认；不继续重复请求或绕过应用。

## 最终完成核对

用户已手动删除此前提供的19个工作树，逐项验证全部移除；最新代码验证及原目录保护证据见[完成记录](30-latest-code/README.md)。工具附件列表有旧引用，不再把它当物理工作树仍存在的证据。没有由代理执行额外删除、清空客户端数据库或删除分支。
