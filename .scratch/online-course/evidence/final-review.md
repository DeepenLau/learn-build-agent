# 最终双轴审查与修复

审查基线：`12236ecdfb01acff7b637abb2c7b696f4994995f`；审查 HEAD：`7374dd5ed38021a3026f3e4f1d1a362742f2b774`。2026-10-21，由独立代理分别完成 Standards 与 Spec 审查，全部修复由同一个 implementer 在 `codex/course-review-fixes` 完成。

## Standards

原报告 `/tmp/online-course-review-standards.md` 全文如下（行号对应审查 HEAD）：

审查范围：`12236ecdfb01acff7b637abb2c7b696f4994995f...7374dd5ed38021a3026f3e4f1d1a362742f2b774`；只读核对规范、实际调用方与安装的 Next.js 文档，未重复报告 lint/typecheck 已强制检查的项目。

1. **[P3] 文档规范：条件类名未复用 `cn`。** `src/components/course/lesson-workspace.tsx:96`、`:106` 新增的 `className={\`lesson-article ${…}\`}` / `practice-panel` 手动拼接条件类名，与 `AGENTS.md:19`「类名合并复用现有 `cn`」直接不符。改用已有 `@/lib/utils` 的 `cn('lesson-article', … && 'mobile-hidden')`，两处统一即可；不需要改变布局逻辑。

2. **[P3] possible Duplicated Code（判断性建议）：配置字段规则维护了两份。** `src/components/course/model-settings.tsx:44–45` 再次定义 `/^[\x21-\x7e]{8,512}$/` 与模型名正则，而 `src/lib/models/config.ts:34` 的 `configValid` 已拥有完全相同规则。表单提交调用 `configValid`，字段错误提示却调用副本；未来接受新的 Key/模型名格式时，只改一处会出现提交结果与字段提示不一致。最小修正是由 `config.ts` 导出两个具名字段校验函数，供整体校验与表单提示共同使用；无需引入验证框架。这是 smell baseline 的维护性判断，不是仓库硬规定。

共 2 项：1 项明确规范偏差、1 项判断性重复逻辑；最高 P3，未发现阻塞级规范问题。密钥仅在页面内存与请求期间使用、受限实践环境、Base UI 组合、系统深色与 Geist 映射均与所读规范一致。真实联网与人工验收的已声明限制未计作缺陷。

### 修复对应

1. `lesson-workspace.tsx` 的讲解区和实践区改用现有 `cn`；条件和移动端显示逻辑保持一致。
2. `models/config.ts` 导出 `apiKeyValid`、`modelNameValid`，整体 `configValid` 和配置表单字段提示共同调用；保留供应商整体校验、Key 8～512 长度、模型名 100 字符上限及输入时的 trim。未增加依赖或验证框架。

两项 P3 均已修正。公开 `configValid` 的一条边界用例覆盖合法字符、长度上限、空白及非 ASCII 输入，提取前后均通过；这是保持行为的重构，未制造与功能无关的失败测试。

## Spec

原报告 `/tmp/online-course-review-spec.md` 全文如下：

审查范围：`12236ecdfb01acff7b637abb2c7b696f4994995f...7374dd5ed38021a3026f3e4f1d1a362742f2b774`，依据 `.scratch/online-course/spec.md`、任务 01–12、`design-v1/DESIGN.md` 及实际实现。

未确认需要修改的 Spec 缺陷：缺失或错误实现 0 项，未要求的范围扩张 0 项。独立检查了执行隔离及宿主预算、事件与检查归属、模型请求校验/响应规范化/凭据隔离、草稿加载/保存失败/版本迁移、移动端入口和跨课时组合成果；没有将现有测试通过等同于没有缺陷。

额外实测：

- 在真实 QuickJS 中执行未等待的模型、工具、流式调用，结束后等待迟到回调；没有未处理 Promise 错误或后续污染。
- 将 1.7、2.13、3.11、3.12、4.13、4.14 的原始参考实现接入 guest → 页面模型处理器 → 后端 → 官方 SDK 完整链，仅替换外部传输。OpenAI/DeepSeek 共 12 组均按预期完成，普通与函数响应、上下文续传没有被请求校验误拒绝；4.14 保留 180000 分来源并返回 partial，而非伪造增长率。

探针：`/tmp/online-course-review-probe.mts`、`/tmp/online-course-review-model-chain.mts`。未使用真实 Key、外部网络或浏览器，未修改仓库。

已声明的验证缺口仍成立：真实供应商联网/质量、真人 10 分钟试学、原生刷新弹窗及部分失败状态截图。这些与规格 220、222、227 行允许单独披露的凭据/环境验证边界一致，不能据此宣称已验证，也不算本次新发现。

### 处理结果

缺失或错误实现 0 项，未要求的范围扩张 0 项；无新增 Spec 修复。该轴的探针结果属于可控传输验证，不计作真实供应商联网证据。

## 修复后验证

- `pnpm test`：125/125 通过，较审查 HEAD 新增一条公开配置边界用例。
- `pnpm check:lessons`：64 课的起点和参考共 128 份 TypeScript 语义检查通过。
- `pnpm accept:course /tmp/online-course-final-review-report.json`：17 章、208 课，已上线 64 课分布 13/12/13/12/14；64 参考的 222 条规则全部通过、64 故障全部预期拒绝，结构错误和异常失败均为 0。
- `pnpm lint`、`pnpm build`、`git diff --check` 通过；生产构建生成 214 路由。

首次定向运行代理测试时缺少新工作树尚未生成的 Zod 声明；使用项目 `pnpm test` 的准备步骤后完整通过。没有将该环境准备错误记为功能红灯。依赖安装使用现有锁文件，依赖与锁文件均未改变。

本次修复没有新增交互行为，未重复整套浏览器流程；已交付的交互、失败状态和 11 张正式截图以 [12 验收记录](12-foundation-acceptance.md)及[视觉清单](12-visual/report.json)为准。保留未验边界：两家供应商真实联网及答案质量、真人约 10 分钟试学、原生刷新确认弹窗、失败/过期/存储状态截图。网站仅本地交付，未推送、创建 PR 或部署；不以本报告声称工作树已清理。

## 集成与清理结果

最终代码合并为 `9fdeb987ffa96b53067eb02bed06493972e1a087`，集成分支再次通过 125 项测试、lint 和生产构建；主工作区干净。Ego 验收任务空间已结束，正式本地预览运行于 `http://127.0.0.1:4315/`。

任务 01～10 和审查修复的工作树已由专用工具归档。以下三个工作树仍保留，提交均已合并且工作树干净：

- `/Users/deepen/.codex/worktrees/course-11/learn-build-agent`
- `/Users/deepen/.codex/worktrees/course-12/learn-build-agent`
- `/Users/deepen/.codex/worktrees/course-stream-mode/learn-build-agent`

归档工具在其他任务上下文明确返回 `This worktree is owned by another task.`；部分创建者上下文的直接归档工具随后已不可用，代理调用仅返回 queued 后恢复 active，无法确认成功。任务 12 曾短暂显示 archived，最终复查又恢复 active 且 Git 工作树仍存在，未将该瞬时状态记为清理成功。未手工删除目录或修改应用的所有权记录；这三项临时工作树清理仍待工具恢复。
