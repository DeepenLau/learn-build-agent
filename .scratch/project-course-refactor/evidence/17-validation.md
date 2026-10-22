# 17 验证记录

分支 `codex/project-course-17`，独立工作树 `/Users/deepen/.codex/worktrees/project-course-17/learn-build-agent`。已合入 `badd109`（21），合并提交 `c06f7fc`；原始工作目录未修改。

## 核心与教学

六课 order 700–750 依次覆盖内存状态/顺序与有限循环、JSON、实际保存、源码与模式复核、审批恢复、未知交付。早期结果明确标为未持久化；每课保留可运行起点和真实源码引用。正文说明已有 main/contracts/report.ts/report-approval.ts 的必要修改，不把“补入文件”说成自动接线。humanizer 通读及父独立审读后修正了内部票号、提前提供的校验范围和 DAG 选修边界。

同一可编辑 TypeScript 的 task-progress、task-snapshot、task-run、task-approval 执行阶段推进、字段校验、保存及恢复规则。报告仍由模型生成，复用原 parseReport 与事实契约；composeReport 接收已经保存的事实，不重查已完成查询。可信宿主只提供当前非秘密身份、作用域、CAS、运行锁和存储；批准与稳定效果继续使用 16 的账本。任务不与工程代码检查点、会话或偏好共用记录。

恢复会核对 schema、ID、必要字段、位置/事实/报告一致性及当前 sourceDigest。需要模型的步骤还核对原模式与当前有效配置；真实任务缺配置可以读取旧事实，不能自动按模拟推进。无有效模型身份时也不能创建新的真实任务。记录不含 Key、Worker、Signal、连接或计时器。

既有 confirmed 回执不再次交付；requested/unknown 进入 needs-review，拒绝靠重新审批重发。任务缓存里的 complete 不能覆盖当前未知账本。保存失败不返回恢复成功。批准、拒绝、撤销、取消和有效期都在恢复路径重新读取，最终参数仍由报告核心和宿主交付边界复核。

## 命令与验证边界

| 命令/范围 | 结果 | 证据 |
| --- | --- | --- |
| `pnpm test`，合并 20/23 后 | **524/526，exit 1**；两项既有 wall-clock 断言失败，详见下文 | `17-tests-concurrent.txt` |
| 原分析资源用例单独运行 | 1/1，原额度/断言，exit 0 | `17-resource-isolated.txt` |
| 同一分析/MCP/任务共享套件串行 | 24/24，exit 0 | `17-shared-before-21.txt` |
| 合入 21 后，`tsx --test --test-concurrency=1 tests/project-analysis*.test.ts tests/project-mcp-http.test.ts tests/project-tasks*.test.ts` 对应明确文件集合 | **42/42，exit 0**，含两个原失败用例 | `17-shared-final.txt` |
| 最终六课 guide 定向回归 | 12/12，exit 0 | `17-guides.txt` |
| 全注册课时语义类型审计 | 81 课、162 份起点/参考、109 源码版本，0 诊断，exit 0 | `17-types.json` |
| 个人续写工程语义类型审计 | 全部 25 文件，0 诊断，exit 0 | `17-personal-types.json` |
| `pnpm lint` | exit 0 | `17-lint.txt` |
| `pnpm build` | exit 0 | `17-build.txt` |

并发全量失败分别是 `project-analysis.test.ts:78` 的 `elapsedMs < 1800` 与 `project-mcp-http.test.ts:25` 的断线 `elapsedMs < 3000`。原日志保留，未改大 deadline、断言或跳过用例；在原代码和额度下，单项与串行共享套件均通过。并发调度敏感性仍是整体测试运行的限制，不能把这次全量写成全绿。最终 42 项还覆盖 21 分析修复/回归与任务能力不泄漏到 analysisOnly、MCP query 的边界。

红绿记录覆盖查询检查点、审批回执、坏状态/原模式、失效 owner、短暂空 owner、当前未知账本、updatedAt 与存储诊断。公开检查能拒绝类型断言代替校验、假保存、源码/模式检查缺失与交付重放，同时接受等价循环。检查输入随计划冻结，变化数据与故障只通过公开输入或受控 IO 边界注入。

## 真实进程与文件锁

