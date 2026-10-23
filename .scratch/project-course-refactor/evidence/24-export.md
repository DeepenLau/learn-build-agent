# 24 个人独立包验收

最终执行：`pnpm_config_verify_deps_before_run=false pnpm exec tsx /tmp/project-course-24-export-accept.ts`，**exit 0**。没有修改仓库、重建共享资源或使用浏览器。

- 基线：`3289103`，捕获 `continuedCircuitProject()` 的个人源码。
- 工程：`circuit-complete-v1`，51 个源文件，`project/` 与 `base/` 每个文件均逐字核对。
- sourceDigest：`0786a6f4f698b2e534deda2a18f4d549c7d694eadd0dcba520065d7e250a4863`
- 实际包：`/private/tmp/project-course-24-export-QLstyT/project.tar`
- 包大小：1,018,880 bytes。
- SHA-256：`880738e5950c20c7d6ecbfc860eb32339c41bb3c43688284d218d20a02778963`
- 原始脚本：`/tmp/project-course-24-export-accept.ts`
- 汇总：`/tmp/project-course-24-export-accept.json`
- 日志：`/tmp/project-course-24-export-accept.log`

## 实际运行

同一份包完成全部部分任务与完整任务。`/api/run` 支持显式 data，故没有修改个人 sources 模块：部分任务注入 `{primary, backup:null}`，主来源含华东 7300 分、华南 4200 分及应排除的线下 9900 分。原输入守卫实际拒绝“私密输入”，模型请求保留个人 prompt 和报告指令。

| 实际服务 PID | 执行与断言 |
| --- | --- |
| 15357 | 新建部分任务不连接 MCP；真实 HTTP 查询华东成功、华南遭课程故障，保存 partial-report、7300 分、export-east 和华南 missing。物理 TaskJSON 与返回状态/修订完全相同。 |
| 15443 | 旧进程已退出后读取原状态，零模型/工具/MCP。下一阶段仅一次模型编写 partial；即使本次传入每行9000分，仍使用保存的7300分。进入 partial/handoff，approval为null。 |
| 15501 | 再次重启后重复继续只有 final；状态、余额及整个 TaskJSON 字节不变。部分任务请求完整审批被 partial_handoff 拒绝，报告列表仍空。随后同包正常完整任务完成查询、报告、pending、可信review批准和实际文件交付。 |
| 15645 | 再次重启，完整任务不重新查询/写报告，复用原 confirmed 回执且只有一个实际报告文件。随后实际 HTTP 冷却探测与单独 stdio 故障实验通过。 |

四个服务进程均按 SIGTERM 正常退出，exitCode 0，没有强杀回退。所有运行使用原导出预算，未放宽时限或断言。

部分任务的 report.missing 保留原 callId、fallback_unavailable 和华南 online 条件，成功事实为 export-circuit-v1 / export-east / 7300 分。完整报告的 completeness 为 complete，missing为空。

实际文件：`/private/tmp/project-course-24-export-QLstyT/.course-reports/report-859c0493fa6f7aec8fdeb9e2.json`，927 bytes，SHA-256 `c2fcd9d620298b72b5c02bbc367a70bcba59ee5a0c4e85aae4d63811bcfd7397`。文件逐字等于批准时的 artifact，重启后文件内容不变且报告文件数量为1。

HTTP观察脚本实际执行两次失败、650ms等待、并发查询与后续读取：probes=1、remoteAttempts=4、phase=closed，只有一个真实probe。单独stdio实验临时切换导出目录中的 mcp-transport 配置，观察2次失败后open、第三次不放大远端请求。该实验后恢复配置原字节，再读取原完整任务，sourceDigest匹配；最终51个源码文件仍与原个人工程逐字相同。正常与部分任务期间没有修改源码。

## 可直接复制的原始证据

根目录均为 `/private/tmp/project-course-24-export-QLstyT/`：

- `partial-query.json`、`partial-query-records.json`
- `partial-inspect-after-restart.json`
- `partial-compose-after-restart.json`、`partial-composed-records.json`
- `partial-repeat-after-second-restart.json`、`partial-approval-denied.json`
- `complete-report.json`、`complete-pending.json`、`approved-record.json`
- `complete-delivery.json`、`complete-repeat-after-restart.json`
- `actual-http-cooldown-probe.json`、`actual-stdio-outage.json`
- `source-restored-inspect.json`
- `.course-tasks/records.json`（最终SHA-256 `ff92312275bc2ade4d541c05fd1814359566b02b6b7f8d407a0c20bbc4d17f65`）
- 上述实际报告文件，以及 `server-1.log` 至 `server-4.log`。

## 范围

这是公开导出器生成的实际独立包和真实进程/协议/文件证据，不是浏览器下载或视觉证据。模型使用课程模拟，MCP HTTP/stdio、查询计算、状态保存、审批、文件写入与重启均实际执行。使用已有私有 node_modules 符号链接，没有执行新的离线安装；没有真实供应商、外部收件人或新浏览器操作。临时包、记录与日志保留供 owner 归档，所有服务进程已关闭。


## 仓库内重跑入口

便携脚本 [24-export-accept.mjs](24-export-accept.mjs) 保留已执行断言，仅参数化仓库与输出路径并移除 TypeScript 类型标注。该副本通过语法检查和 lint，未再次执行。仓库根目录可运行：

```sh
pnpm prepare:export
pnpm exec tsx .scratch/project-course-refactor/evidence/24-export-accept.mjs "$PWD" /tmp/project-course-24-export-rerun.json
```

本次实际验收仍以本文开头的已执行脚本及日志为准。生产构建后归档逐字对照见 [24-archive-match.json](24-archive-match.json)。
