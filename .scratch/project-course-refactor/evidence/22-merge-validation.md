# 22 集成验证

2026-10-23，`codex/project-course-22` 的 `1de70e9` 无冲突快进合入 `7ebdefe`，更新地图与知识映射后为 `b1c20e9`。

- `pnpm prepare:runtime` 成功。
- 共享公开回归 45/45，exit 0：重试与独立进程、旧模型课一次请求零等待、任务恢复、17/25 的 `report_storage` 安全错误契约、源码大小写和 UTF-8 边界。运行 `pnpm exec tsx --test --test-concurrency=1 tests/project-retry.test.ts tests/project-retry-export.test.ts tests/project-models.test.ts tests/project-tasks.test.ts tests/project-source-boundaries.test.ts`，未放宽原资源额度。
- `pnpm lint`、`pnpm build` 各 exit 0。本次合并范围的 `git diff --check` 通过。
- 命令均使用 `pnpm_config_verify_deps_before_run=false`。未重复全量测试，未访问受保存权限策略拒绝的浏览器来源，未更换浏览器或端口绕过。最终 UI 证据边界仍按 [22-validation.md](22-validation.md) 保留。

日志：[共享回归](22-merge-tests.txt)、[lint](22-merge-lint.txt)、[build](22-merge-build.txt)。原始工作区与全部 worktree 均保留。
