# Issue tracker: Local Markdown

需求与任务存放在 `.scratch/`。

## 约定

- 每个功能一个目录：`.scratch/<feature-slug>/`。
- 需求说明：`.scratch/<feature-slug>/spec.md`。
- 实现任务：`.scratch/<feature-slug>/issues/<NN>-<slug>.md`，
  从 `01` 编号，每个任务独立成文件。
- 分诊状态写在任务文件顶部的 `Status:` 行，取值见 `triage-labels.md`。
- 评论和讨论追加到文件末尾的 `## Comments` 下。
- `.scratch/` 与 `docs/research/` 都在 `.gitignore` 中，git worktree 检出后不存在；给 worktree 子 agent 的上下文指针一律写主仓库的绝对路径。

## 技能操作映射

- “发布到任务跟踪器”：按上述约定创建文件，按需创建目录。
- “获取相关任务”：读取用户指定路径的文件；
  仅提供编号时，在对应功能目录下查找。

## Wayfinder 操作

- 地图：`.scratch/<effort>/map.md`，包含 Notes、
  Decisions-so-far 和 Fog。
- 子任务：`.scratch/<effort>/issues/<NN>-<slug>.md`，
  从 `01` 编号，正文记录待解决的问题。
- `Type:` 取值：`research`、`prototype`、`grilling`、`task`。
- `Status:` 记录 `claimed` 或 `resolved`。
- 依赖写为 `Blocked by: NN, NN`；全部依赖为 `resolved` 才解除阻塞。
- 从尚未解决、无阻塞且未认领的任务中，优先选择编号最小的任务。
- 开始工作前，先保存 `Status: claimed`。
- 完成后，在 `## Answer` 下追加答案，设置 `Status: resolved`，
  并向地图的 Decisions-so-far 追加结论摘要及任务链接。