公共测试先保存查询，子 Node 在报告模型请求中被 SIGKILL。新进程复核死亡 owner，读回原事实，实际只生成报告而没有工具重查。另一个用例验证活进程的报告锁字节不变；旧所有者死亡后可以读取同一报告账本。

实际复现了 owner 文件创建到写完之间的窗口：空文件 20ms、完整活 owner 40ms、随后释放。旧逻辑立即报 lock_unknown；修复后有界等待，原用例通过。持续损坏的 owner 不删除，错误只给固定相对路径与停止服务/备份/处理锁的指引。未知存储错误中的合成秘密和绝对目录不会进入 guest、结果或事件。

## 个人网页续写与实际下载

Chrome 本任务新标签，localhost:4117。由 16 报告版本继续，真实编辑个人查询 prompt、报告语气与问题守卫，再补入任务文件并修改既有 main/contracts/report/report-approval。自己的查询、流式与预算文件保留。普通字符串、prepare 与 task-start.question 都经过同一个个人守卫。最终当前工程基准 `report-approval-v1`、修订 11，31/31 检查通过。

保存 query → 查询后 report → 真正刷新并逐字段读回相同记录 → 只执行一次 compose 模型请求、零工具调用 → 保存 pending → 再次刷新，报告、binding、expiresAt 不变 → 明确批准 → 交付。网页实际下载文件 866 UTF-8 字节，与账本预览逐字一致；requested/needs-review 真实刷新保留，再次继续只有 final 事件和同一个回执。Downloads 中该报告只有一份。

父发现的 updatedAt 问题经 fake clock 红例 `1000 !== 2000` 修复：每次成功保存统一更新 context.now。最终个人网页 pending、delivery、needs-review 分别为 1792684469780、1792684486743、1792684487429，后续重复读取不伪造新交付。

实际下载 `my-business-assistant (20).tar`：25 份 TS 与当前个人工程逐字一致；SHA256 `08d6a1326f24e9a4fa481b474adf6741e2177ed2e96bec439d34ac67e06fb5a2`。包中没有私人任务、偏好、会话或报告记录，包含最终恢复 README。依赖复用工作树中已安装的声明版本，通过独立目录 node_modules 链接提供；未重新联网安装。

## 下载包独立 UI

localhost:4217 实际 UI 开始另一任务，保存查询后真正停止旧 Node 并启动新进程，逐字段读回相同 query 结果和 sourceDigest。继续生成报告并登记 pending；再次停止/启动，审批绑定与有效期不变。批准后确认 `.course-reports/` 中的真实文件，再启动一个新进程重复恢复，仍只有一份报告和相同 confirmed 回执。

实际网页文件、批准预览、Node 报告文件三者逐字相同，均为 866 字节，SHA256 `f9e69b04ffcaa45aacc09c329ad57bbf5d6bdfae44583009e530a10d7e442813`。事实为 2026-10/华东/online、120000 分、s5、course-sales-v1。网页与本地各自创建任务及批准，没有跨宿主继承授权。

自动导出回归另把 task-run.ts 合法重命名为 my-task-run.ts，经历查询/报告/待审批/交付后的多次真实进程重启；确认丢失故障夹具保留已经实际写出的文件，重启后为 needs-review，不重写文件。该夹具模拟丢失确认记录，不冒称在精确磁盘写入指令处实际断电；SIGKILL 用例单独覆盖真实进程死亡。

## 截图与限制

父 IAB 另验证参考版本的 query/report 刷新、pending 刷新、实际下载/重复恢复。桌面 1440×960、手机 390×844 无页面横向溢出；手机只读/示例、检查禁用且隐藏任务操作。截图仅证明该课当时可见位置。父参考使用 updatedAt 修复前 sourceDigest（727c…44af），其 JSON 明确此边界；最终个人 UI 与 fake clock 验证覆盖修复后的时间更新。

没有外部供应商调用或外部收件人发送。模型内容使用课程模拟或受控适配器，程序验证不等于自然语言全文质量证明。网页 requested 不等于磁盘确认，本次另读实际下载文件；Node confirmed 证明本机服务写入和读回。生产工作流框架、跨宿主私密状态迁移、偏好驱动报告的最终组合不在本票，后者由 27 继续闭环。
