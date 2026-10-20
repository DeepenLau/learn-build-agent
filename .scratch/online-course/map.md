# Online course implementation

## Notes

按 [任务计划](ticket-plan.md) 的依赖顺序实施，集成分支 `codex/online-course`。

## Decisions-so-far

- [01 首节在线练习](issues/01-first-online-lesson.md)：确定以独立 Worker 内的 QuickJS WASM 执行课时代码，Monaco 使用本地资源与独立语言服务 Worker。课时、执行快照和可信检查契约已在 0.3 实际使用；[验证记录](evidence/01-first-lesson.md)。

- [03 执行过程与运行控制](issues/03-observable-bounded-runs.md)：异步 QuickJS 桥接、可信事件、源码映射、流式与单请求取消、宿主粘性预算已经通过真实执行和浏览器验证；[契约与证据](evidence/03-observable-runs.md)。
- [02 完整目录与课时状态](issues/02-course-catalog.md)：208 节目录、具体目标、实际发布状态、搜索与导航、手机目录焦点和主题选择已交付；CourseLink 先触发可取消的学习记录守卫，再通知执行器停止。实际浏览器流程及生产构建通过；[验证记录](evidence/02-course-catalog.md)。

- [04 练习反馈](issues/04-exercise-feedback.md)：可信检查冻结代码与规则版本，逐项执行真实模拟行为并区分停止／未通过／基础设施异常；分层帮助、参考确认与手机只读已验证。模型课可声明宿主事件和工具结果配对要求；[验证记录与作者契约](evidence/04-exercise-feedback.md)。

- [05 学习记录与草稿版本](issues/05-learning-records-and-draft-versions.md)：每课自动保存、共享 64 分母手动进度、失败导航保护、白名单导出和可取回原稿的原子迁移已实现；真实配额/损坏/旧版本等浏览器流程通过，双可编辑课时与刷新弹窗的待补验范围见[验证记录](evidence/05-learning-records.md)。

- [06 真实模型接入](issues/06-real-model-providers.md)：0.10／0.11、内存配置与固定 Responses 代理已交付；真实 SDK 的两家可控传输、48项行为测试、8组浏览器流程和1440／390深浅截图通过。真实联网因无合法凭据逐家保留未验证，[证据](evidence/06-real-model-providers.md)。

- [07 模型调用入门主线](issues/07-model-call-lessons.md)：十节独立内容、37项参考检查及故障反例已交付；0.12实际触发与修复，0.13迁移到新地区。浏览器闭环、全部13节语义检查及58项集成测试通过，并修复Monaco目标枚举和async包装诊断一致性；[逐课证据与验证边界](evidence/07-model-call-lessons.md)。

- [08 最小 Agent 循环](issues/08-agent-loop-lessons.md)：1.1～1.12 全部交付；36 条参考规则通过、12 个故障均被拒绝，宿主取消/超时/限额与基于反馈的模型传输有实际证据，1.7 浏览器闭环完成；[验证记录](evidence/08-agent-loop-lessons.md)。真人试学与截图对照仍待整体校准。

- [09 函数工具课程](issues/09-function-tool-lessons.md)：第2章13节已发布；学生callback和正式Zod在QuickJS内真实执行，可信检查核对实际工具与模型回传。58条规则、81项集成测试、真实Monaco及两个挑战的浏览器流程通过；[验证与负担记录](evidence/09-function-tool-lessons.md)。

- [10 会话与上下文](issues/10-context-lessons.md)：3.1～3.12十二节正式内容和29项规则已交付；上下文、配对、预算与摘要均显式可编辑。3.11有限窗口连续查询与3.12坏摘要修复经过真实浏览器闭环，能拒绝最后金额正确但真实请求错误的实现；[逐课证据与验证边界](evidence/10-context-lessons.md)。

- [11 错误处理与调试](issues/11-error-handling-lessons.md)：4.1～4.14十四节正式内容和54条规则已交付，实际宿主取消/预算保持终态；4.13两阶段修复和4.14保留部分结果正确终止通过浏览器闭环；[逐课证据及试学边界](evidence/11-error-handling-lessons.md)。

- [06 流式整链跟进](issues/06-real-model-providers.md)：最终验收发现 `course.stream` 缺省发送普通请求。已在可信入口强制流式；两家8项SDK整链回归、尊重请求标志的8组浏览器回归通过。同步第11任务后123测试、64课128份语义、lint/build通过；[更正后的证据](evidence/06-real-model-providers.md)。

- [12 完整基础篇验收](issues/12-foundation-acceptance.md)：可重复批量入口核对 17/208、64 课和 222 条规则，64 参考/64 故障、128 语义、124 测试与 lint/build 通过；整站浏览器、双课草稿、资源/存储失败、凭据隔离和 11 张正式截图记录在[交付证据](evidence/12-foundation-acceptance.md)。真实联网、真人试学、原生刷新弹窗与部分状态截图缺口明确保留。

- [最终双轴审查](evidence/final-review.md)：Standards 的 2 项 P3 已由同一 implementer 修复，Spec 的确认缺陷和范围扩张均为 0。修复后 125 项测试、128 份语义、64 参考/64 故障、lint/build 均通过；[父规格](spec.md)已 resolved。

## Fog

- 无可用凭据，两家供应商的真实联网调用和模型答案质量未验；SDK 可控传输证据不能替代。
- 未进行真人试学，64 课约 10 分钟仍需按任务 12 的校准清单实测。
- 原生刷新确认弹窗及失败/过期/存储状态截图受浏览器和锁屏环境限制未验；对应事件和交互行为已验证，详见[任务 12 证据](evidence/12-foundation-acceptance.md)。
- 交付仅在本地分支，未推送、创建 PR、部署或做性能容量压测；本地图不声明工作树清理已完成。
