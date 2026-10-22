# 15 验证记录

基线已合入 `eae1173`。实现分支 `codex/project-course-15`，独立目录 `/Users/deepen/.codex/worktrees/project-course-15/learn-build-agent`。原工作目录未修改。

## 实现范围

六节 S3 课程 order 500–550：写入选择、来源与 TTL、关键词召回、可选上下文预算、关联纠正、跨会话与重启挑战。来源引用、起点占位、已有 main/contracts/agent 接线与实际修改范围一致；humanizer 通读后补明提前提供的纠正链检查在第五课展开。

普通 TypeScript `memory*.ts` 实现选择、条目结构、来源、检索排序、冲突与纠正。宿主只提供捕获的会话身份/时间、独立存储、CAS 与尺寸边界。浏览器 Web Locks + localStorage、本地锁文件 + 临时文件 rename；不与会话、审批或任务共用状态。存储能力始终提供，合法重命名不改变能力。

`retrieved_memory` 是 input 数据。每轮复用现有 buildRequest 试算，最多三条，逐条减少；同时保护 baseline input 与 max_output_tokens。14 的摘要仍由原模块核对和计费。原对话轮不保存召回前缀，当前工具事实优先。

## 命令与退出码

| 命令 | 结果 | 证据 |
| --- | --- | --- |
| `pnpm test` | 443/443，exit 0 | `15-tests.txt` |
| `pnpm exec tsx --test tests/project-preferences.test.ts tests/project-preferences-standalone.test.ts` | 最后个人类型修正和摘要组合用例后 12/12，exit 0 | `15-focused-tests.txt` |
| `pnpm exec tsx /tmp/project-course-type-audit.mjs "$PWD" /tmp/project-course-15-types.json` | 57 课、114 起点/参考、80 源码版本，0 诊断，exit 0 | `15-types.json`、`15-types.txt` |
| 同一审计器检查实际个人下载源码 | 31 文件，0 诊断，exit 0 | `15-personal-types.json` |
| `pnpm lint` | 最后夹具与测试修改后 exit 0 | `15-lint.txt` |
| `pnpm build` | exit 0 | `15-build.txt` |
| `node /tmp/course-15-final-package-check.mjs` | 最终实际下载包、新进程与新会话全部断言通过，exit 0 | `15-local-package.txt`、`15-local-package-result.json` |

全量运行后仅修正个人测试夹具的 unknown 参数收窄并新增一条记忆+摘要组合用例，应用代码未改变；重新执行相关 12 项、个人类型审计和 lint，没有重复无变更的全量/构建。

红绿证据包含：可选记忆把原 1024 输出预留缩到 925 的反例、跨偏好键/伪造来源的坏纠正链读回反例。修复后读回保留原记录、零写入。公开课程检查能拒绝直接转发预算函数与旧值重新参与检索，也接受等价 filter 写法。较长历史来源的预算行使用受控存储夹具，写入与跨会话持久化另由真实命令验证。

## 网页与个人续写

Chrome 本任务新标签，localhost:4115。先选 13 完整会话版本，在 Monaco 实际编辑个人 prompt 与输入守卫；随后“补入本课提供的文件”，仅接已有 contracts/agent/main 并修复 recall。原查询、旧预算和 context-session 保留。最终当前工程 `context-complete-v1` 修订 9，26/26 通过；刷新后验收记录仍可读。

实际操作：保存 brief → 新建会话 → 读回原来源 → 纠正为 detailed → reload → 默认只召回新 ID。普通运行实际请求中的新条目位于 retrieved_memory，原个人指令保留；查询仍为 2026-10/华东/online，120000 分，s5，course-sales-v1。来源只含 kind/sessionId/actionId 与时间，没有原提问。

证据：`15-browser-check.txt`、`15-browser-reload.txt`、`15-browser-model.txt`。

## 实际下载与独立进程

真实“下载当前工程”得到 `my-business-assistant (15).tar`，SHA256 `b3505e0a3e157a4ee836b3c70f4d676e7465fc1ad81c60e5362d2cdefab28c89`。31 份 TS 逐字等于实际编辑的个人工程和补入的预置文件，未换成整份参考。依赖使用本工作树已安装的声明版本，通过独立目录 node_modules 链接复用；本次没有重新联网安装。

独立包 localhost:4215 实际 UI 保存 brief，新会话纠正 detailed。停止旧 Node，启动新 Node，第三会话读回同一新值及 supersedes；读取 `.course-preferences.json` 核对双向关系。最终包再启动后公开 HTTP 入口核对 actual model input、个人 guard、相同金额/范围/来源，普通查询没有改变偏好文件。工程包本身不含私人偏好/会话/报告记录。

另一个真实新进程测试把 memory.ts 重命名为 my-memory.ts，正常读写、纠正、重启均成功；凭据否定用例检查 value、keywords、source、ID 和纠正关联，实际文件逐字不变。坏持久链不会自动清空；普通查询显示 memory_invalid 后仍以当前工具事实回答。

证据：`15-download-proof.txt`、`15-local-preferences.json`、`15-local-new-process.txt`、`15-local-restored.png`、`15-local-package-result.json`。

## 边界

本次模型运行全部使用课程模拟，证明实际请求、工具事实与持久化链路，不证明自然语言模型总会遵循表达偏好。报告正文与审批仍用 16 的同源核心，实际偏好驱动报告的组合验收由 27 完成；本课没有另建报告模板引擎。关键词检索不声称完成向量检索选修。没有外部供应商调用或外部发送。

父 IAB 独立核对参考工程：显式保存 brief、新会话读取、纠正 detailed、真实 reload 读回双向链；正常查询实际模型 input 只有新条目，instructions 无 entry ID，保存 session 无 retrieved_memory，120000 分/s5/online 正确。桌面 CSS 1440×960 与手机 390×844 无页面横向溢出；手机只读、显示示例、禁用检查/新会话且不显示偏好操作。截图 `15-desktop.png`、`15-mobile.png` 只覆盖该课当时可见区域；长目录仍由既定界面任务处理。结构化证据 `15-reference-ui.json`，不替代个人续写与实际下载包验证。
