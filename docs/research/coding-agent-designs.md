# Coding agent 核心设计调研：以 pi 为实现参考

核查日期：2026-12-10。课程“从 0 写一个 coding agent”以开源 coding agent **pi** 为主要实现参考，其他项目只作对照。pi 的细节直接读本机安装的 `@earendil-works/pi-coding-agent@1.8.0`（下文简写为 `PKG` = `~/.nvm/versions/node/v24.16.0/lib/node_modules/@earendil-works/pi-coding-agent/`）的 `dist/` 和 `docs/`，以及其依赖 `@earendil-works/pi-agent-core@1.8.0`（`PKG/node_modules/@earendil-works/pi-agent-core/`）。只调研，没有改代码。

## 项目对照

| 项目 | 地址 | 许可证 | 最近活动 | 对本课的参考价值 |
|---|---|---|---|---|
| **pi**（Mario Zechner，现归 Earendil） | [earendil-works/pi](https://github.com/earendil-works/pi)（原 `badlogic/pi-mono`，已重定向） | MIT | 2026-12-10 有推送；1.8.0 于 2026-12-03 发布 | 主参考：TypeScript、核心小、四个工具、源码可直接对照 |
| mini-swe-agent | [SWE-agent/mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) | MIT | 2026-12-08 | 只有 bash、每条命令独立子进程、输出超 10000 字符时保留首尾各 5000 |
| SWE-agent | [SWE-agent/SWE-agent](https://github.com/SWE-agent/SWE-agent) | MIT | 2026-12-08 | ACI 思路与 `str_replace_editor` 的来源 |
| Anthropic text editor / bash tool | [文档](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool) | 文档 | 现行 | `view`/`str_replace`/`create`/`insert`；错误文案示例 |
| OpenAI Codex CLI | [openai/codex](https://github.com/openai/codex) | Apache-2.0 | 2026-12-10 | `apply_patch` 格式、沙箱与审批分级、`update_plan`、压缩提示词 |
| Aider | [Aider-AI/aider](https://github.com/Aider-AI/aider) | Apache-2.0 | 2026-05-22（更新放缓） | SEARCH/REPLACE、udiff、宽松打补丁的实验数据 |
| opencode | [anomalyco/opencode](https://github.com/anomalyco/opencode) | MIT | 2026-12-10 | 内置 todo、权限配置（本次未深入） |
| Cline | [cline/cline](https://github.com/cline/cline) | Apache-2.0 | 2026-12-10 | 每步审批的 IDE 形态（本次未深入） |
| Thorsten Ball《How to Build an Agent》 | [ampcode.com](https://ampcode.com/how-to-build-an-agent) | 文章 | 2025-04-15 | Go，约 300 行，`read_file`/`list_files`/`edit_file`，适合做最小循环的对照 |

几处对照结论：

- 编辑工具的主流做法是“精确字符串替换 + 唯一性校验”。Anthropic 文档给的错误示例是 `Error: Found 3 matches for replacement text. Please provide more context to make a unique match.`。Thorsten Ball 的示例在 schema 里写了“must only have one match exactly”，代码却用 `strings.Replace(..., -1)` 替换全部匹配，并没有强制唯一。这正好可以当反面例子。
- Aider 的实验里，GPT-4 Turbo 用 SEARCH/REPLACE 得 20%，改用 udiff 后 61%；关掉宽松打补丁后编辑错误多了 9 倍（[来源](https://aider.chat/docs/unified-diffs.html)）。这说明格式要贴合模型训练分布，匹配也需要一定容错。pi 的 fuzzy 匹配就是这种容错。
- Codex 的 `apply_patch` 是自定义格式：`*** Begin Patch` / `*** Add File:` / `*** Update File:` / `*** Delete File:` / `*** Move to:` / `@@` 上下文 / `+ - 空格` 行 / `*** End Patch`（[parser.rs](https://github.com/openai/codex/blob/main/codex-rs/apply-patch/src/parser.rs)）。它表达力强，但本课每课只有 15–40 行，写不下这个解析器。
- Anthropic bash tool 文档的建议：每条命令都要有超时，超时后杀掉整个进程组；输出按行截断（示例 100 行）；API 自己不截断工具结果，所以必须由应用截断；命令校验优先用 allowlist；隔离要靠容器或虚拟机（[来源](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool)）。

## pi 的设计细节

### 1. 工具集

`createCodingTools` 默认给 `read`、`bash`、`edit`、`write` 四个工具。`createReadOnlyTools` 给 `read`、`grep`、`find`、`ls`，可以按需启用（`PKG/dist/core/tools/index.js`）。schema 用 typebox 定义：

| 工具 | 参数 | description 要点 |
|---|---|---|
| `read` | `path`；`offset?`（从 1 开始的行号）；`limit?`（最多读几行） | “output is truncated to 2000 lines or 50KB (whichever is hit first). Use offset/limit for large files.” |
| `edit` | `path`；`edits: [{oldText, newText}]` | “Every edits[].oldText must match a unique, non-overlapping region of the original file.” |
| `write` | `path`；`content` | “Creates the file if it doesn't exist, overwrites if it does. Automatically creates parent directories.” |
| `bash` | `command`；`timeout?`（秒，默认不设超时） | “Output is truncated to last 2000 lines or 50KB … If truncated, full output is saved to a temp file.” |
| `grep` | `pattern`、`path?`、`glob?`、`ignoreCase?`、`literal?`、`context?`、`limit?`（默认 100） | 返回带文件路径和行号的匹配行，每行最长 500 字符 |
| `find` | `pattern`（glob）、`path?`、`limit?`（默认 1000） | 遵守 .gitignore |
| `ls` | `path?`、`limit?`（默认 500） | 按字母排序，目录带 `/` 后缀，包含点文件 |

除 schema 外，每个工具还带两样东西：一句 `promptSnippet`，用于系统提示词里的工具列表；一组 `promptGuidelines`，用于系统提示词里的 rules。工具和提示词在同一个文件里定义，改工具时提示词跟着变。

### 2. read

- **不加行号**，原样返回文本。行号只出现在 `grep` 结果里。这和 Anthropic `view` 的做法不同。
- `truncateHead` 保留开头，有两个上限：2000 行、50KB，先到哪个算哪个，并且不会截出半行（`truncate.js`）。
- 截断提示会告诉模型下一步该用什么参数：
  - `[Showing lines 1-2000 of 5000. Use offset=2001 to continue.]`
  - `[Showing lines 1-812 of 5000 (50.0KB limit). Use offset=813 to continue.]`
  - 用户给了 `limit`、文件还有剩余时：`[300 more lines in file. Use offset=101 to continue.]`
  - 单行超过 50KB 时改为提示用 bash：`[Line 1 is 2.0MB, exceeds 50.0KB limit. Use bash: sed -n '1p' f | head -c 51200]`
  - 越界：`Offset 900 is beyond end of file (120 lines total)`

### 3. edit

算法在 `edit-diff.js` 的 `applyEditsToNormalizedContent`：

1. 去掉 BOM，把 CRLF 统一成 LF；`oldText` 和 `newText` 也统一成 LF。
2. `oldText` 为空时报错：`oldText must not be empty in <path>.`
3. 先精确查找，找不到再走 fuzzy 匹配。`normalizeForFuzzyMatch` 依次做：NFKC 规范化、去掉每行行尾空白、弯引号换成直引号、各种 Unicode 破折号换成 `-`、特殊空格换成普通空格。
4. 唯一性在 fuzzy 规范化后的文本上计数。
   - 找不到：`Could not find the exact text in <path>. The old text must match exactly including all whitespace and newlines.`
   - 多处匹配：`Found 3 occurrences of the text in <path>. The text must be unique. Please provide more context to make it unique.`
   - 批量编辑时文案里带 `edits[i]` 下标。
5. 同一次调用里的多处编辑都对**原文件**匹配，不是一处改完再匹配下一处。区间重叠时报：`edits[0] and edits[1] overlap in <path>. Merge them into one edit or target disjoint regions.`
6. 替换后内容没变时报：`No changes made to <path>. The replacement produced identical content. …`
7. 写回时，没改动的行保留原来的行尾和 BOM。
8. 返回给模型的只有一句 `Successfully replaced N block(s) in <path>.`。带行号的 diff 放在 `details` 里，供界面渲染，不进模型上下文。

此外，`prepareArguments` 会兼容模型的几种常见错误格式：把 `edits` 写成 JSON 字符串、只传一个对象、用旧版顶层 `oldText`/`newText`。同一文件的写操作由 `withFileMutationQueue` 串行化。

### 4. write

先 `mkdir(dirname, {recursive: true})`，再覆盖写入，返回 `Successfully wrote to <path>`。提示词规则是 “Use write only for new files or complete rewrites.”

### 5. bash

- **每条命令启动一个新进程**（`spawn(shell, [...args, command], {cwd, detached: true})`），不保持持久 shell 会话。`cd` 和环境变量不会延续到下一条命令，这一点和 mini-swe-agent 相同。
- stdout 和 stderr 交错合并。`truncateTail` 保留结尾 2000 行或 50KB，因为报错一般在输出末尾。超出上限时，完整输出写进临时文件（前缀 `pi-bash`），并附提示：`[Showing lines 4001-6000 of 6000. Full output: /tmp/pi-bash-xxx.log]`。
- 没有输出时返回 `(no output)`。
- 退出码非 0 时，在输出后追加 `Command exited with code N`，并标 `isError: true`。
- 超时会杀掉整个进程树，返回 `Command timed out after N seconds`。中止时返回 `Command aborted`。
- **默认不设超时**，只有模型传了 `timeout` 才生效。

### 6. Agent 循环（pi-agent-core `agent-loop.js`）

- 外层循环处理 follow-up，内层循环在“还有工具调用，或还有待注入的 steering 消息”时继续。每一轮：注入 pending 消息 → 流式请求模型 → 遇到 `stopReason` 为 `error` 或 `aborted` 时直接结束 → 执行工具调用 → 把工具结果追加进上下文。
- 工具执行默认 `parallel`：先逐个做预检（查找工具、校验参数、调用 `beforeToolCall`），再并发执行；结果消息按模型发出调用的顺序写回。某个工具声明 `executionMode: "sequential"` 时，整批改为串行。
- 预检和执行中的错误都转成 `isError: true` 的工具结果，不会抛出：`Tool X not found`、schema 校验失败、`beforeToolCall` 返回 `{block: true, reason}`、抛出的异常、`Operation aborted`。
- 模型输出因 token 上限被截断（`stopReason: "length"`）时，这批工具调用一律不执行，统一返回：`Tool call "edit" was not executed: the response hit the output token limit, so its arguments may be truncated. Re-issue the tool call with complete arguments.`
- `steer()` 发的消息在当前这批工具执行完之后注入；`followUp()` 发的消息等 agent 本来要停下时再注入。中止时，队列里的消息退回编辑框。

### 7. 系统提示词

`system-prompt.js` 把系统提示词拆成几个具名段落。下面是默认四个工具、一个 AGENTS.md 时的真实渲染结果，`<docs>` 段里的本机路径略去：

```text
You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code.

<tools>
- read: Read file contents
- bash: Execute bash commands (ls, grep, find, etc.)
- edit: Make precise file edits with exact text replacement, including multiple disjoint edits in one call
- write: Create or overwrite files

Additional tools may be available.
</tools>

<rules>
- Use bash for file operations like ls, rg, find
- Use read to examine files instead of cat or sed.
- You can inspect PI_* environment variables for current model and session details.
- Use edit for targeted changes. Batch changes to one file in a single call.
- Each edits[].oldText must exactly and uniquely match the original file. Keep matches short and non-overlapping; merge nearby changes without including large unchanged regions.
- Use write only for new files or complete rewrites.
- Be concise in your responses
- Show file paths clearly when working with files
</rules>

<docs>
Pi documentation (read only when the user asks about the harness itself, ...)
...
</docs>

<project_context>
Project-specific instructions and guidelines:

<project_instructions path="/home/user/project/AGENTS.md">
(AGENTS.md content)
</project_instructions>
</project_context>

<cwd>
/home/user/project
</cwd>
```

要点：

- rules 由各工具的 guidelines 去重合并，最后固定加两条。没启用 grep、find、ls 时，会多一条 “Use bash for file operations like ls, rg, find”。
- 1.8.0 的提示词里**没有日期**，只有 cwd，放在最后。
- `.pi/SYSTEM.md` 可以替换整个提示词，`APPEND_SYSTEM.md` 追加到末尾。

**上下文文件的发现规则**（`resource-loader.js` 的 `loadProjectContextFiles`）：

- 每个目录只取一个文件，候选顺序为 `AGENTS.override.md`、`AGENTS.md`、`AGENTS.MD`、`CLAUDE.md`、`CLAUDE.MD`。
- 先加全局 agent 目录（`~/.pi/agent/`）下的那份，再从 cwd 往上逐级查找祖先目录，按从根到 cwd 的顺序排列，越靠近 cwd 的越靠后。
- 无论项目是否受信任都会加载（见 `docs/security.md`）。

### 8. 上下文压缩（`docs/compaction.md`、`dist/core/compaction/`）

- 触发条件：`contextTokens > contextWindow - reserveTokens`，`reserveTokens` 默认 16384。检查时机在工具结果追加之后、下一次请求模型之前。模型报上下文溢出时，会压缩后重试一次。也可以用 `/compact [instructions]` 手动触发。
- token 估算用 `Math.ceil(chars / 4)`。如果有最近一次请求的 usage，就以它为基准，只估算之后新增的消息。
- 切点从末尾往前累加，直到达到 `keepRecentTokens`（默认 20000）。切点**不能落在工具结果上**，工具结果必须和对应的工具调用留在一起。
- 切点之前的消息先序列化成纯文本：`[User]: … / [Assistant]: … / [Assistant tool calls]: read(path="foo.ts") / [Tool result]: …`，这样模型不会把它当成对话接着写。每条工具结果截到 2000 字符。
- 摘要用的系统提示词原文：“You are a context summarization assistant. … Do NOT continue the conversation. Do NOT respond to any questions in the conversation. ONLY output the structured summary.”
- 摘要格式固定为 `## Goal` / `## Constraints & Preferences` / `## Progress`（Done / In Progress / Blocked）/ `## Key Decisions` / `## Next Steps` / `## Critical Context`，末尾附 `<read-files>` 和 `<modified-files>`。文件列表从历史里的工具调用参数 `path` 自动提取（`extractFileOpsFromMessage`），每次压缩都在上一次的基础上累加。
- 结果写成一条 `CompactionEntry`（含 `summary` 和 `firstKeptEntryId`）。原始消息仍留在会话文件里，只是不再发给模型。

### 9. 会话格式

- 会话存成 JSONL，第一行是 header：`{"type":"session","version":3,"id","timestamp","cwd"}`。
- 其余每行都有 `type`、`id`（8 位 hex）、`parentId`、`timestamp`，靠 `id`/`parentId` 连成一棵树。从任意节点继续对话，就是在同一个文件里开新分支。
- 条目类型有 `message`、`model_change`、`compaction`、`branch_summary`、`custom`、`label` 等。发给模型的上下文由当前分支重建（`docs/session-format.md`）。

### 10. 安全立场

- `docs/security.md` 原文：pi “does not ask for approval before every tool call”。
- 路径不限制在工作区内：`resolveToCwd` 接受绝对路径和 `~`。安全边界交给容器或虚拟机（见 `docs/containerization.md`）。
- “project trust” 只决定 `.pi/` 下的扩展、设置等资源会不会加载，不限制工具能访问什么。
- 需要审批时用扩展实现。扩展可以订阅 `tool_call` 事件，返回 `{block: true, reason}` 拦截调用。官方示例 `examples/extensions/permission-gate.ts` 用正则 `/\brm\s+(-rf?|--recursive)/i`、`/\bsudo\b/i`、`/\b(chmod|chown)\b.*777/i` 识别危险命令，有界面时弹窗确认，没有界面时直接拦截。`protected-paths.ts` 拦截对 `.env`、`.git/`、`node_modules/` 的 write 和 edit。

### 11. pi 刻意不做的功能

- README 原文：“Pi ships with powerful defaults but skips features like sub-agents and plan mode.”
- todo 不在核心里，只作为扩展示例（`examples/extensions/todo.ts`，动作有 list / add / toggle / clear）。状态存在工具结果的 `details` 里，切换分支时会跟着回到对应位置。`plan-mode`、`subagent` 也只是示例扩展。
- MCP 有变化：Armin Ronacher 2026 年 1 月写到 pi “no MCP support … not a lazy omission”（[来源](https://lucumr.pocoo.org/2026/1/31/pi/)），但 1.8.0 已经内置 MCP（`docs/mcp.md`，依赖 `@earendil-works/pi-mcp`）。课程里不要再说“pi 不支持 MCP”。
- 作者博文《[What I learned building an opinionated and minimal coding agent](https://mariozechner.at/posts/2025-11-30-pi-coding-agent/)》（2025-11-30）本次两次抓取都超时，没有核对原文。二手摘要说它的核心论点是 “context engineering is paramount”：现有 harness 会在背后往上下文里塞东西，界面上却看不到。博文“不做清单”的具体理由需要日后补读原文。

## 用到本课时要改的地方

浏览器 + QuickJS + 虚拟文件系统的环境下，有几处要偏离 pi：

1. **bash**：没有真 shell。建议仍叫 `bash`（和 pi、Anthropic 的命名一致），但只实现一个小命令解释器：`ls`、`cat`、`grep -n`、`npm test`（在 QuickJS 里运行项目测试）。退出码、尾部截断、超时的行为照抄 pi。超时靠 QuickJS 的 interrupt handler 实现。
2. **截断上限**：教学时调小，比如 read 用 200 行 / 8KB，bash 用 100 行，让学习者在小文件上就能看到截断提示。常量名沿用 `DEFAULT_MAX_LINES` / `DEFAULT_MAX_BYTES`。
3. **read 加不加行号**：pi 不加；Anthropic `view` 和 SWE-agent 加。建议必修课沿用 pi，保持 read 原样输出；行号作为 grep 的特性来讲，并解释为什么 edit 不依赖行号（Aider 的实验也表明模型处理行号不可靠）。
4. **Responses API 形状**：模型输出 `function_call` item（带 `call_id`、`name`、JSON 字符串 `arguments`），工具结果回填为 `function_call_output`。pi 的 `isError` 在这里没有对应字段，统一在 output 文本前加 `Error:`。
5. **安全**：虚拟文件系统本身就是隔离边界。课程可以在 pi 之外加一课“路径限制在工作区内”和“beforeToolCall 拦截”，并说明真实 pi 把这件事交给容器和扩展。

## 建议课程大纲（约 26 课，每课 15–40 行 TypeScript）

标“选修”的课，必修课不依赖其内容。

**第 0 章 先运行和观察**
1. 运行完整的 mini-pi，看它修好一个失败的测试，并阅读执行轨迹
2. 拆开一次请求：`input` 消息、`function_call`、`function_call_output`

**第 1 章 最小循环**
3. 调用一次 mock 模型，打印文本回复
4. 循环：有 `function_call` 就继续，没有就停
5. 工具注册表与分发：找不到工具时返回 `Tool X not found`
6. 参数解析与校验：JSON 解析失败、缺少必填字段时转成错误结果，不让循环崩溃
7. 轮数上限与 `AbortSignal` 中止

**第 2 章 读代码**
8. 虚拟文件系统与 `resolveToCwd`
9. `read`：`offset` / `limit`（从 1 开始）
10. `truncateHead`：行数和字节双上限，加上“Use offset=N to continue”提示
11. `ls`，以及 `grep`（带行号，限制匹配数）（选修：`find` glob）

**第 3 章 改代码**
12. `write`：自动创建父目录，覆盖写入
13. `edit` 第一步：精确替换，以及 not found 错误
14. `edit` 第二步：唯一性校验，以及 `Found N occurrences` 错误
15. `edit` 第三步：`edits[]` 都对原文件匹配，检测重叠，检测“无变化”
16. 选修：fuzzy 匹配（去行尾空白、统一引号和破折号）
17. 选修：生成 diff 给界面看（`details` 不进上下文）

**第 4 章 运行与验证**
18. `bash` 小解释器：`ls` / `cat` / `npm test`，合并输出
19. 退出码非 0 时追加 `Command exited with code N` 并标为错误
20. `truncateTail` 保留尾部，完整输出另存到虚拟文件 `/tmp/...`
21. 超时：`Command timed out after N seconds`
22. 验证闭环（场景课）：改代码 → 跑测试 → 读失败 → 再改，学习者只写判断“完成”的条件

**第 5 章 上下文**
23. 系统提示词构建器：preamble / tools / rules / cwd，工具自带 snippet 和 guidelines
24. AGENTS.md 发现：从 cwd 往上查找，按从根到 cwd 的顺序拼成 `<project_context>`
25. 压缩第一步：用 `chars/4` 估算 token、判断触发阈值、找切点（不能切在工具结果上）
26. 压缩第二步：序列化旧消息、生成结构化摘要、附上 read-files / modified-files

**第 6 章 安全与扩展（选修）**
27. `beforeToolCall` 钩子：危险命令正则拦截，受保护路径
28. JSONL 会话树：`id` / `parentId`，从某个节点分支
29. steering 与 follow-up 队列；todo 工具作为扩展的写法

## 来源

- 本机：`PKG/dist/core/tools/{read,edit,edit-diff,write,bash,truncate,grep,find,ls,index,path-utils}.js`、`PKG/dist/core/system-prompt.js`、`PKG/dist/core/resource-loader.js`、`PKG/dist/core/compaction/{compaction,utils}.js`、`PKG/docs/{how-pi-works,compaction,session-format,security,configuration,mcp,extensions}.md`、`PKG/examples/extensions/{permission-gate,protected-paths,todo}.ts`、pi-agent-core `dist/agent-loop.js` 与 `README.md`
- [earendil-works/pi](https://github.com/earendil-works/pi)，[Armin Ronacher 谈 pi](https://lucumr.pocoo.org/2026/1/31/pi/)，[Mario Zechner 博文](https://mariozechner.at/posts/2025-11-30-pi-coding-agent/)（未能抓取）
- [mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) 及其 [default.yaml](https://github.com/SWE-agent/mini-swe-agent/blob/main/src/minisweagent/config/default.yaml)
- [Anthropic text editor tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool)，[Anthropic bash tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool)
- [Codex apply_patch parser](https://github.com/openai/codex/blob/main/codex-rs/apply-patch/src/parser.rs)，[Codex 压缩提示词](https://github.com/openai/codex/blob/main/codex-rs/prompts/templates/compact/prompt.md)
- [Aider edit formats](https://aider.chat/docs/more/edit-formats.html)，[Aider unified diffs](https://aider.chat/docs/unified-diffs.html)
- [How to Build an Agent](https://ampcode.com/how-to-build-an-agent)
