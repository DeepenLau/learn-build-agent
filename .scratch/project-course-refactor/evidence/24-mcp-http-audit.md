# 24 独立 MCP HTTP 审计

只读仓库，全部脚本和结果仅写 `/tmp`。未更改任务状态、核心文件或生成资源；未使用浏览器、未访问被拒绝的 origin。

## 执行

- 工作树：`/Users/deepen/.codex/worktrees/project-course-24/learn-build-agent`
- 分支基线：`f4f3bba`（实现中的未提交源码）
- 捕获工程：`circuit-complete-v1`
- 捕获源码摘要：`610582d1c805d4b650f9f6129b948895d71e79cbc76378b41c4bcb6669fe9880`
- 命令：`pnpm_config_verify_deps_before_run=false pnpm exec tsx /tmp/project-course-24-mcp-audit.ts`
- 退出码：**0**
- 脚本：`/tmp/project-course-24-mcp-audit.ts`
- 完整结果及源文件散列：`/tmp/project-course-24-mcp-audit.json`
- 日志：`/tmp/project-course-24-mcp-audit.log`
- 执行开始与结束的 11 个相关源文件散列相同，`changedDuringRun=[]`。

## 已验证

1. `startMcpHttpService` 与 `createHttpMcpClient` 使用真实 loopback Streamable HTTP 和 MCP SDK 完成初始化、发现、调用。
2. `mcp-circuit-down` 中，服务返回 JSON-RPC `-32005`，客户端只暴露安全 `McpBoundaryError.code=mcp_unavailable`。执行轨迹中的外部 message/data 已脱敏，未出现故障夹具原文 `private-peer-fixture`。
3. 同一持续故障服务收到 `2026-11` 查询，仍返回 `-32003` / `mcp_permission`。暂时故障没有覆盖权限拒绝；这两次请求都没有进入 `createQueryRunner` 的业务 call 执行。
4. `mcp-circuit-recover` 初次同范围查询确实失败，实际等待 650 ms 后再次调用。第二次通过 `createQueryRunner + executeSandbox` 实际执行查询，返回 7300 分、online、`audit-online`、`http-audit-24-v1`，排除了 offline 的 9900 分。
5. 当前可编辑 `circuitProject` 经 `ExecutionOptions.mcp` 接真实 HTTP 客户端运行观察输入：三次查询仅发送两次远端 `tools/call`，状态为 open、连续失败 2 次。备用工具实际执行，返回原数据的 7300 分与对应来源。第三次未放大远端请求。
6. 显式 `terminate` 返回 `terminated:true`；随后 close 返回成功。再次请求被本地 `mcp_closed` 拒绝。每个服务的 dispose 恰好调用一次，重复 cleanup 幂等；服务关闭后真实 fetch 连接失败，监听已释放。

没有发现需要修改的可复现 MCP HTTP 边界缺陷。

## 建议纳入最终公开用例

- 保留一条真实 HTTP（非仅 InMemoryTransport）的 `-32005`/`-32003` 分类及零业务查询断言；当前脚本可作最小模板。
- 在 owner 最终工程中验证 `primary/backup` 包装数据的两端传递、本地不等价镜像与 missing。此脚本只以普通 dataset/rows 快照验证传输，不替代后续替代来源及部分报告规则验收。
- 最终 `prepare:export` 后再验证独立包的实际 HTTP 子进程：本审计直接导入当前 TS 源码，刻意没有重建共享生成资源，不能替代最终 tar 的运行证据。
- 单次半开探测、失败再暂停、Stop、累计额度与任务恢复由 owner 的业务公开测试覆盖；这里的 650 ms 是服务故障窗口验证，不冒充完整任务预算或持久化验证。

未做真实供应商、浏览器视觉、独立 Node 重启或完整部分报告验收；这些不在本次只读 MCP 探针范围内。
