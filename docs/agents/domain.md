# Domain Docs

采用 single-context 布局：

- 根目录 `GLOSSARY.md`：领域术语。
- `docs/adr/`：架构决策记录。

## 探索代码前

读取 `GLOSSARY.md`，以及 `docs/adr/` 中与当前任务相关的决策。

文件不存在时直接继续。由 domain-modeling 技能在术语或决策明确后按需创建。

## 使用领域术语

任务标题、重构建议、假设和测试名称使用词汇表中定义的术语。

遇到未收录的概念，先判断是否已有对应术语；
确有缺口时，记录供 domain-modeling 后续处理。

## 架构决策冲突

方案与现有 ADR 冲突时，明确指出 ADR 编号、冲突内容和重新讨论的理由。
