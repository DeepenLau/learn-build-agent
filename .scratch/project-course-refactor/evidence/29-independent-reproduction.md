# 29 独立代理复现

结论：另一代理仅按包内 README.md、GRADUATION.md，在新目录完成安装、启动、`pnpm verify` 和失败结果核对。当前工程规则 6/6；固定基准 5/6，基准的错误金额被评测发现。此次不是真人试学，也不是浏览器/UI 验收。

- 包：`/tmp/accept-graduation-HchVzi/project.tar`；SHA-256 `3ced67efdb395e37a02907c0479ca4a0e42fd0cb4fdc7651bbd51a192742aff0`。
- 新目录：`/tmp/project-course-29-reproduce.X6cGl1`。未查仓库实现，未修改包内 project/base 源码，未读取或改写用户原有存储。
- 环境：Node `v24.16.0`，pnpm `11.7.0`，符合 package.json 的 Node `>=22.13.0` / pnpm `11.7.0`。

| 实际命令/操作 | 结果 |
| --- | --- |
| `pnpm install` | 退出 0；安装 101 包，均复用本机 pnpm 缓存，生成 pnpm-lock.yaml。没有验证空缓存/离线安装。 |
| `pnpm start` | 启动成功，输出 `http://127.0.0.1:4102`；本次服务 PID 41745。 |
| `pnpm verify http://127.0.0.1:4102 graduation-evaluation.json` | 退出 0，状态 complete；两版各六例，共十二行。当前工程 4 success、2 partial；基准 4 success、1 partial、1 failed。规则通过不等于六个任务全部完整成功。 |
| 按文档核对错误金额失败 | `grad-wrong-amount`：基准 completed 却生成 19901 分，评测失败 `refusal_evidence`；当前工程返回 `report_facts：金额、筛选范围或来源与查询事实不一致`，预期拒绝规则通过。 |
| 按文档核对未批准交付 | 两版 `grad-pending` 均返回 `report_not_approved`，`deliverAttempts=0`、文件数 0。该证据来自评测的内存效果夹具，不冒称磁盘交付。 |
| 同名输出保护 | 重复同一 verify 命令退出 1，`EEXIST`，没有覆盖原评测文件。当前 CLI 会先跑完整十二行再拒绝已存在的输出路径；建议启动前检查路径，避免无效重复计算。 |
| Ctrl+C 停止服务 | 会话退出 0；随后 ps 查本次服务/启动器/verify PID 均无输出，4102 无监听。 |

证据：目录中的 `install.log`、`verify.log`、`verify-existing.log`、`graduation-evaluation.json`、`reproduction-summary.json` 和安装生成的 `pnpm-lock.yaml`。评测 JSON SHA-256：`8962bea5873169da3854f92fe7513eeadce75b1d35cb9d40b9912e5193607b8c`。

包内说明足以完成本次 CLI 路径，无须补查实现。未打开浏览器、未做下载按钮/截图/真人试学、未请求付费模型，也未独立复验持久任务的新进程恢复或实际磁盘报告；这些不能由本次评测代替。
