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

## 分析与原边界续作

- 默认六例仍保留原边界：偏好例同时换成a-new/2000分，未批准例使用empty/null/空来源；共同数据是普通可编辑const，执行得到的完整计划仍逐例冻结。
- 额外候选回归实际执行两次受限分析（原错误+绑定修复）。新增evaluation-analysis.ts核对模型调用、宿主start/end快照、产物id/hash/content、单行patch/baseDigest、相同dataDigest和两份独立回归预期；允许得到同一RegionFact的合理路径。
- `/tmp/project-course-27-evaluation-analysis-red.txt`记录旧规则误拒；`/tmp/project-course-27-evaluation-analysis-malformed-red.txt`记录坏rowIds导致评分异常，随后按字段类型处理为业务失败。
- `/tmp/project-course-27-evaluation-composition-red.txt`记录仅有相同模型报告、却无实际compose请求仍误通过；现在要求实际请求配对并携带此前取得的预期事实。
- `/tmp/project-course-27-evaluation-composition-green.txt`：4项公开回归通过，包含真实累计6case、2个分析候选及删除快照/产物/坏事实等反例。这里候选是已交付circuit累计源码；25最终源合入后的必要复验仍未完成。
- 个人S9续作已改为从hostilePersonalAfter只添加评测文件和入口；实际包验收脚本改用正式executeStandaloneEvaluation并保留原个人输入守卫。该脚本尚待25合入后运行，不能把准备工作当包验收通过。

受保存队列/时钟优化影响的串行共享组在`/tmp/project-course-27-circuit-shared-final.txt`为66项64通过：两项partial课程检查因非等价backup额外耗步进入真实handoff，已交根代理独立修正固定教学夹具并保留该预算边界；不放宽24步。

## 最终累计任务审计

合入25核心后，默认task样本显式传owner grant和外部材料。实际最终工程通过，缺少该阶段的circuit工程被拒；删除已批准文件中的evidence原本误通过，已补独立评分：TaskState、持久记录和文件携带相同grant/materials/actions/errors，动作与实际模型调用/回执配对，材料在assistant数据消息中。

`/tmp/project-course-27-evaluation-audit-{red,green}.txt`记录红绿；`/tmp/project-course-27-evaluation-final-core.txt`在最终累计源码上27/27通过，包含原16项评分/回放/存储/取消、6项隔离夹具和5项新增累计边界。最终课程checks、实际包、完整语义类型/lint/build交根代理收尾；没有新增浏览器验收。
