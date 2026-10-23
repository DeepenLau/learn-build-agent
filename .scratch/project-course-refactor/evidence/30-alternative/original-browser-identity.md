# 22 / 26 原浏览器身份核对

核对日期：2026-10-24，Asia/Shanghai。只读本任务已有证据与原根会话工具记录；没有操作浏览器、读取浏览器内部数据库或读取当前页面存储，也没有修改仓库。

## 结论

**可以证明：22 与 26 的原验收标签都曾属于官方 Chrome extension 实例 `2692b712-8715-4451-bb9e-94c0263f748f`。** `e88695b8-8ef3-4c21-b64b-a084bc2461e8` 下的 4126 是另一张“26 评测续验”标签，不能当原 26 页。

这只能证明历史浏览器实例映射；**不能证明原标签或原持久数据现在仍存在，也不能直接证明此库存时刻22已到修订16**。原22的修订16、task-durable-v1和task ID由已存验收报告提供，库存记录本身只包含页地址及标签组。

## 直接证据

来源文件：`/Users/deepen/.codex/sessions/2026/10/22/rollout-2026-10-22T10-51-07-01a16184-fa7f-7db0-b041-f9a4473d8eb6.jsonl`

- 第9536行：`mcp__cua_repl.js` 调用 `await cua.getState();`。
- 第9539行：该调用的官方库存结果，时间 `2026-10-22T17:55:51.645Z`（北京时间2026-10-23 01:55:51）。
- 调用关联ID：`call_b66147e41f8d47b5bb3b3b26d8938b60`。
- 仅与本任务相关的结构化摘录：`/tmp/project-course-origin-metadata.json`。已排除其它网站及应用库存。

| 现场 | 当时browser ID | extensionInstanceId | tab ID | providerTabId | 页面 |
| --- | --- | --- | --- | --- | --- |
| 原22 | 1 | `2692b712-8715-4451-bb9e-94c0263f748f` | `1808710147` | `["e7acc4bb-56c0-45b8-bdb0-b170e7d08ab5","1808710147"]` | `http://localhost:4122/project/retry-handoff-challenge`；标签组“🔁 Retry 22” |
| 原26 | 1 | `2692b712-8715-4451-bb9e-94c0263f748f` | `1808710150` | `["e7acc4bb-56c0-45b8-bdb0-b170e7d08ab5","1808710150"]` | `http://localhost:4126/project/evaluation-trace`；标签组“🧪 26 工程评测” |
| 另一26续验页 | 2 | `e88695b8-8ef3-4c21-b64b-a084bc2461e8` | `1808710156` | `["ffa3e39b-cfd0-4f22-9137-9e8d1399e3b2","1808710156"]` | `http://localhost:4126/project/evaluation-comparison`；标签组“🧪 26 评测续验” |

库存没有返回这些浏览器的 `profileName`，不能推断人类可见的Chrome配置名称。browser ID属于当时库存，不能复用历史编号。

## 与现有验收记录的交叉核对

证据根目录：`/Users/deepen/.codex/worktrees/project-course-integration/learn-build-agent/.scratch/project-course-refactor/evidence/`。

- `26-validation.md`明确记载原个人页`1808710150`，并记载重排后找到原页、实际reload、失败/修复重放与实际下载；这与库存中的2692…实例直接相符。
- `22-validation.md`记载修订16、36个源码文件、task-durable-v1、任务ID`93bf144a-bc1c-40e6-b57a-8339816f7ada`，但没有记载tab ID；本次找到同课程原验收标签`1808710147`的官方映射。
- `30-resumed-validation.md`记录上次续办只找到22修订10/analysis-checked-v1及26修订1/report-approval-v1，未找到原现场。该结果不否定上述历史映射，也不证明数据损失。

## 后续可用的最小动作与边界

若根代理当前官方库存中仍能按 `extensionInstanceId` 选择2692…，可在该受支持实例中按原origin核对；不要按旧browser编号或仅按相同URL认定身份。新打开标签本身不能证明数据连续性，仍需核对旧源码/修订/任务与失败记录。

若同一实例只有更早草稿，应保留现状并如实报告；本次历史记录不能重建完整原store，不能据此重种数据后声称找回。未检查当前页面，未验证任何新的课程执行或UI完成条件。
