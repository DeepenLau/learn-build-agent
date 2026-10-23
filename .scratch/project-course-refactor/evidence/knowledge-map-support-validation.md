# 208 项映射数据与实际绑定接口

此支撑切片基于 `0894527`，用于 28 接入目录、映射和旧课页面，不关闭 28。

`knowledge-map-data.json` 保留正式附件的 208 行原课号、题目、归属、阶段/选修位置和验收要求。`getKnowledgeMapping` 从当前 `projectLessons` 读取实际绑定课时、版本、代码引用及行为规则版本；没有绑定时返回空列表，不补造课时或可运行入口。

3 项检查通过：原目录 208 个唯一 ID 一致；154 主线、9 拆分、43 选修、2 选做；每行与规格原文逐字对应；实际选做绑定和源码引用可以解析。`pnpm lint`、`pnpm exec tsc --noEmit --pretty false`、`git diff --check` 通过，日志见 `knowledge-map-support-tests.txt`、`knowledge-map-support-lint.txt`、`knowledge-map-support-types.txt`。页面构建在 28 正式接入后统一执行，本切片没有新增路由。

当前基线仍缺少 0.3、16.8、16.10、16.12 的实际课时绑定；后面三项依赖 29。已有 `legacyTopics` 标签不能单独证明整项知识已经讲解或验收。28 仍须核对正文、纠正 11.2/11.3 等接线、实现选修状态页，并在 29 合入后检查全部主线位置。浏览器 UI 与原旧稿现场未验。
