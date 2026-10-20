# 06 真实模型接入证据

2026-10-21；分支 `codex/course-06`，起点 `41e1540`，已合入 04 的集成提交 `feb8467`。仅以已有合法凭据为真实验证前提；用户未提供 Key，原仓库与本工作树无项目 `.env*` 文件，本任务未搜索私人凭据。

## 最终整链验收修正：流式入口

2026-10-21，基线 `416b025`。旧的 SDK 传输测试直接传入 `stream:true`，浏览器流式夹具又忽略实际请求标志，所以此前“流式通过”只能证明分段处理与取消机制，不能证明 `course.stream()` 会真正发送流式请求。任务 12 的整链探针发现：0.11 参考实现走真实路径时，两家都会收到 `stream:false`，最终返回空文本却标记完成。

- 先用 `tests/model-stream-chain.test.ts` 对 OpenAI、DeepSeek 分别运行原始 0.11 参考实现，经过真实 QuickJS → `createModelHandler` → `handleModelRequest` → 官方 SDK，仅替换最外部 fetch 传输。替身根据请求的 `stream` 字段返回 SSE 或普通 JSON；两家均先失败，观察到 `false`。
- 修复位于可信 `stream-open` 边界：经过请求校验后强制 `stream:true`。没有修改任何课时代码或普通 `course.model` 入口；即使调用者显式传 false，`course.stream()` 也保持流式语义。
- 8 项整链回归通过：两家各覆盖原课时流式输出、显式 false、普通调用的缺省／false／true，以及收到首段后取消。断言真实出站字段、`text-delta`、最终拼接文本、验证标签、取消传递、部分输出保留、无后续请求或成功终态。
- `tests/browser-models.mjs` 的流式场景现在同时要求请求 `stream===true`，并直接断言该字段。Ego taskSpace 8 / p12 / 4316 生产预览下，修正后的8组完整配置／运行／停止／模式／刷新／手机流程已通过；测试结束关闭p12、恢复媒体与尺寸覆盖并停止4316。
- 基于 `416b025` 的修复后相关40项、全套103项测试、50课语义检查、lint、build通过。随后合入最新集成 `384ed9e`（第11任务）形成 `d4979e2`，重新执行全套 **123 项测试**、**64 课共128份起点／参考代码的语义检查**、`pnpm lint`、`pnpm build`，全部通过。

以上仍是可控传输，不是 OpenAI／DeepSeek 真实联网验证；两家未验证项目保持如下表。

## 交付与信任边界

- 0.10 OpenAI 普通调用、0.11 DeepSeek 流式调用已发布，各有完整正文、配置步骤、错误判读、模拟参考实现／故障样例／变化响应检查和真实质量清单。
- 根布局的 `ModelProvider` 仅在 React 内存保留供应商、Key、模型、下次模式和已观察响应类型。配置应用零请求且尚未验证，取消丢弃编辑，切换供应商清空草稿 Key；导航保留、刷新清空。学习记录与导出不接收模型配置。
- `createModelHandler` 每次启动复制配置。只有该可信页面闭包持有 Key；Worker 只得到请求、规范化响应和白名单错误码。执行快照只记模式、供应商和模型名，不含 Key。
- `/api/model` 用 `openai@7.39.0` 的 `responses.create`；两家均显式 Key／固定地址／`maxRetries:0`／禁 SDK 日志／不继承组织与项目身份，出站 headers 仅保留此次 Key 与 JSON 类型，拒绝重定向。
- 请求 envelope 读入上限 48 KB；文本／函数工具请求限制 32 KB、64 个输入项、8 个函数、单函数 schema 4 KB。禁止自选地址、文件／图片、内置工具、服务端会话等越界能力。后端从已发布课时重新取输出上限与超时，不信任调用方提供预算。
- 每次运行总请求数与输出额度在可信执行器和页面 handler 内执行；handler 对并行请求先预留额度，失败不退款，收到合法 usage 后归还未使用额度。发送前限制 `max_output_tokens`，后端逐次再次校验该值。服务器响应流读取阶段累计 128 KB 上限，在 SDK JSON 解析之前取消；规范化 output 另限 32 KB。
- 普通、流式、函数响应只返回允许字段；OpenAI 的 encrypted reasoning 与 assistant phase 保留供上下文续接，DeepSeek 不接受不支持的加密推理。函数参数增量不触发工具；完整函数调用仅从成功终态回传。
- SSE 必须收到 completed；incomplete、failed、EOF、取消分别处理，保留已有文本。停止传递到 fetch 和 SDK signal。本平台不保证上游立即停止计算或撤销计费。
- 错误以固定 `code：中文说明` 进入 guest 的 Error.message；没有 Error.code 契约。未知异常归一为 upstream，不透传 SDK body、headers 或原始错误。已知类别包括配置、参数、能力、预算、认证、权限、余额、模型、限流、超时、网络、上游、截断、断流、格式、停止。

## 已执行验证

