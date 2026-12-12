# 在线实践代码编辑器调研

核查日期：2026-10-20。

范围：为 Agent 教程中的 TypeScript 编辑区选择候选，依据维护者 GitHub 仓库、官方文档和源码。项目当前使用 Next.js 16.4.2、React 19.3.0，见 [package.json](../../package.json)。电脑完成在线实践，手机优先阅读；执行轨迹需能定位到代码。

## 选型结论

**2026-10-20 用户确认采用 Monaco Editor，通过 `@monaco-editor/react` 接入。** 已安装稳定版 `monaco-editor@0.57.0` 和 `@monaco-editor/react@4.7.0`；安装与验证结果见[核查记录](../../.scratch/online-course/monaco-install-check.md)。以下保留候选比较及接入时的验证范围。

这是针对当前课程作出的工程判断：课程以 TypeScript 为主，完整的类型诊断、补全和悬浮信息更有助于学习者自行纠错；电脑为主要练习设备，Monaco 官方不支持移动浏览器这一限制可以通过手机只读代码展示处理。若更重视编辑器的嵌入灵活性、移动输入与按需组合，而愿意额外接入 TypeScript 语言服务，则优先考虑 CodeMirror 6。

Sandpack 更适合同时需要文件管理、打包和实时预览的教学 Playground；当前课程已经要求自定义执行轨迹、停止机制、工具权限和密钥隔离，因此不应仅为截图中的编辑框就直接引入整套运行方案。

## 候选与 GitHub 关注度

以下是本次读取 GitHub 页面时显示的近似 stars；不是精确实时计数或市场占有率。不同仓库职责、历史长度不同，不能直接按数字决定选型。

