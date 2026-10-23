Standards review — baseline 04caf53ea0574b436514653ec472dfdfe21d1adf…c5fffe7ef6a58fd667619858220d3056a8b2be8e

1. [P2，明确违反] `src/lib/project-course/graduation-lessons.ts:14` 将毕业第一课设为 `starter: evaluationCompleteProject`，但第 21 行要求补入 `graduation-data.ts` 与 `graduation-samples.ts`。`ProjectDraftControls` 第 47–48、69 行仅补入 `lesson.starter` 的文件，而这两个文件仅存在于 `graduationStarter`（`graduation-projects.ts:5`）。从上一课个人工程继续时，本课无法通过正文给出的补文件操作取得这两个文件。违反 `AGENTS.md:33–35` 的代码名称、正文、起点与操作一致性要求。最小修复是使用 `graduationStarter` 作为本课起点。

2. [P2，明确违反] `src/lib/project-course/circuit-checks.ts:33`（同类在第 43、46 行）使用 `JSON.stringify(fact.filters)===JSON.stringify(query)`。仅将条件对象改成 `{channel, region, month}` 的插入顺序，就会让同值查询被判失败。违反 `docs/adr/0005-project-drafts-and-code-guides.md:7`：“阶段验收检查公开接口、运行行为和已有能力的回归，允许不同的内部实现。”复用已有 `src/lib/execution/check.ts:112–117` 的 `sameValue` 即可忽略对象键顺序。

判断性建议：第二项也体现 possible Duplicated Code——新增字符串比较绕过了现有语义比较函数；无需再建通用抽象。

未运行测试或浏览器；这是固定提交的静态审查，不代表 UI 验收通过。最终运行说明/CLI 的 29 号提交尚未包含在本次范围。
