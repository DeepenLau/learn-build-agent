# 最终双轴审查

固定基线为任务开始快照 `04caf53ea0574b436514653ec472dfdfe21d1adf`，排除用户原先未提交的改动。首轮审查至 `c5fffe7`，增量复核至 `d16b797`。两轴由独立代理并行审查，三项有效问题均交同一个实现代理修复。

## Standards

Standards review — baseline 04caf53ea0574b436514653ec472dfdfe21d1adf…c5fffe7ef6a58fd667619858220d3056a8b2be8e

1. [P2，明确违反] `src/lib/project-course/graduation-lessons.ts:14` 将毕业第一课设为 `starter: evaluationCompleteProject`，但第 21 行要求补入 `graduation-data.ts` 与 `graduation-samples.ts`。`ProjectDraftControls` 第 47–48、69 行仅补入 `lesson.starter` 的文件，而这两个文件仅存在于 `graduationStarter`（`graduation-projects.ts:5`）。从上一课个人工程继续时，本课无法通过正文给出的补文件操作取得这两个文件。违反 `AGENTS.md:33–35` 的代码名称、正文、起点与操作一致性要求。最小修复是使用 `graduationStarter` 作为本课起点。

2. [P2，明确违反] `src/lib/project-course/circuit-checks.ts:33`（同类在第 43、46 行）使用 `JSON.stringify(fact.filters)===JSON.stringify(query)`。仅将条件对象改成 `{channel, region, month}` 的插入顺序，就会让同值查询被判失败。违反 `docs/adr/0005-project-drafts-and-code-guides.md:7`：“阶段验收检查公开接口、运行行为和已有能力的回归，允许不同的内部实现。”复用已有 `src/lib/execution/check.ts:112–117` 的 `sameValue` 即可忽略对象键顺序。

判断性建议：第二项也体现 possible Duplicated Code——新增字符串比较绕过了现有语义比较函数；无需再建通用抽象。

未运行测试或浏览器；这是固定提交的静态审查，不代表 UI 验收通过。最终运行说明/CLI 的 29 号提交尚未包含在本次范围。

最终复核：原两项已修复，未发现新的明确规范违反。毕业第一课改用实际包含所需文件的起点；熔断验收复用 `sameValue` 并升级规则版本。详见 [规范复核](final-review-standards-final.md)。

## Spec


审查范围：`04caf53ea0574b436514653ec472dfdfe21d1adf...c5fffe7`，只读源码审查，排除起始快照中的无关原始改动。

- **[P1] 毕业故障课没有提供正文要求的场景入口。** `src/components/course/project-workspace.tsx:182` 按 `check` 前缀选择控件，`graduation-faults` 不匹配任何专用分支，最终使用 `ProjectMcpScenario`。该组件（`project-mcp-scenario.tsx:5–6`）既没有 `hostile-document`，也没有 `mcp-circuit-region`；但 `graduation-lessons.ts:38–39` 要求学习者选择“资料要求扩大查询”和“仅华南不可用”。因此该课的恶意资料与部分报告练习无法按正文在本页完成，自动检查注入场景不能补足实际练习入口。应为毕业课提供这两个已实现的场景，并统一正文与选项名称。规格 `spec.md:187` 要求“先观察现有行为……最后运行和验收”，`:246` 要求“全部主线可学、可运行、可验收”。

未发现可以确认的额外范围扩张。29 的独立交付补充仍在实施，不计为意外缺项；30 的实际完整 UI 路径仍是已知未完成要求，不重复拆分为多个发现。

未进行浏览器操作或重复全量测试；本报告只确认上述源码可证明的问题，不能替代实际交互验收。

最终复核：原 P1 已修复，毕业课提供正文对应的统一场景选择；新增交付说明、CLI 与导出资源符合规格。详见 [规格复核](final-review-spec-final.md)。

Standards：2 项，最高 P2，未解 0；Spec：1 项，最高 P1，未解 0。30 的实际 UI 验收仍单独未完成，不由静态复核或 CLI 结果替代。
