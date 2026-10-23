# 记录存储与 26 集成验证

2026-10-23，从集成 `f4f3bba` 顺序快进合入记录存储 `42f4a2d` 和评测 `dcec226`，均无冲突。地图与知识索引明确：存储不增加票数，26 的代码已合入但最终 UI 待验，保持 claimed。

- `pnpm prepare:runtime` 成功；最终 `pnpm lint` 与 `pnpm build` 各 exit 0。
- 组合回归 50/50、exit 0：异步 RecordStorage、草稿、进度、评测引擎及七课、导出。固定计划、取消分母、独立效果、历史失败保护、源码快照与评测存储 key 均沿用原公共检查。
- 新存储下的源码边界另验 7/7、exit 0：UTF-8、身份、大小写冲突、草稿不覆盖及实际 tar/Node 读取。
- 父代理的[动态计划公开回放探针](26-parent-replay-plan.json)保持 first/replay 摘要与标签相同，samePlan=true；没有将重跑动态源码冒充冻结计划。
- 命令使用 `pnpm_config_verify_deps_before_run=false`；测试用 `pnpm exec tsx --test --test-concurrency=1`，未重跑约 20 分钟全仓库套件或放宽预算。本次合并范围 `git diff --check` 通过。
- 提交期间曾打印 pack index unavailable；随后 status/show 可读，`git fsck --connectivity-only --no-reflogs` exit 0，仅报告 dangling 对象。未清理或修写对象库。

[50 项组合日志](storage-26-merge-tests.txt) · [7 项来源边界](storage-26-source-boundaries.txt) · [lint](storage-26-merge-lint.txt) · [build](storage-26-merge-build.txt)

未访问受拒绝的 4122/4126，未更换端口或浏览器绕过。26 最终桌面/手机 UI 与独立包浏览器复验仍待恢复权限；原 4100 存储失败现场由根代理继续补验。原始工作区及所有 worktree 保留。
