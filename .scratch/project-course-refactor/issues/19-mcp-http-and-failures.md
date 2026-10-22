# 19: MCP HTTP 连接、错误与权限边界

Status: resolved

**Parent:** [新课程实施规格](../spec.md)

**What to build:** 学习者对照 HTTP 与 stdio 运行同一工具，遇到协议错误、断线或权限拒绝时能定位并正确结束。

**Blocked by:** [18: 通过 MCP 完成同一销售查询](18-mcp-sales-query.md)

原草案编号：22。

- [x] 交付两种连接生命周期、协议/工具错误、断线、权限范围及 MCP 阶段挑战。
- [x] 实际 HTTP 服务验证建立、调用、取消与关闭；网页模拟通过不替代传输验证。
- [x] 未初始化、能力不足、未发现或未允许工具不执行；参数和返回契约仍校验。
- [x] 真实连接与模拟故障各有证据，导出包保持服务配置一致，退出后资源得到释放。


## Answer

交付 S6 五节小课（order 900–940）：同源查询切换 HTTP、协议与工具错误、断线与中断、授权和事实范围、范围校验挑战。每课保留可运行前后版本、聚焦实际函数的源码引用、全文件对照及统一行为检查，分别为 8/9/12/21/21 项。

- 复用官方 SDK 1.32.1 和原 querySales/querySchema/queryFactSchema、Agent 循环；学习者模块仍在隔离 QuickJS 中执行。真实 StreamableHTTPClientTransport/ServerTransport 与固定可信启动器的可读源码随网页与包交付。
- HTTP 每次初始化分配独立会话；terminateSession/DELETE 确认与 close 清理分别记录。两个会话互不串用，SDK close 后仍可访问原会话，DELETE 后才消失；405 不算终止成功。实际HTTP/stdio断线及时返回 mcp_connection，停止、超时和运行结束释放实际查询/服务PID、快照及端口，随后可重跑。
- 未初始化、无工具能力、未发现或未知工具均不派发。服务只接受捕获数据的只读 query_sales 和月份/地区/渠道参数；课程授权2026-09/10，格式合法的越界月份为 mcp_permission。固定本机URL、Host/Origin、重定向、请求/响应大小、会话和并行查询均受约束。合成Key未进入子进程环境、模型或导出状态。
- 原始JSON-RPC error、工具isError、连接中断和时间/用户中断分别留证据。错误地区、错误数据集、非法结果、工具描述与合成文档/网页投毒由程序边界拒绝；它们不扩大工具或数据权限。
- 个人工程保留原main/agent、输入守卫、指令、自定义查询/数据与服务描述，只补文件和本课接线。网页125000分/s5/my-mcp-sales及21/21通过，刷新仍保留报告。实际点击下载的24个源码逐字一致；干净离线安装后，36组实际HTTP/stdio正常/倒序/分批及故障、2次未授权月份和同一导入查询函数编辑/恢复通过。下载包实际界面标注HTTP服务，断线、停止无迟到回答与重跑通过。
- 合入13/14/16后保留会话items/onTurn/tools及独立报告RPC；专项HTTP会话追问得到上月线下50000分，完整历史和发现工具仍进入同一请求。

验证：全量 `pnpm test` **419/419**（exit 0）；随后新增的会话/个人接线专项 **2/2**、实际HTTP保护专项 **1/1**；最终 `pnpm lint`、`pnpm build` 各自 exit 0。**51课、102变体、69个独立源码版本**语义检查零诊断。各命令使用 `pnpm_config_verify_deps_before_run=false`。

证据：[验证范围与复现](../evidence/19-validation.md)、[全量测试](../evidence/19-tests.txt)、[源码审计](../evidence/19-source-types.json)、[实际下载包](../evidence/19-export.json)、[进程与环境探针](../evidence/19-process-probe.jsonl)、[个人网页](../evidence/19-browser.json)、[本地HTTP界面](../evidence/19-local-ui.json)、[父参考界面](../evidence/19-reference-ui.json)。父另检查桌面1440×960和手机390×844可见视口；手机只读、无横向溢出。图片及不采用的首次停止观察都在验证说明中明确范围。

边界：真实证据覆盖本机SDK HTTP/stdio与隔离执行；模型使用明确模拟，无付费供应商、真实数据库、任意远程服务或生产认证结论。课程授权月份不是MCP协议规则。专用浏览器页和4139/4140临时服务已关闭。
