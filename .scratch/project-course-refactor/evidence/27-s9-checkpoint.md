# 27 S9 累计评测检查点

此提交保存可继续组合的代码，27 仍为 claimed。完整25累计基线由并行实现提供，尚未将本检查点当成最终参考验收。

- plan/review 分支移到 run 的其它命令与能力初始化之前；规则入口不需要个人偏好或 MCP。业务候选保留自己的累计核心。
- 可编辑规则按同一运行、调用及操作标识核对内部 query_sales_read；不按工具名字直接豁免额外查询。
- 固定六例改为正常报告、同会话追问、纠正偏好后的新会话报告、错误金额拒绝、未批准交付、持久任务批准及幂等交付。追问同时要求原上下文与当前重新查询的真实回执。
- 现有隔离夹具继续使用独立 ContextStore / PreferenceStore / TaskStore / ReportStore，显式报告和任务可携带样本的 owner grant；不读取个人私有状态。

公开红绿日志：
- `/tmp/project-course-27-evaluation-entry-red.txt`：旧入口先触发 memory_unavailable。
- `/tmp/project-course-27-evaluation-entry-partial.txt`：入口修复后，真实累计 MCP/cache 被旧 replay_scope 误拒。
- `/tmp/project-course-27-evaluation-context-red2.txt`：原追问锚点没有真实查询仍误通过。
- `/tmp/project-course-27-evaluation-context-green.txt`：3项通过，包括6个真实累计case及缺锚点反例。
- `/tmp/project-course-27-evaluation-existing.txt`：原16项13通过；两项故障注入仍指旧入口，另1项完整最终参考依赖待合入25。
- `/tmp/project-course-27-evaluation-injection-green.txt`：修正两处注入位置后2项通过，实际越界查询与未批交付均产生证据且被拒。

待完成：合25后最终六例/导读默认值/个人最小续作/实际双端包、课程checks；最后统一语义类型、lint、build及受影响公共回归。没有浏览器操作，界面欠验仍保留给30。
