# 24: 基础熔断、替代工具与部分交付

Status: resolved

**Parent:** [新课程实施规格](../spec.md)

**What to build:** 学习者遇到持续工具故障时暂停调用、有限探测，并选择有依据的替代结果或明确的部分交付。

**Blocked by:** [19: MCP HTTP 连接、错误与权限边界](19-mcp-http-and-failures.md)；[22: 有限重试、退避与人工交接](22-bounded-retry-and-handoff.md)

原草案编号：28。

- [x] 交付基础熔断、冷却探测、替代工具契约、恢复分支及预算受限交付挑战。
- [x] 连续失败后停止放大请求，冷却后的有限探测决定恢复或继续暂停。
- [x] 替代工具必须保持数据范围、字段与来源，不等价结果不能冒充成功。
- [x] 使用课程服务和故障即可完成必修，浏览器兜底及备用模型不成为依赖；报告说明剩余缺项。


## Answer

交付 5 节 S8 小课（1400–1440）：暂停持续故障服务、一次冷却探测、核对备用查询、保留部分报告、预算与恢复挑战。每课提供可运行起点、参考、真实源码引用、差异和当前工程检查。正文经 humanizer 通读，并明确已有 main/contracts/tools/agent/report/task/retry 接线；个人问题守卫、prompt、查询和报告风格继续保留。知识映射由集成维护者更新。

普通可编辑 TypeScript 保存每条自动链的连续故障、实际尝试与探测次数，2 次暂时失败后暂停，冷却后最多 1 次探测；权限与协议拒绝不触发备用读取。实际课程 SDK 服务产生安全结构化错误，网页使用内存传输，独立包实际执行 HTTP/stdio。备用工具返回 candidate，由同一查询核心核对当前授权、完整条件、dataset、rowIds、金额与单位后才能进入事实记录。初始化失败仍关闭资源；任务创建、检查、已有事实编写和审批不提前连接服务。

模型继续撰写报告正文，程序核对事实和 missing 多重集（允许重排，拒绝遗漏、重复和改范围）。部分成果保存为 partial/handoff，明确缺项，不进入原完整报告审批或交付；原完整路径仍要求可信批准并复用同一回执。探测、等待、备用工具、正文和保存沿用原累计额度；running 恢复只交接，不能重新领取额度。普通检查以真实事实和模型正文为依据，合法的额外模型步骤可通过，不绑定参考实现的请求次数。

验证命令分别确认 exit 0：

- `pnpm exec tsx --test --test-concurrency=1 tests/project-circuit.test.ts tests/project-circuit-continuation.test.ts`：20/20，包括五课全部行为检查、实际停止/无晚到派发、权限、变化数据、零与空结果、缺项负例、24 步收尾预留、个人续写和挑战反例。见 [专项日志](../evidence/24-tests.txt)。
- 相关 MCP HTTP 生命周期、查询缓存、有限重试、任务、NUL 字符串与流式传输串行回归：54/54，见 [共享回归](../evidence/24-shared-tests.txt)。未宣称本次重跑全仓测试。
- 五课起点/参考输出、样例和引用：5/5；10 份课程源码及个人前后版本共 12 份语义类型检查，0 错误。见 [引用](../evidence/24-guide-references.txt)、[类型报告](../evidence/24-types.json)。`pnpm lint`、`pnpm build`、`git diff --check` 均通过，见 [lint](../evidence/24-lint.txt)、[build](../evidence/24-build.txt)。
- 真实个人导出包 51 个源文件逐字一致；4 个不同 Node PID 验证 partial-report → 重启仅编写部分正文 → 再重启保留原 handoff/余额/物理任务 JSON。更换请求数据后仍使用已保存的 7300 分、export-east 来源；同包完整报告经过可信批准，实际 927 字节文件逐字等于批准预览，重启后只有一份文件。HTTP 冷却单探测与 stdio 故障均实际执行。见 [验收说明与重跑入口](../evidence/24-export.md)、[导出记录](../evidence/24-export.json)、[物理任务记录](../evidence/24-final-task-records.json)、[实际报告](../evidence/24-actual-report.json)。生产构建后重新生成的归档 SHA256 与已执行包一致，见 [归档对照](../evidence/24-archive-match.json)。这是独立包内恢复，不是网页私密任务迁移；包不含任务、偏好、批准或凭据。

UI 验证有明确欠项：24 自有 Chrome 首次正常访问获允许，已从 22 参考起步，用实际 Monaco 输入保留个人守卫、prompt、查询与报告，运行前版得到 120000 分/s5；保存检查点、补入文件并完成 12 个旧模块及备用函数接线，修订 19，类型诊断可用。随后根代理对同 origin 的 IAB 首次访问被 saved permission/managed policy 拒绝，立即停止全部后续 UI 操作，未换浏览器或端口。最终 24 UI 运行结果、页面检查、partial 刷新恢复、下载按钮及视觉/手机验收未完成，交最终验收 30 跟进；独立 API/CLI 证据不替代这些项目。详见 [浏览器边界](../evidence/24-browser-limits.json)。仅使用课程数据和模拟模型，无真实供应商或生产备用服务质量结论，无外部收件人发送。

## Comments

- 2026-10-23：集成无冲突，26 项定向回归、runtime/lint/build/diffcheck 通过；MCP 安全错误与 NUL 字符串路径均保留。最终 UI 欠验已加入 30，见[合并记录](../evidence/24-merge-validation.md)。
