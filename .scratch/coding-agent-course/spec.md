# 新课程：从 0 写一个 coding agent

Status: resolved

## 需求

新增第二门课《从 0 写一个 coding agent》，以开源的 pi（earendil-works/pi，MIT）为实现参照。

已确认的决定：

- 独立成课。第 0 章快速重温：把文件交给模型、让模型自己要文件、循环到模型说完。
- 一次做完：路由和进度按课程拆分、虚拟文件系统和模拟模型、全部课时、介绍页、测试。
- 练习环境是内存里的小项目 shop（`/workspace/shop`），`npm test` 真的执行项目里的测试。

## 实现

- 路由：`/courses/coding-agent`、`/learn/<courseId>`、`/learn/<courseId>/<lessonId>`。旧的 `/learn/<lessonId>` 永久跳转到 `/learn/build-agent/<lessonId>`，`/learn` 跳到首页课程区。
- 进度：第一门课沿用旧的 localStorage 键；其他课的键是 `agent-lab:lesson:<course>/<id>`。
- 课时数据：`src/lib/lessons/coding/chapter-0..7.ts`，目录在 `coding/curriculum.ts`，两门课在 `src/lib/lessons/catalog.ts` 登记。
- 运行时扩展：`src/lib/lessons/coding/runtime.ts`（`CODING_RUNTIME`），只在 coding 课的运行里加载。包括虚拟 fs / path、模拟 shell（`runCommand`）、项目测试、模拟用户（`confirm`、`simulateTyping`）、已提供的工具和 `agentLoop`，以及按课程任务回答的模拟模型（上下文上限 1500 token，按字符数 / 4 估算）。
- 默认流式输出：0.1 在文件开头写出 `streamResponse(request)`（`stream: true`，边生成边打印，返回完整回复），之后的课时由运行时提供同名函数，`agentLoop` 也用它。`main` 不再 `console.log` 回答。选修 E1、E2 给 `streamResponse` 传 `onText`，把文字作为 `text_delta` 事件交给界面。第 4 章写摘要的请求不打印，仍用 `client.responses.create`。
- 循环统一叫 `agentLoop({ tools, input, ... })`，返回 `{ text, input }`：0.3 写出第一版，1.4 加错误处理，5.1 加 `beforeToolCall`，5.4 加 `getSteeringMessages`，其他课时提供的就是这个函数。
- 已提供函数预览：课时页文件栏下面列出这一课已提供的函数，点开显示来源课时参考实现里的那一段，可以固定到底部面板。来源对照表在 `coding/provided.ts`，截取逻辑在 `provided.ts`。
- 演示"模型犯错、工具报错"的课时（2.2–2.4）：模拟模型按剧本一定犯错；真实模型由它自己处理，不强制重现，课文里说明真实模型可能碰不到这个错，想看就关闭真实模型再运行。「提交」的检查始终用模拟模型。
- 调研记录：`docs/research/coding-agent-designs.md`。

## 课时（8 章 28 节必修，3 节选修）

0 重温：show-file、read-tool、agent-loop
1 读：ls-tool、read-range、grep-tool、read-agent
2 改：write-tool、edit-tool、edit-unique、multi-edit、fix-agent
3 跑：bash-tool、tail-output、bash-timeout、green-agent
4 上下文：system-prompt、agents-md、compaction、compaction-files
5 控制：tool-hook、permission-gate、protected-paths、steering
6 会话：session-jsonl、session-resume、session-tree
7 结业：mini-pi
E 选修（接上界面）：loop-events、edit-details、headless-confirm

完整的终端界面（ANSI、差量重绘、输入框）不放进这门课，以后需要再单独开续课。

## 验证

`COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts` 只跑这门课；`pnpm test` 跑全部。
- 项目文件按课时进度加入（`coding/project-files.ts` 的 `FILES_SINCE`）：只增不减，只看当前打开的课时，与学习进度无关。logs/build.log 从 1.2、.env 从 1.3、dist/ 从 3.1、两份 AGENTS.md 从 4.2、/home/me 下的文件从 6.2 起出现；该课开头自动提示"项目里多了…"。AGENTS.md 推迟到 4.2，是为了不让真实模型在前几章读到"改完运行 npm test"而打乱演示。