| 候选 / GitHub | 页面 stars | 主要定位 | 本项目判断 |
| --- | --- | --- | --- |
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | 约 46.9k | VS Code 使用的编辑器核心，提供编辑与语言服务接口 | 优先验证 TypeScript 编辑体验 |
| [Ace](https://github.com/ajaxorg/ace) | 约 27.1k | 成熟的浏览器代码编辑器 | 基础能力够用，完整 TS 语义能力需另接 |
| [CodeMirror 6 开发聚合仓库](https://github.com/codemirror/dev) | 约 7.8k | 分包编辑器系统的开发脚本与问题入口 | 重要备选，不能与 CodeMirror 5 老仓库混算 |
| [Sandpack](https://github.com/codesandbox/sandpack) | 约 6.3k | 代码编辑、打包、运行和预览的组件工具箱 | 需要完整 Playground 时再评估 |
| [Monaco React 封装](https://github.com/suren-atoyan/monaco-react) | 约 4.8k | `@monaco-editor/react`，封装编辑器生命周期 | 不是另一个独立编辑器内核 |
| [CodeMirror React 封装](https://github.com/uiwjs/react-codemirror) | 约 2.3k | `@uiw/react-codemirror`，CodeMirror 6 React 组件 | 与语言包及扩展组合使用 |

**维护状态注意：** `codemirror/dev` 的 GitHub 仓库于 2026-04-15 归档，README 明确宣布迁移到 [维护者的新代码托管站点](https://code.haverbeke.berlin/codemirror/dev)。GitHub 归档不能据此推断 CodeMirror 停止维护。新站点本次未成功读取，未核实迁移后的最新提交或发布时间；上表统计的是旧 GitHub 聚合仓库，而非 CodeMirror 6 全部包的总关注度。[迁移声明](https://github.com/codemirror/dev#readme)

## 能力与接入边界

### Monaco Editor

- 提供模型、语言 provider 和文件 URI 概念；TypeScript 导入解析依赖正确的模型 URI。语言服务在 Web Worker 中工作，需处理 Worker 资源的加载与部署。[官方概念与 Worker 说明](https://github.com/microsoft/monaco-editor#readme)
- TypeScript 语言服务可配置语法与语义诊断、编译选项，并注入额外的 `.d.ts` 定义。课程可为预设工具及模型客户端提供类型，避免把所有课程 API 都变成无类型全局变量。[LanguageServiceDefaults API](https://microsoft.github.io/monaco-editor/typedoc/interfaces/languages_features_typescript_register.LanguageServiceDefaults.html)
- 编辑器有装饰集合、标记和定位 API；可用来实现执行轨迹对应行高亮、错误位置标注与滚动定位。轨迹事件到源码位置的映射仍由课程运行层提供。[编辑器 API](https://microsoft.github.io/monaco-editor/typedoc/interfaces/editor_editor_api.editor.IStandaloneCodeEditor.html)、[装饰集合 API](https://microsoft.github.io/monaco-editor/typedoc/interfaces/editor_editor_api.editor.IEditorDecorationsCollection.html)
- 官方明确不支持移动浏览器；VS Code 扩展也不能默认直接在 Monaco 中使用。新接入应注意官方已经弃用 AMD 构建，优先验证 ESM 加载方式。[官方 FAQ 与安装说明](https://github.com/microsoft/monaco-editor#readme)
- `@monaco-editor/react` 提供编辑器、差异编辑器、多模型及生命周期回调。README 有 Next.js 说明，并指出直接访问 Monaco 实例需要浏览器环境；默认 loader 会从 CDN 加载，也支持传入 npm 安装的 Monaco。[封装文档](https://github.com/suren-atoyan/monaco-react#readme)
- 封装 README 对 React 19 指向 `@next` 安装标签，但 2026-10-20 通过 `pnpm view` 核实 npm 稳定版 `4.7.0` 的 peerDependencies 已包含 React 19，支持 `monaco-editor >=0.25.0 <1`，无需为此选择候选版。实际 Next.js/Turbopack 中的 ESM、Worker、SSR 和加载失败表现仍需验证。[已发布包元数据](https://registry.npmjs.org/@monaco-editor/react/4.7.0)、[README 版本提示](https://github.com/suren-atoyan/monaco-react#installation)

### CodeMirror 6

- 以扩展组合编辑能力，官方列出语法高亮、行号、补全、折叠、搜索以及移动端原生选择/编辑支持。[官方概览](https://codemirror.net/)
- `@codemirror/lang-javascript` 可启用 TypeScript/TSX，提供解析、缩进、代码片段与局部变量补全。源码显示这些能力来自语法解析器与补全源，**不能把启用 TypeScript 语法等同于已经接入 TypeScript 编译器的类型诊断**；需要完整类型检查、跨文件类型推导时，要另接语言服务或 LSP。[官方语言包源码](https://github.com/codemirror/lang-javascript/blob/main/src/javascript.ts)、[扩展与 LSP API](https://codemirror.net/docs/ref/)
- 行装饰可实现课时重点或执行轨迹高亮；编辑器不负责生成执行轨迹。[官方行装饰示例](https://codemirror.net/examples/zebra/)
- `@uiw/react-codemirror` 提供 React 组件、值变更回调、扩展、主题以及状态序列化入口。其 React 接入样例不等于当前 Next.js 项目已验证；建议把交互编辑器限制在客户端边界，正文继续按项目页面方案渲染。[React 封装文档](https://github.com/uiwjs/react-codemirror#readme)
- 默认编辑能力没有 Monaco 式的 TypeScript Worker 接入要求；若额外引入语言服务，Worker 或远端 LSP 的部署就成为新增成本。这里是根据其分包和语言扩展实现作出的判断，不是包体积或运行性能测量结论。[语言包源码](https://github.com/codemirror/lang-javascript/blob/main/src/javascript.ts)

### Ace

- 官方提供高亮、主题、折叠、搜索、多光标等基础编辑能力，已有独立构建和嵌入方式。[官网](https://ace.c9.io/)、[维护者仓库](https://github.com/ajaxorg/ace)
- 当前 TypeScript mode 的源码配置高亮与折叠，并将 `createWorker` 实现为返回 `null`；该 mode 本身并未提供 TypeScript 语义诊断 Worker。完整类型能力需要额外集成，不能把语言列表里有 TypeScript 当成 VS Code 级体验。[TypeScript mode 源码](https://github.com/ajaxorg/ace/blob/master/src/mode/typescript.js)
- 官方文档展示通过 Worker 返回语法错误、再设置 annotations 的扩展方式，但不同语言 mode 的配置需要分别检查。[Worker 扩展示例](https://ace.c9.io/#nav=howto)
- 可通过 React 封装或自行管理 DOM 生命周期接入。本文没有额外核实 React 封装的当前版本与移动端支持范围，不据此承诺 Next.js 或手机编辑兼容性。

### Sandpack

- 是在线打包与运行体验的组件工具箱，包含编辑器、预览等能力，不只是输入代码的编辑器。其默认 `SandpackCodeEditor` 基于 CodeMirror，并内置 TypeScript/TSX 语言支持。[定位](https://sandpack.codesandbox.io/docs)、[组件文档](https://sandpack.codesandbox.io/docs/advanced-usage/components)
- 官方支持替换成 Monaco；这也说明编辑层和运行层可以分开选择。内置 TS/TSX 语法支持不能直接作为完整 TypeScript 语义检查的证据。[Monaco 集成指南](https://sandpack.codesandbox.io/docs/guides/integrate-monaco-editor)
- 提供 Next.js App Router 的样式 SSR 示例；实际版本、主题注入与 hydration 仍需在项目中验证。[SSR 文档](https://sandpack.codesandbox.io/docs/guides/ssr)
- 是否满足课程的网络限制、停止保障、Key 隔离与可控工具调用，不能从“sandbox”名称推导。需要单独验证执行架构与桥接权限，本文没有验证这些能力。

## 对截图的实现建议

建议保留目前外层的文件页签、运行按钮、检查练习、保存状态和模型设置，把中间可编辑的代码区域交给候选库。这个分工可以避免为外观重写基础编辑能力，也让课时导航与运行逻辑独立于某个编辑器。

接入 Monaco 时，最小验证范围是：

1. 编辑 TypeScript，提供预设课程 API 的类型定义，能看到准确的补全和类型错误。
2. 点击执行轨迹能定位并高亮对应代码；修改草稿后不把旧轨迹错误地映射到新代码。
3. 切换课时保留各自代码草稿、光标和撤销状态，区分编辑器内存状态与浏览器持久化。
4. 明暗主题、中文输入、键盘操作与电脑视口布局正常；手机显示适合阅读的只读代码。
5. 当前 Next.js 构建中的 Worker 与编辑器资源可加载；无 CDN 或 Worker 加载失败时给出明确状态。

**运行按钮仍需要独立执行方案。** Monaco、CodeMirror、Ace 的编辑能力不会自动替我们实现 TypeScript 编译执行、死循环终止、模型转发和权限控制。Monaco 的语言服务 Worker 也不是供学习者代码执行的安全沙箱。设计应继续遵守 [ADR 0002](../adr/0002-browser-course-practice.md) 和 [ADR 0003](../adr/0003-transient-model-credentials.md)：可编辑代码不获得 API Key，实际隔离与停止机制通过独立测试验证。

已确认选型；尚未完成编辑器接入及包体积、性能、实际浏览器或当前 Next.js 兼容性测试。
