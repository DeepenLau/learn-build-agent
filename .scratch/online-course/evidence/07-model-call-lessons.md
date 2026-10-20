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
- `pnpm --config.verify-deps-before-run=false exec tsx scripts/check-lesson-types.ts`：当时全部 11 节已发布起点和参考的 TypeScript 语义诊断通过。初始仅忽略编辑器既有的 1108/1375/1378；最终与下述 async 包装诊断修复对齐，没有把 transpile 当类型检查。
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

## 浏览器与集成验证

取得根任务分配的独占 Ego 时段，在共同 taskSpace 8 的独立 p7／4307 执行 `tests/browser-chapter-zero.mjs`：

- 0.12 运行实际起点，界面显示 invalid_request/input；应用修复后 4 项检查通过。
- 0.8 实际运行参考，输出 state=stopped、华东销售额，只保留两块；正常、关闭和断流三项检查通过。
- 0.13 起点失败；提示逐层展开；参考预览不改稿、取消保留已有草稿、确认后应用。参考六项通过，硬编码正确首题答案仍未通过。
- 真实 Monaco 语义诊断核对；桌面结果标签 Home 键、系统深浅主题与 Geist 字体映射通过。390 × 844 手机为只读代码与明确示例，无编辑／执行／应用入口，无页面横向溢出。
- 首次确认测试把未修改的起点误当成已有改动，实际不会出现替换确认；测试改为先写入草稿后验证取消与确认。另有一次 Ego 原生点击遇到临时 div 遮挡，观察目标恢复后显式滚动居中，后续通过。没有把失败尝试计为通过。

浏览器还发现 Array.includes 的 TS2550，而本地 TypeScript 没有报错。根因是 Monaco 0.57 的 ScriptTarget 枚举没有 ES2022，原 CodeEditor 将 undefined 作为 target。经根任务授权，将共享编辑器修正为其实际支持的 ES2020（运行时值 7），保留正常 includes 代码。真实浏览器验证 includes 与 flatMap 均诊断为 0；错误赋值仍报 TS2322，证明没有关闭语义诊断；0.13 参考诊断为 0，六项检查继续通过。回归入口为同文件的 `checkEditorStandardLibrary`。

集成语义检查还发现 0.11 顶层 for-await 的 TS1431，真实 Monaco 另报告 TS1432。执行器实际把整份课时代码放入 async 函数，编辑器则直接诊断脚本，因此这两条分别是“文件不是模块”和“模块目标不支持顶层 for-await”的包装上下文差异。经根任务确认，在 CodeEditor 和语义脚本只添加 1431/1432 到既有 1108/1375/1378 例外，不改供应商示例、不关闭语义诊断。脚本不再额外指定 ESNext module，保持与编辑器配置一致，避免静态工具隐藏该差异。后续新增忽略项必须证明属于执行器包装差异，不能用此理由吞掉字段、类型或真实语法错误。

修复后实际打开 0.11：编辑器显示类型诊断可用，原样 for-await 参考真实执行两项检查通过；includes／flatMap 仍正常，错误赋值仍报 TS2322。最终 13 节起点和参考均由同一语义脚本通过。

合并最新集成 `8cfaa9f8`（05／06）时仅 catalog 产生冲突，保留本任务十节、0.3 和 0.10／0.11 共 13 节注册；学习记录、配置、请求保护与加载器改动均保留，祖先关系已确认。合并后 58 项测试、lint 与生产构建通过（214 页，含 /api/model）；全部 13 节起点与参考语义检查通过。原基线浏览器出现过 `_amdLoaderGlobal` 重复声明；合入 05 的 loader 修复后本次页面未再次观察到，不把先前日志错误当本课内容错误。

截图视觉矩阵由根任务统一完成，本任务不将 DOM 检查称作截图级验收。浏览器时段结束已恢复媒体与 viewport，没有修改其他任务页面，没有 finish 共同空间。
