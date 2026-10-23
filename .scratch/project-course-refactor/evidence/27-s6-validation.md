# 27：S5 → S6 累计切片

继承本分支 S5 `43685c3`。MCP/HTTP 十课参考、起点、课版本与检查版本同步为 v2；体验平台另由 `540a424` 引入，尚未接最终路由，也未宣称 UI 已验收。27 保持 claimed。

## 接线与红绿

- S6 现在继承完整 durableTaskProject，保留 main 的字符串聊天、偏好、观察、报告与 task 命令。新增普通 TS `queries.ts` 的 `withQueries` 只负责选定查询工具的准备与关闭，回调仍调用原 runAgent。
- `answerQuestion` 在该查询生命周期中保留记忆、配对历史、预算与会话保存。显式观察继续原独立记忆语义，也经同一生命周期查询。初始化课仍本地读，发现课发送实际发现描述但仍本地读，第三课开始通过 MCP 查询。
- 公开红灯先复现原 S6 丢会话，随后验证追问 901 分与任务恢复；task-start/inspect、审批、仅从旧事实 composeReport 不创建 MCP 连接。审读又复现观察分支漏注册导致 memory_no_evidence，已红→绿并加入两组最终课程挑战。
- 个人续写从实际个人 S5 工程出发，补新文件并修改窄接点；保留其 main 内自行组装 S3 的等价写法、输入守卫、prompt、查询、数据、记忆、报告和任务。未替换为参考 main。

## 验证与范围

逐条命令确认 exit 0：

- `tests/project-mcp-course.test.ts` + `tests/project-mcp-http-course.test.ts`：13/13，含十课原协议检查、故障起点拒绝、个人最小接线、HTTP 关闭/错误/授权与已有会话合同。此轮在追加观察保存行之前完成；之后公开观察测试 1/1，最终版本2的两挑战 14/14 与 28/28 已重新完整运行，见 27-s6-final-checks.json。
- 新累计公开测试验证实际 MCP 查询、选定会话追问、持久任务读回，以及无查询阶段不连接。对应 red/green 日志保留。
- 20 份 S6 starter/reference 虚拟源码，实际 Zod v3 声明，0 类型错误；此后只更新课程文字与版本元数据。
- `tests/project-cumulative-export.test.ts`：1/1。实际个人源码逐文件等值归档，真实 SDK HTTP；首次 125000 分查询后以“那上个月呢”保存任务，再切线下会话并纠正偏好。新 Node 进程恢复仍取线上 100000 分 / s1；另一个新进程只用旧事实写报告，实际请求包含新偏好，当前会话文件原文字节不变。批准后实际文件读回报告完全一致。此测试复用已安装依赖，独立安装由下一项验证。
- `pnpm accept:mcp-http`：完整个人工程离线安装成功；HTTP/stdio 共 36 场景、2 授权月份检查与编辑查询守卫全部通过，两端同值。未使用 live provider。
- `pnpm lint`、最终 `pnpm build`、`git diff --check`：通过。build 已包含独立体验平台切片。

当前完整 S6 参考 50 文件 / 90361 UTF-8 字节，未放宽工程或运行限额。humanizer 全文审读十课，代码引用改为实际 queries/conversation/观察入口，并说明等价个人 main 的必要接线。所有证据是公开运行、协议或后端包验证；尚无新的27浏览器现场，既有受拒 origin 的欠验仍属于30。
