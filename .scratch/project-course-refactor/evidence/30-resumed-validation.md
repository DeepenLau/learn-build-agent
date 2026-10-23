# 第 30 项续办验收

> 这是收口前的历史快照；当前完成状态、替代验证依据及限制见[最终验收](30-alternative/closure.md)。

2026-10-23 开始，2026-10-24 收尾。集成分支 `codex/project-course-refactor`。本轮完成可访问现场的验收和修复；第 30 项及父规格仍为 claimed，原 22、26 浏览器现场无法定位，不能把本轮新实测写成原现场复验。

## 已完成

| 范围 | 实际结果 | 证据 |
| --- | --- | --- |
| 连续学习路径 | 从原 3 文件起点，经真实编辑器逐课完成 108 节必修；最终 86 文件、修订 221。全部 108 份持久检查报告源码逐文件匹配；未切换整份参考，未自动标记已读 | [源码核对](30-resumed/journey-source-proof.json)、[逐课结果](30-resumed/journey-results.json) |
| 个人改动 | 每次入口修改保留同一 `qa-30-private` 守卫，最终真实运行仍拒绝该输入。代码来自参考辅助的逐课编辑，不代表独立解题 | [最终守卫](30-resumed/journey-final-personal-guard.txt) |
| 旧课与容量现场 | 原 0.2 草稿、元数据和手动完成标记保持；完成 108 课后再次导出仍相同。原容量失败页第 33 份报告 3/3 通过并跨刷新保存，65 个旧检查点保留 | [容量证明](30-resumed/quota-proof.json)、[最终旧稿](30-resumed/legacy-after-full-journey.json) |
| 写入保护 | 两页竞争时旧页写入被拒；未保存编辑可导出。用户实际取消离开后，路由和内存编辑保留。测试结束还原原源码 | [冲突状态](30-resumed/quota-cas-conflict.txt)、[取消离开](30-resumed/quota-leave-cancel.txt) |
| 原 24 个人工程 | 从原修订 19 逐文件迁移，保留个人入口、提示词、查询和等价核对；最终修订 47 为 45/45。实际部分报告刷新恢复、完整审批拒绝、真实审批过期后禁止批准和交付均补验 | [最终检查](30-resumed/24-final-restored-check.txt)、[部分审批拒绝](30-resumed/24-partial-approval-denied.txt)、[过期保护](30-resumed/24-expired-approval.txt) |
| 成品体验隔离 | 10 个阶段默认输入及最终版本实际运行；首次进入不初始化个人工程/学习记录；个人快照选择可用，体验与个人评测分别为 1/3 条记录 | [阶段结果](30-resumed/experience-stage-summary.json)、[首次进入](30-resumed/experience-first-entry-records.json)、[隔离](30-resumed/experience-evaluation-isolation.json) |
| 最终评测 | 当前规则通过 6/6、基准 5/6；任务成功另计为 4/6。刷新前后 JSON 字节相同；保存失败记录重放保留同一计划及摘要、完整 12 行。执行中取消保存 12 行，其中 1 取消、1 跳过，不算通过 | [评测证明](30-resumed/evaluation-ui-proof.json) |
| 最终独立包 | 实际点击下载，86 份个人源码逐字一致；离线安装成功。`pnpm verify` 为当前 6/6、基准 5/6。PID 99752 退出后由 31373 读取同一任务，从 report 继续至 complete，查询仅一次，确认本地文件 | [下载核对](30-resumed/final-package-download.json)、[验证输出](30-resumed/final-package-verify.txt)、[进程恢复](30-resumed/final-package-restart-proof.json)、[实际报告](30-resumed/final-package-report.json) |
| 交互 | 桌面/手机、深浅主题、分栏键盘与拖拽、复制/导出、错误和正文文件定位均走查；回看早课不回滚，显式检查点切换保留当前版本；Chrome Monaco 组合输入与提交得到单份中文文本后还原文件 | [分栏](30-resumed/splitter-keyboard-drag.json)、[输入法组合态](30-resumed/ime-composition-result.json)、[旧课回看](30-resumed/journey-old-lesson-no-rollback.txt) |

输入法验收使用浏览器原生 composition/commit 接口，不宣称测试了 macOS 候选词窗口或实体手机。模型保持模拟；MCP 独立包实际使用本机 HTTP 服务。没有向外部收件人发送报告，也未验证真实模型质量或费用。

## 修复与检查

- `2b262b3`：移除沙箱等待桥接结果时的零延迟轮询，改为事件唤醒并让出宿主任务；真实期限、等待、取消和资源上限不变。浏览器熔断由 40/45 恢复到 45/45。另约束手机工程、报告和任务选择框宽度。
- `8bee5f5`：编辑器显式使用 ES2022/DOM 标准库。Object.hasOwn/Array.at 正例无错误，错误赋值仍为 TS2322。
- `db900ee` 缓存同步修复：恢复检查点时同步已存在的非活动 Monaco 模型，保留 undo 历史；不改其他 URI 或工程记录。真实恢复流程修复前断言失败，修复后源码匹配、诊断为零，修订仅随两次显式恢复由 219 到 221。

本轮 16 项执行基础回归与 85 项流式、预算、分析、任务、重试和熔断专项通过；lint/build 通过。两次双轴审查及后续增量审查均无未解问题。没有重跑之前约 42 分钟的 817 项整轮，范围与旧记录分开。

证据：[运行器红色用例](30-resumed/scheduler-red.txt)、[85 项输出](30-resumed/runtime-regression.txt)、[语言服务](30-resumed/editor-library-browser-proof.json)、[缓存红](30-resumed/editor-checkpoint-red.txt)、[缓存绿](30-resumed/editor-checkpoint-green.json)、[lint](30-resumed/lint.txt)、[build](30-resumed/build.txt)。

较大的原始 JSON 使用无损 gzip 保存，文件原名、大小和 SHA-256 在[清单](30-resumed/compressed-artifacts.json)中；不是删除证据。初版验收辅助函数曾捕获旧课时索引，其错误观测已明确作废，不计为通过；最终结论来自实际导出的 108 份检查报告及逐文件核对。

## 仍未完成

1. 22 原 `localhost:4122` 的修订 16 / task-durable-v1，以及 26 原 `localhost:4126` 的失败与修复记录，当前可用 Chrome 配置中均未找到。当前读到的是更早草稿，已备份且未覆盖。历史 26 页 ID 为 `1808710150`，现有官方库存无该原表面；用户也无法确定原窗口。新学习路径覆盖相应功能，但不替代原现场连续性证据。
2. 旧实现工作树仍属于原聊天。本聊天 `list_artifacts` 为空，尝试附加集成树返回 `This worktree is owned by another task.`。最新置顶清单已无原任务，不能继续把置顶当作当前原因；应在原聊天处理可恢复归档。本轮未删除工作树或绕过归属保护。

原目录 59 份保护文件逐项哈希仍一致，见[最终保护核对](30-resumed/original-checkout-final.json)。没有合并原 main、推送或创建 PR。
