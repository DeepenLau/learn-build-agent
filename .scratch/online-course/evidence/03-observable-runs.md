# 03 执行轨迹与运行控制

2026-10-21；分支 `codex/course-03`。沿用任务 01 的 QuickJS WASM 与独立执行 Worker。

## 可供后续任务消费的契约

- `src/lib/execution/types.ts`：`Simulation`、`ModelRequest/Response`、`TraceEvent`、`ExecutionOptions`。模型返回采用 Responses 风格的 `output_text` 和 `output`（函数调用携带 `call_id/name/arguments`）。
- `Exercise.simulation` 是可序列化配置；`modelResponses` 按实际请求顺序消费，可指定普通／结构化响应、增量片段、延迟、片段后失败。`tools` 只接受自己明确声明的工具名，预置 `query-sales/sum-sales/echo/constant/error`。
- guest API：`course.model(request)`、`for await (const delta of course.stream(request))`、`course.tool(name,args,callId?)`。没有本课能力配置时不注入这些 API。代码不能调用宿主 fetch 或修改宿主预算。工具章节可以在后续任务增加 guest 自定义工具的观测包装；本任务不构建插件系统。
- `executeSandbox(request,{signal,onEvent,model})` 与浏览器 `startExecution(request,options)`：事件由可信宿主生成 runId、递增 sequence、id；工具外部 callId 与可信 operationId 分开。事件 kind 覆盖模型请求／返回、工具调用／结果、文本增量、日志、最终返回和错误。
- `ModelHandler` 是可信宿主的函数依赖，接收请求与 `{signal,onDelta}`。浏览器经 Worker RPC 调用此函数；凭据无需进入 Worker。任务 06 在页面内创建绑定启动配置的 handler。单个流的关闭与整次运行停止均向对应 handler 传递 abort。
- `src/lib/course/sales-data.ts` 提供后续课程的 12 行 `salesData`（金额整数分，`course-sales-v1`）和编辑器能力声明。0.3 原有 120／260／300 数据保持不变。
- `RunResults` 独立展示运行状态与事件；`CodeEditor.highlight` 接受当前快照的 `{line,column}`。04 可复用 `SandboxResult.errorKind/source` 区分学习者失败与执行器资源故障。

## 执行与预算

受限 QuickJS Promise 桥接使用最多 8 个等待操作，逐批运行 32 个 job 后让出 Worker 事件循环。取消后先使运行失效、abort 请求、释放 deferred，再销毁 VM，迟到回调不再触碰 VM。

默认预算：24 次步骤、8 次模型请求、4000 输出 Token、1500 ms、8000 字符、16 MiB guest 堆；硬上限为 64／16／16000／15000 ms／32000 字符／32 MiB。每次派发前占用预算；耗尽是宿主粘性状态，guest 捕获异常也不能恢复派发。事件最多 512 条，预留错误终态；超过上限明确显示 limited，不静默截断成功结果。

无供应商 usage 时以完整生成输出的 UTF-8 字节数保守估计 Token；流式字节先计入，结束时与完整输出或合法 usage 对账，不能把函数参数漏掉，也不再次累计相同流式文本。这不是精确 tokenizer。

0.3 可选模型→工具→流示例在实际浏览器中约 2 秒；原 1500 ms 无法容纳此流程，已基于观察将该课改为 4000 ms、12 步、3 请求、2000 输出 Token。基础求和仍约 100 ms；无限循环在该课预算内被终止并保留此前日志。

## 已验证

- `pnpm test`：15 项公开执行行为测试全部通过。覆盖多个关联工具、擦除多行 TypeScript 后的真实源码映射、部分流后失败、粘性请求／步骤／Token／事件预算、永不结束的 Promise 与微任务循环、关闭单流后继续别的工作、取消与完成竞争、原始 handler 异常脱敏、原型名称不属于工具白名单、执行隔离与恢复。
- 其中函数参数 Token 漏计、关闭流后多出一个片段、超过 512 事件仍显示成功、继承的 constructor 被误认工具均先得到失败测试，再修复为通过。
- `tests/browser-runtime.mjs`：9 项真实浏览器流程通过。模型／工具／片段／最终事件；执行互斥；TypeScript 第 4 行定位；改稿清除旧高亮；重跑定位新第 5 行；停止保留已接收输出；新运行不混入旧事件；失败保留之前的流；CPU 超限保留日志；深色与手机只读。
- 与 02 合并后的 3 项真实导航回归通过；可复用 `tests/browser-navigation.mjs`。
- 生产 `pnpm build`、`pnpm lint` 通过，保持 Next/Turbopack 约束。实际命令使用 `--config.verify-deps-before-run=false`。

## 验证边界

此处的模型响应是受控模拟，真实 handler 使用测试替身验证生命周期；未进行 OpenAI／DeepSeek 联网调用。截图级设计对照延续 01 的记录，最终由 12 补齐。02 的真实跨课导航已联合验证；04 的完整检查流程在合并后由 12 联合回归；工作区在 `course-before-navigation`（02 的 CourseLink 在 05 的保存守卫通过后触发）与 popstate 时同步停止，也在 effect 清理时停止。Monaco 使用 generation key，在 Next Activity 恢复 effects 时重建实例，避免复用已销毁编辑器；复现错误为 `InstantiationService has been disposed`：@monaco-editor/react 的旧 effect 比 generation 更新先恢复。现于接受导航时同步卸载 Editor，popstate 使用 capture 提前处理。通过公开导航信号的 0.3→首页→返回验证：保留草稿、原运行已停止，Monaco 再次就绪并真实返回 99；已合并 02 并通过 `tests/browser-navigation.mjs` 的真实 CourseLink、history.back/forward、0.3→0.4→0.3 三条往返流程：待处理运行停止、草稿保留、编辑器恢复并执行返回 99。额外修复 Activity 清理时设置 loading 并清空 editorRef/decorations，避免历史恢复先调用已销毁实例。
