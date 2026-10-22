# 已交付课程的三处文案澄清

基线 `6e320ad7af5ac02767d1fce3d50e4d829f1057c1`，分支 `codex/project-course-content-clarity`。独立工作树修改了 model-lessons.ts 与 sales-lessons.ts 中的五个短段落，没有修改 starter、参考工程、检查规则或业务实现。

按 humanizer 通读相关模型课与五节销售工具课，并逐项核对实际源码：

- model-failure-evidence 明确切回模拟会开始新运行并替换结果区；模拟成功不能证明前次真实配置有效。ProjectWorkspace.run 与独立 App.run 都清空当前 result/events，未新增或宣称有普通运行历史存储。
- validate-sales-call、execute-sales-tool 明确 validateCall、registerSales、dispatch 已完整提供；学习者核对这些实现，并在现有 main.ts 接入。sales-tools.ts 的相邻参考版本实际只改变入口，提供的 helper 保持一致。
- describe-sales-tool 明确三个预算字段：contextWindow=16384，maxOutputTokens=2048，remainingOutputTokens=2048，保留安全余量与原有检查；与参考预算生成代码一致。

验证命令分别检查退出码：

| 命令 | 结果 |
| --- | --- |
| `pnpm exec tsx --test --test-name-pattern='model-failure-evidence\|describe-sales-tool\|validate-sales-call\|execute-sales-tool' tests/project-guide.test.ts` | exit 0，8/8；覆盖相关四课的可运行起点/参考、实际源码引用及既有行为检查 |
| `pnpm lint` | exit 0 |
| `pnpm build` | exit 0 |
| `git diff --check` | exit 0 |

运行 pnpm 时使用 `pnpm_config_verify_deps_before_run=false`，依赖为独立工作树副本。没有为文字变更新增测试。原始日志：`content-clarity-guides.txt`、`content-clarity-lint.txt`、`content-clarity-build.txt`。

本次仅修正文案并执行上述已有检查；没有新增浏览器、截图、真实供应商或导出包验收证据。11 工作树与原始脏目录未修改，地图由合并者更新。
