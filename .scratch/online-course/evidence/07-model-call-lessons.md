# 07 模型调用入门主线

工作树 `/Users/deepen/.codex/worktrees/course-07/learn-build-agent`，分支 `codex/course-07`，明确从集成 `codex/online-course` 的 `feb8467` 创建，已确认祖先关系。

## 内容与可信边界

交付 `0.1、0.2、0.4–0.9、0.12、0.13` 十节，正文与独立练习起点位于 `src/lib/course/chapter-zero.ts`。金额练习引用 `sales-data.ts` 的 12 条正式课程夹具，使用整数分计算。保留 0.3；供应商课由 06 交付。

每课包含原理、关键改动、TypeScript 示例、任务、完成条件、分层提示、参考实现和故障代码。模型课有各自的质量清单与正反例。0.2 是控制权分类任务；0.7 是请求前预算；0.8 是流消费及关闭；0.9 是 JSON 与字段验证；0.12 真实触发空 input 后修复；0.13 迁移为华南并替换为华北，同时验证结构和数据事实。

模型调用全部要求宿主 `model-request` 事件；检查输入、必要参数与请求次数，并替换数据或响应防止固定答案通过。0.8 额外核对增量数和是否存在完整响应。所有课时的模型接口省略 model，由配置快照决定。当前桥接未开放 `text.format`；0.9 明确区别官方 SDK 原生 Structured Outputs 与本课文本请求后的运行时校验。没有新增运行器、供应商能力或依赖。

## 执行验证

公开边界：`checkExercise` + 真实 QuickJS。逐课先观察 coming-soon 的失败，再制作课时并使相同行为检查通过；每课故障代码至少一项未通过，固定返回首题答案加打印“通过”也无法全部通过。0.12 另执行起点，实际返回 invalid_request/input、模型请求数 0。

| 课时 | 参考通过 | 故障被拒项数 | 观察 |
| --- | ---: | ---: | --- |
| 0.1 | 3/3 | 2/3 | 华东 1800；替换记录 250；无匹配 0 |
| 0.2 | 2/2 | 2/2 | 固定模型链仍为 workflow，无聊天界面可为 agent-loop |
| 0.4 | 3/3 | 3/3 | 模拟月份替换：10 月 3900、9 月 2900、11 月 2600 |
| 0.5 | 3/3 | 3/3 | 实际 input/max_output_tokens:80；空 input 无请求 |
| 0.6 | 2/2 | 2/2 | 同一事实两次请求、两种 instructions；替换华南事实 |
| 0.7 | 4/4 | 3/4 | 输出上限 30/10；输入过量与空间为 0 时无请求 |
| 0.8 | 3/3 | 1/3 | 完整 3 块；主动关闭 2 块；断流保留 1 块 |
| 0.9 | 7/7 | 4/7 | 合法/替换响应；解析错、字符串金额、负数、空来源、null |
| 0.12 | 4/4 | 4/4 | 实际触发与修复；authentication/upstream 不重试、不假成功 |
| 0.13 | 6/6 | 2/6 | 华南 1200、华北 900；坏 JSON、缺来源、错金额、错月份 |

故障只破坏某项行为，因此不要求它在所有规则失败；整份报告必须未通过。合计参考 37 项全部通过，故障样例十节全部被整体拒绝。

- `pnpm --config.verify-deps-before-run=false test`：34 项测试通过；包含 24 项既有执行/可信检查回归。
- `pnpm --config.verify-deps-before-run=false exec tsx scripts/check-lesson-types.ts`：当时全部 11 节已发布起点和参考的 TypeScript 语义诊断通过。只忽略编辑器本来忽略的 1108/1375/1378，没有把 transpile 当类型检查。
- 语义检查先发现 0.8 顶层 for-await 的 TS1431，以及 0.13 回调内 unknown 的 TS18046；分别改为 async 函数和保存已验证的来源数组后通过。
- `pnpm --config.verify-deps-before-run=false lint` 通过；`pnpm --config.verify-deps-before-run=false build` 通过，213 页。
- 受限环境曾阻止 tsx IPC；相同命令在已授权沙箱外执行后通过，未改全局安装或安全策略。

## 官方资料核对

2026-10-21 使用 OpenAI Docs 工作流实际检索并打开官方文档：

- [文本生成](https://developers.openai.com/api/docs/guides/text)：input、instructions、output_text 与输出项。
- [官方 TypeScript SDK](https://developers.openai.com/api/reference/typescript)：服务器 SDK 请求对照。
- [Counting tokens](https://developers.openai.com/api/docs/guides/token-counting)：计数与模型相关，教学 100 Token 窗口不是实际模型规格。
- [Streaming responses](https://developers.openai.com/api/docs/guides/streaming-responses)：文本 delta、生命周期与完整响应。
- [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses)：Responses 的 text.format、schema 与 JSON mode 区别，拒绝与未完成边界。

未使用或读取 API Key；没有实际联网模型推理，不能将文档或模拟通过写为供应商验证。

## 学习负担与未验证边界

正文逐课人工自检，逐段对照任务、代码和实际检查结果；这不是目标学习者试学。正文字符数包含 URL、不包含代码：0.1 688、0.2 774、0.4 714、0.5 981、0.6 768、0.7 823、0.8 922、0.9 949、0.12 852、0.13 836。参考代码行数分别 6、9、12、8、12、7、21、15、24、32。

10 分钟仍是待真人校准的目标，可按阅读 3 分钟、修改 4 分钟、验证和复盘 3 分钟安排。0.9 同时阅读 SDK 对照与写守卫，0.12 两阶段错误分类，0.13 的结构及事实双重检查负担较高；起点保留已学守卫与模型入口，避免重新从空白编写。若真人超过目标，先将 SDK 对照作为课后延伸，或拆出事实一致性练习。未声称完成真人计时试学。

浏览器 DOM、键盘、手机阅读与主题验证将在取得共享 Ego 时段后补记。截图视觉矩阵由根任务统一完成；本任务不将 DOM 检查称作截图级验收。
