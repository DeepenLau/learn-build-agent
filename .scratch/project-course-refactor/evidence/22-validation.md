# 22 验证记录

基线 `fca7cd3`，交付前已同步集成 `7ebdefe`。分支 `codex/project-course-22`，独立 managed worktree `project-course-22`。未改原始脏工作区，未创建 PR。

## 实现与红绿

- 五课：`classify-retry-failure`、`wait-within-retry-budget`、`carry-retry-allowance`、`handoff-verified-results`、`retry-handoff-challenge`，S8 顺序 1200–1240。各有普通入口样例、实际源码引用、递进版本、检查及个人旧文件接线说明。
- 可编辑 `retry-contract/policy/run.ts` 与已有任务核心保存原问题、每次模型尝试、实际工具/分析回执、安全首错、事实、未完成位置、影响身份与累计消耗。仅模型请求自动退避；它只生成建议，没有业务副作用。分析仍走原片段修复与两次执行上限；报告交付仍由原审批及效果账本处理。
- 安全错误白名单通过真正 QuickJS 桥；只减不增的 `resources` 接口与已有 deadline/AbortSignal/steps/output/analysis 限制共用同一运行。0 不回退默认值，非法数值/未知键拒绝，analysisOnly/mcpQuery 无该能力。
- 同一任务相同 code 累计三次停止，换文案、helper 或恢复不清零。`running` 在派发前保存；中断未结算时，下次仅保存 `handoff`，标明消耗不确定，禁止自动重启。人工停留不计执行时长；正常阶段记录实际运行增量，并为最后 save 预扣一个步骤。
- 父审计发现恢复缺 `retry` 会由默认值重新开链，公共红色用例已复现。现在恢复 schema 要求字段存在，只有 `createTaskState` 调用 `initialRetry`；缺记录为 0 请求、0 保存，旧记录原样保留。个人续写和课程明确新增 `task-snapshot.ts` 的既有文件改动。
- 真实计时发现 1150 ms 的定时器曾在 1149 ms 返回。未放宽断言；`waitForDuration` 在回调时复核剩余时长，原信号取消后不再等待。保留原失败和修复后证据。
- 分析双失败的交接保留两条 `analysis_validation` 与各自 `analysisId`，firstError 保持最早错误，不退成 unfinished。修复不另获权限或额度。
- 最后补齐三个核心入口守卫：只有 ready 可创建 retrySession，只有 running 可调用该会话包装的模型或工具。公开反例在 catch 后再次调用旧模型 helper、重建 session、调用旧工具 helper；红色用例确实多派发，修复后仍为 3 次模型、0 次工具。不能只依靠 task-run 的外层检查。

## 命令与退出码

| 命令范围 | 结果 | exit |
| --- | --- | --- |
| 串行共享专项：retry、retry-export、project-models、query-cache、analysis-repair、tasks、project-execution、execution、models | 初跑 100 项，99 通过；唯一失败为旧模型课绑定“本次不自动重试”的文案断言 | 1 |
| `pnpm exec tsx --test tests/project-models.test.ts` | 旧课检查改为真实一次请求、零 wait，保留安全代码及明确时长；10/10 | 0 |
| 五课 guide 专项 | 普通起点/参考、实际引用、等价实现与固定答案负例，10/10；最后三个守卫之前 | 0 |
| 最后三个入口守卫及相关核心回归 | 闭链 helper、同类错误、累计请求、分析双失败、缺失 ledger、新运行不重启，6/6 | 0 |
| 最终五课普通入口与源码引用 | 最后守卫增加源码行后复验，5/5 | 0 |
| 临时语义审计 `/tmp/project-course-type-audit.mjs` | 最终 92 课、184 起点/参考、122 个源码版本，0 诊断；含负控制 | 0 |
| 临时个人语义审计 | 最终前后两份工程，新增后 36 文件，0 诊断 | 0 |
| `pnpm lint` | 最终代码通过 | 0 |
| `pnpm build` | 最终生产构建通过 | 0 |
| 浏览器实际包和当时构建的逐字比较 | 799744 bytes 相同；该包在最后三个守卫之前 | 0 |
| 最终公开导出器生成包、真实新进程执行及恢复 | 最终 36 源码逐字一致；两个不同 PID；恢复只有 final，磁盘字节不变 | 0 |

