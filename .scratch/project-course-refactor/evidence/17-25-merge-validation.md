# 17 与 25 集成验证

2026-10-23，集成先合入 17 的 `6391957`，随后合并 25 的 `a6f1107`。五处冲突只涉及并行增加的导入、检查和课程注册、独立包界面；保留 task 与 hostile 两组能力，未改学习者业务分支。

- `pnpm prepare:runtime` 成功，网页 Worker 与独立包资源重新生成。
- 任务、任务存储/导出、恶意内容、报告与实际独立报告进程共 41 项串行检查，首次 40 通过、1 失败。失败断言要求向学习者暴露 `receipt_save_failed`，而 25 的公开安全契约返回 `report_storage`。见[首次日志](17-25-merge-initial.txt)。
- 保留原始字符串作为故障注入，只将断言改成公开错误码，并检查完整公开结果不含原始字符串；保留未知交付、重复恢复不派发及单次效果断言。任务共享套件重跑 10/10，exit 0，见[修后日志](17-25-task-green.txt)。未把首次 41 项描述为全绿，也未重复全量测试。
- 最终 `pnpm lint`、`pnpm build` 各 exit 0，见[lint](17-25-lint.txt)、[build](17-25-build.txt)。命令使用 `pnpm_config_verify_deps_before_run=false`；串行测试使用 `pnpm exec tsx --test --test-concurrency=1`，资源额度不变。
- 更新 S5 与安全综合六课的知识索引及地图。保存日志只规范行尾空白，原失败内容保留。本次未新增浏览器或真实供应商证据；参考原票的验证范围。
