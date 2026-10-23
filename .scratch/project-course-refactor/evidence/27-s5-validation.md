# 27：S4 → S5 累计切片

基础为本分支 S4 提交 `77b5891`。本切片保留聊天、完整追问、预算摘要、偏好纠正、报告预览与审批；六课参考/起点升级为 v2，课程与检查版本同步为 2。27 仍 claimed，S6–S10 组合和新界面验证尚未完成。

## 实际修复

- 公开运行先复现 task 命令入口未接上累计 main，随后接入显式 task 分支，普通字符串和既有命令保持可用。
- 开始任务时保存来源摘要 `queryContext`，恢复查询使用同一 `answerQuestion`，重新查当前数据。切换到线下会话后恢复原“上个月”任务，实际结果仍为 9 月线上 901 分 / `sep-online`；未把旧任务问题写进当前会话。初始保存无模型请求。
- 状态只存可校验的历史摘要，使用已有严格会话/来源解析；完整对话、Key 和连接不写入任务。宿主任务 14000 字符限制保持原值。后续报告仍使用已保存事实，当前有效表达偏好只影响新正文，已批准文件不重写。
- 个人 S4 工程只补 task 文件、TaskAdapter 字段和 main 分支，保留原问题守卫、提示、查询和报告校验；不再重复拆分已有 composeReport。

## 验证

每条命令分别确认 exit 0：

- `tsx --test --test-concurrency=1 tests/project-tasks.test.ts tests/project-cumulative.test.ts`：16/16。包含新的会话切换恢复、实际个人续写、源码/模式拒绝、并发锁、未知交付和权限隔离。
- 六个 S5 参考的课程检查共 101/101 行；六个实际默认报告预览与 sampleResult 完全相同。详见 `27-s5-checks.json`。
- 6 课 × starter/reference = 12 份普通 TS 虚拟工程，实际 Zod v3 声明，0 类型错误。详见 `27-s5-types.json`。
- `tsx --test tests/project-tasks-export.test.ts`：1/1。真实导出包在多次新 Node 进程之间恢复 query/report/approval；批准后实际文件正文/事实读回一致，已确认与 unknown 回执不再次交付，归档不含私人任务账本。该例没有声称浏览器刷新验证。
- `pnpm lint`、`pnpm build`：exit 0。随后仅修正一处前置课标题文字。

当前完整 S5 参考为 42 文件 / 83875 UTF-8 源码字节，未调整工程、执行或状态限额。六课全文按 humanizer 审读，代码片段来自实际参考文件；全套累计工程最终 UI/下载及其余阶段留待后续切片。