所有 pnpm 命令使用 `pnpm_config_verify_deps_before_run=false`。共享专项原失败日志保留；旧模型课修复只影响其检查，未重复无变化的其余 90 项。最后的三个守卫以新增公开红绿及相关 6 项复验，未声称重新跑过全部仓库 `pnpm test`。新重试公共文件原 16 项与真实导出新进程用例在共享专项中通过；新增第 17 项验证关闭 helper 后不能派发。

## 权限拒绝前的个人网页与实际下载

通过真实 Monaco 键盘编辑，以个人任务工程继续：保留输入守卫、自写 prompt、查询实现与报告规则，先补 11 个新文件，再修改明确的已有接线。个人工程编辑修订 16，26/26 课时检查通过。任务 ID `93bf144a-bc1c-40e6-b57a-8339816f7ada`，此时 sourceDigest 为 `8bcd4d3bf8aa8c7b42d97b6f1d985ec6f4d20c25ab537e5c7aaec3007bf22b16`。

网页真实查询取得 120000 分、2026-10 华东线上、s5、course-sales-v1，之后三次 network 失败。四条模型尝试（一次成功、三次失败）、一条真实工具回执与首错保留；实际刷新后状态逐字段相同。检查中的重复继续没有新的模型请求。

实际下载 `/Users/deepen/Downloads/my-business-assistant (24).tar`，SHA-256 `1e81fa122369860cb194a226d60edbad4e5dfc9116cac1a2bee1384827ac2020`。36 个 TypeScript 文件逐字一致，manifest 保留实际当前 `task-durable-v1` 基准。这个包在最后三个关闭守卫之前，不能称为最终源码版本。

该实际包在 `/tmp/project-course-22-final-package` 启动。权限拒绝前通过本地 UI 执行同一问题与故障，来源摘要与网页一致，事实数组及四次尝试一致。实际 `.course-tasks/records.json` 已读回。服务从 PID 15740 真正退出，再由 PID 19273 启动；随后仅通过已有公开执行 API 验证读取及两次继续，三次均只有 final，修订仍为 13，磁盘记录字节不变，SHA-256 `ac5425f1ebbce862098883472a327225e4a75ffae0e0eb76719e5cb854a97109`。该 API 验证是独立包执行证据，不是页面视觉复核的替代。

## 最终源码包与新进程证据

浏览器权限拒绝后，没有再次访问网页。最后三个关闭守卫由公开 `createProjectArchive` 导出到 `/tmp/project-course-22-final.tar`，800256 bytes，SHA-256 `e1205ed9ba6119c5ef40d823832d17828e505e82ffa1df46061a42099082c314`。它与上述浏览器下载包仅 `project/src/retry-run.ts` 不同，差异就是三个入口守卫；没有替换 UI、模拟器或其它业务核心。

最终包解到 `/tmp/project-course-22-delivery-package`，36 个源码文件与最终个人工程逐字一致。实际 Node 执行 sourceDigest 为 `bfa71887879b122d1ffcdc6653941e7c2141b1a265d175851e446e4b69ea53b3`，得到同一 120000 分、线上范围、s5 与 course-sales-v1，四条模型尝试及一条工具回执。PID 56590 真正退出后由 PID 56668 启动，恢复同一任务只有 final，状态与磁盘记录字节完全相同。最终证据见 `22-final-export.json`，没有把 CLI 导出称作新的浏览器下载。

自动化导出用例另用四个真正新 Node 进程验证：保存查询→新进程报告断线→新进程 handoff 无重查，以及实际 wait 后 `/api/stop`→再启动新进程仅交接。该用例重命名 retry 模块，能力不依赖固定文件名。

## 限制与清理

- 根代理最终页面复核被浏览器保存权限/托管策略拒绝。没有更换端口、浏览器或代理绕过，也没有补采视觉截图。保留此前个人 UI 功能证据；最后三个守卫没有新的浏览器交互或最终截图证据，不声明最终桌面/手机视觉验收。
- 默认模拟只替换模型响应，查询、分析执行、等待、存储、取消与恢复真实运行；没有测试真实供应商账户/模型质量，没有向外部收件人发送。
- 不自动恢复半次请求；人工交接后的重新授权或迁移需要明确决定。本课不提供通用跨会话限流或任务迁移引擎。
- 自建 Chrome 两个标签已关闭，4122/4222 服务与最终验收子进程已停止，未动根代理 4100。
