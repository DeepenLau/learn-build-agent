# 18: 通过 MCP 完成同一销售查询

Status: resolved

**Parent:** [新课程实施规格](../spec.md)

**What to build:** 学习者使用自己接入的 MCP 客户端和课程服务完成原来的查询任务，并核对与本地函数一致的事实。

**Blocked by:** [11: 多工具调用与有限 Agent 循环](11-bounded-multi-tool-loop.md)

原草案编号：21。

- [x] 交付函数/客户端/服务端分工、JSON-RPC 配对、初始化协商、发现和 SDK 两端调用的课程切片。
- [x] 实际启动课程提供的 stdio 服务，发现允许工具、调用并关闭；数据库不作为前置。
- [x] 注册自己的查询函数，保持参数、金额、单位和来源契约，网页协议模拟与实际服务调用分别标注。
- [x] 导出工程带可启动的课程服务和说明，同一核心能切换适配方式而不改问答逻辑。


## Answer

已交付 S6 的五节小课（order 800–840）：初始化与 JSON-RPC 配对、发现与允许范围、注册同源查询、文本/结构化事实校验、参数转发与真实服务挑战。每课有可运行前后版本、当前源码引用、完整文件对照与统一行为检查；正文区分已提供的 SDK 脚手架和学习者可编辑模块。

- 直接锁定官方 MCP SDK 1.32.1。网页使用 SDK InMemoryTransport 协议模拟；下载包用固定 Node 命令启动实际 StdioClientTransport / StdioServerTransport 服务。实际初始化、能力协商、发现、调用与关闭均已验证。
- 合入 12 后，MCP 注册复用原 `querySales`、`querySchema`、`queryTool`、`queryFactSchema`；远端结果仍进入本次事实 Map。地区汇总与比较继续原本地工具，问答循环仅接受发现后的工具描述，不另写业务计算。
- 未初始化、无工具能力、未发现、未知工具和任意命令参数均拒绝。正常事实核对金额、分单位、筛选和来源；文本回退经 JSON/Schema 校验，冲突或坏格式为 invalid_result，工具失败保留 data_unavailable。
- 个人工程从上一阶段继续：保留输入守卫、prompt 文件注释、自定义数据/查询注释，补文件后按导读接线；网页 7/7 检查通过。实际下载 21 个源码逐字一致，干净离线安装后的 13 组渠道/排名/比较/故障场景与同核心结果相同；local 切换与实际导入查询模块的编辑也验证通过。
- 服务不会 native import 学习者源码。查询在隔离 QuickJS 中执行；真实合成环境探针确认模型 Key 与其它合成凭据未继承。SDK 服务保留 HOME/PATH 等默认系统变量，查询进程使用 env:{} 但 macOS 仍可能追加系统变量，未宣称绝对空环境。
- 停止和超时确认实际服务/查询 PID 退出、临时源码快照删除、晚到事件不再写入，随后可以重跑。可信查询入口不占用学习者 64 文件/100 KB 额度，完整边界已回归。

验证：最终 `pnpm test` **317/317**；`pnpm lint`、`pnpm build` 各自 exit 0；**62 个**课程源码版本语义检查零诊断。个人描述进入实际模型请求另有专项断言通过。前述命令使用 `pnpm_config_verify_deps_before_run=false`，避免工作树依赖被非交互重装。

证据：[验证说明](../evidence/18-validation.md)、[全量测试](../evidence/18-tests.txt)、[构建](../evidence/18-build.txt)、[源码类型](../evidence/18-source-types.json)、[实际下载包](../evidence/18-export.json)、[个人网页](../evidence/18-web-personal.json)、[最终网页复跑](../evidence/18-final-web.json)、[本地 stdio 界面](../evidence/18-local-ui.json)。父代理另以 IAB 检查当前参考课桌面 1440×960、手机 390×844 的可见视口；图片范围与功能范围在验证说明中分别记录。

边界：验证了真实 SDK 与 stdio 进程，模型全部为明确的模拟响应；没有真实供应商调用、数据库或远程 HTTP MCP。HTTP 生命周期属于下一票。专用验收页和 4128/4138 服务已关闭。
