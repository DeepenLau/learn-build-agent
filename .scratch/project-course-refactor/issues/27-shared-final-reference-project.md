# 27: 最终成品收敛到完整参考工程

Status: resolved

**Parent:** [新课程实施规格](../spec.md)

**What to build:** 学习者在入口体验最后阶段的同一参考工程，并能沿各阶段版本找到每项能力的来源。

**Blocked by:** [07: 新工程的可选真实模型调用](07-optional-real-models.md)；[14: 上下文预算、裁剪与摘要纠偏](14-context-budget-and-summary.md)；[23: 查询缓存、并发限制与去重](23-query-cache-and-concurrency.md)；[24: 基础熔断、替代工具与部分交付](24-circuit-breaker-and-fallback.md)；[25: 恶意外部内容下完成合法报告](25-hostile-content-challenge.md)；[26: 工程评测与版本比较](26-evaluation-and-version-comparison.md)

原草案编号：32。

- [x] 整合全部主线能力进入可运行阶段序列；每个阶段仍有前后版本、导读、检查和挑战。
- [x] 最终成品、阶段参考和我的工程共用核心与预置界面，只切换工程版本。
- [x] 移除新主线对独立演示循环、固定问法和模板业务结论的依赖；保留归档所需旧实现。
- [x] 用追问偏好、报告、持久恢复、MCP、分析和纠错的组合任务验证整合，不能只验首页截图。

## Comments

首个S3→S4累计切片已完成核心、参考/起点、导读与检查，见[27-s4-validation.md](../evidence/27-s4-validation.md)。后续阶段、最终体验和整包组合仍待实施，状态保持claimed。

S4→S5 累计接线与恢复已完成，见 [27-s5-validation.md](../evidence/27-s5-validation.md)。后续阶段仍在实施。

S5→S6 累计 MCP、会话/观察/报告/任务组合已完成，见 [27-s6-validation.md](../evidence/27-s6-validation.md)。最终体验平台已隔离，完整后续链与新 UI 仍待接入。

S6→S7 累计分析、来源摘要与个人独立包已完成，见 [27-s7-validation.md](../evidence/27-s7-validation.md)；统一源容量与字面 NUL 编译边界见 [27-source-capacity.md](../evidence/27-source-capacity.md)。S8 及之后与最终 UI 仍在实施。

S7→S8 片段修复及随后重试/交接已累计，见 [27-s8-repair-validation.md](../evidence/27-s8-repair-validation.md) 与 [27-s8-retry-validation.md](../evidence/27-s8-retry-validation.md)。共享结构输出计费另见 [27-model-output-budget.md](../evidence/27-model-output-budget.md)。缓存及后续链、最终体验仍在实施。

累计缓存已包住实际MCP读取，并完成个人导出与进程验收，见 [27-s8-cache-validation.md](../evidence/27-s8-cache-validation.md)。熔断、外部材料、评测与最终体验继续实施。

## Answer

已完成 S4–S9 累计接线与最终同源入口，保留各阶段起点、参考、导读和公开检查。最终体验与个人快照共用控件，体验状态独立；普通聊天、显式授权报告、持久审计、分析修复与评测在同一核心运行。

收尾通过外部材料课程 11 项、评测课程 13 项、实际 HTTP/新进程恢复与实际评测包；104 课/208 变体语义审计 0 错误、0 冲突，lint/build 通过。见 [最终验证范围](../evidence/27-final-validation.md)。29 将最终引用推进到毕业参考；浏览器界面与原现场欠验完整保留在 [30](30-complete-learning-journey.md)，不代表整体规格已完成。
