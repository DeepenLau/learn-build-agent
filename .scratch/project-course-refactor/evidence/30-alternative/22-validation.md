# 22 替代验收

在当前集成运行器、Node 24.16.0 上，使用公开 `executeSandbox` / `createFileTaskStore` 完成 **7 组正向断言 + 1 组负控制，19 个真实新 Node 进程**。具体集成 HEAD 记录在摘要 JSON。全部进程已退出，未开 HTTP 服务，未访问浏览器或浏览器内部数据库，未改产品源码、原任务磁盘记录或仓库。

## 来源与改动范围

- 实际浏览器下载包 `/Users/deepen/Downloads/my-business-assistant (24).tar`，SHA-256 `1e81fa122369860cb194a226d60edbad4e5dfc9116cac1a2bee1384827ac2020`。
- 最终关闭守卫包 `/tmp/project-course-22-final.tar`，SHA-256 `e1205ed9ba6119c5ef40d823832d17828e505e82ffa1df46061a42099082c314`。
- 两包只有 `project/src/retry-run.ts` 不同，差异恰为三个入口守卫；36 份源码中其他 35 份逐字相同。`id/version/entry` 均直接取实际包 `project.json`，不依赖旧临时 fixture 元数据。逐文件哈希及统一 diff 在 `project-course-22-alternative/source-proof.json`、`guard.diff`。

## 本轮结果

| 验证 | 结果 |
|---|---|
| 原独立包真实磁盘记录副本 + 原个人源码 + 当前运行器 | 读取、两次继续各在新 Node 进程执行；任务身份、修订 13、事实、首错、累计 4 次尝试完全相同，仅 final；0 模型、0 工具、0 保存，文件字节不变 |
| 原浏览器已保存 JSON 的恢复副本 + 原源码 + 当前运行器 | 保留原任务 ID `93bf144a-bc1c-40e6-b57a-8339816f7ada`；同样 3 个新进程、0 派发、0 保存、字节不变。明确为恢复副本，未声称找回原浏览器 store |
| 最终三个守卫源码 + 上述两个旧任务记录 | 两者均正确拒绝 `task_source_changed`；0 派发、0 保存、原记录字节不变。没有改摘要或重置账本来伪造迁移 |
| 最终守卫包已有真实磁盘记录副本 + 最终个人源码 + 当前运行器 | 3 个新进程读取与重复继续，final-only，任务、修订、事实、首错、次数与全部字节不变 |
| 新建真实 running 后在 wait-start 实际 SIGKILL，另一进程恢复 | 只保存一次 handoff，costUncertain=true；attempts/firstError/facts/toolAttempts/used/sourceDigest 全部保留，修订只 +1；再一个新进程重复继续 0 写入、字节不变 |
| 最终个人源码的关闭 helper 公开反例 | 在 catch 后依次复用旧模型 helper、重建 session、调用旧工具 helper；仍只有 3 次模型、0 次工具，handoff |
| 同一反例撤回三个守卫的负控制 | 使用旧下载包 retry-run.ts，实际发生第 4 次模型请求；证明正向结果不是反例未触发 |

原独立包记录 SHA-256 `ac5425f1ebbce862098883472a327225e4a75ffae0e0eb76719e5cb854a97109`；原最终包记录 SHA-256 `089b5ee6fa8176e1cfc423e983f38adee49195771aa75f039228b9a2fb228629`。两份原文件在全部实验后重新核对均未变。

## 证据与复现

- 主摘要：`/tmp/project-course-22-alternative-summary.json`。
- 每次新进程参数、PID、完整返回、写入及模型计数：`/tmp/project-course-22-alternative/`。
- 主脚本：`/tmp/project-course-22-alternative-driver.mjs`；子进程：`/tmp/project-course-22-alternative-child.mts`；负控制：`/tmp/project-course-22-alternative-negative.mjs`。
- 脚本读取当前集成运行器源码；所有状态与输出只在独立 `/tmp` 目录。无需重新构建或安装依赖。

未验证原浏览器页面连续性；旧任务按原摘要安全保留，源码变化时拒绝自动续跑是预期行为。模型故障为显式模拟，不代表真实供应商质量。
