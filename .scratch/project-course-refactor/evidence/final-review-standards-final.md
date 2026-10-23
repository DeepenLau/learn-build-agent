Standards delta review — c5fffe7…d16b797b7315a75a219fcc7a3c5112139c088f56

已修复原两项：

1. `src/lib/project-course/graduation-lessons.ts:13` 已改用 `graduationStarter`。补文件操作现在能取得 `graduation-data.ts` 与 `graduation-samples.ts`，同时保留个人已有文件。新增 `tests/project-graduation-review.test.ts:23` 覆盖从个人工程补文件的路径。原 AGENTS.md 正文/起点不一致问题已解决。
2. `src/lib/project-course/circuit-checks.ts:33、43、46` 全部改为现有 `sameValue`，忽略条件对象键顺序；`checksVersion` 已从 3 升为 4。新增 `tests/project-graduation-review.test.ts:47` 使用实际等价源码反转 filters 键顺序。原 ADR-0005 验收限制问题及对应重复比较建议已解决。

本增量未发现新的明确规范违反或需要单列的代码异味。已检查新增毕业场景的接线、运行说明、导出资源注册、CLI 与相关验证代码。CLI 复用页面评测传输，输出文件使用 wx 拒绝覆盖；说明明确区分模拟模型、实际 MCP、真实文件与浏览器验收，符合既有边界。

未解 Standards 项：0。原始报告保留在 /tmp/project-course-standards-review.md。

未运行测试、构建或浏览器；以上为静态复核，新增测试的通过状态由 root 完整回归确认。UI 验收仍归 30 号任务，不据单元/CLI 结果宣称完成。