- `pnpm --config.verify-deps-before-run=false test`：48 项通过，含 17 项模型服务器公开边界、5 项可信主机边界，以及两节参考／错误／伪造响应的行为检查。
- `tests/models.test.ts` 对 OpenAI 和 DeepSeek 分别使用真实官方 SDK 的可控 fetch：固定 endpoint、禁重试、普通／函数上下文、流式文本与函数终态、截断／失败／EOF、401／402／403／404／429／503、取消、重定向、请求拒绝、输出预算、读取期响应大小限制、跨片段 Key 脱敏。OpenAI 单独检查无状态 encrypted reasoning／phase 回传，DeepSeek 检查拒绝不支持的字段。
- `tests/model-host.test.ts`：启动快照不受原配置变更影响；发送前限制剩余输出；请求耗尽不再派发；稳定错误码贯穿沙箱且原始异常脱敏。
- `tests/provider-lessons.test.ts`：0.10／0.11 参考实现通过，故障样例与常量伪造答案失败。模拟验收只证明执行与响应处理，不证明真实模型答案质量。
- `pnpm lint` 与 `pnpm build` 通过。使用 Node 24.16.0／pnpm 11.7.0。原锁文件的发布时间限制需单次安装参数覆盖，仓库策略未改；新增依赖只有官方 SDK，锁文件同步。
- Next 本地文档说明启用 Cache Components 后不支持 runtime 导出；已移除路由的多余 runtime 配置，采用默认 Node.js 运行时。
- `tests/browser-models.mjs`：Ego taskSpace 8 / p6 / 4306 生产构建下，8 组实际浏览器流程通过。覆盖字段缺失、应用配置零请求／尚未验证、取消保留、切供应商清 Key／固定地址、Tab 焦点约束／Esc 返回、可信页面实际调用、Worker 无 Key、运行中修改配置后两次请求仍绑定旧 Key、跨课导航保留配置、DeepSeek 部分流停止并 abort、认证错误无回退、主动模拟后不发请求、旧结果模式不变、刷新清 Key、390px 只读示例与系统暗色。
- 浏览器真实模式的网络在页面 fetch 边界使用可控响应，只证明界面／Worker／可信页面调用链；SDK／后端另由传输测试验证，不冒充供应商联网。
- Base UI 关闭动画和焦点守卫存在异步过程；最初测试立即断言产生瞬态失败。改为等待 overlay 移除和焦点回到弹窗后，完整流程通过；没有改写 UI 焦点行为来迁就测试。
- CUA IAB 视觉核对实际 CSS 视口 1440×960 与 390×844，已查看桌面课时、浅色配置、手机浅／深配置及手机正文；无横向溢出或控件遮挡。Geist 变量映射保持，系统深色与显式浅色均检查。截图见 [06-visual/report.json](06-visual/report.json)，记录 CSS 尺寸与 PNG 实际像素区别；截图运输可能缩放，不把像素尺寸冒充 CSS 尺寸。
- 补充预算回归：真实 handler 的 budget 错误被 guest 捕获后，仍以 limited 停止且不再派发，不允许返回伪造完成。

## 官方来源与实际联网边界

核对日期 2026-10-21：

- [OpenAI TypeScript SDK](https://developers.openai.com/api/reference/typescript)：Responses、custom fetch、AbortSignal、默认重试与关闭重试。
- [OpenAI 流式响应](https://developers.openai.com/api/docs/guides/streaming-responses)：语义事件与响应终态。
- [OpenAI 推理模型](https://developers.openai.com/api/docs/guides/reasoning)：当前文档明确 `store:false` / ZDR 自动返回 encrypted_content，legacy include 仍兼容但不必传；回放需保留 reasoning 与 assistant phase。因此可信适配层使用 store:false，未添加冗余 include。
- [OpenAI 函数调用](https://developers.openai.com/api/docs/guides/function-calling)：函数定义、arguments、call_id 对应与推理上下文。
- [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna)：当前默认模型依据，账户权限仍需实际验证。
- [DeepSeek Responses 兼容性](https://api-docs.deepseek.com/zh-cn/guides/responses_api/)：固定地址、deepseek-flash / deepseek-v4-pro、无状态限制、参数差异、流式与函数行为。
- [DeepSeek 错误码](https://api-docs.deepseek.com/quick_start/error_codes/)：余额、限流、过载等区别。

| 供应商 | 官方文档 | 真实 SDK＋可控传输 | 真实联网 |
| --- | --- | --- | --- |
| OpenAI | 已核对 | 普通／流式／函数／取消及上述边界通过 | 未验证：Key 认证、模型权限、普通文本、真实流式、函数往返、取消表现、答案质量 |
| DeepSeek | 已核对 | 普通／流式／函数／取消及上述边界通过 | 未验证：Key 认证、模型权限、普通文本、真实流式、函数往返、取消表现、答案质量 |

可控传输通过不能替代这两行逐家的真实联网证据。约 10 分钟是课程目标，尚未进行真实学习者试学校准。
