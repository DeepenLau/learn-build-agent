# Spec 增量复核 — 725ca03...143612b

结论：初审 P2 已解决；本次增量未发现新的可确认规格问题。初审文件保留不变。

- `evaluation-engine.ts:43–57` 在派发前校验并复制 `textPreviewSamples`，将完整协议名单写入报告。取消只把后续样本置为 skipped，名单仍随报告、进度快照及持久化记录保留。
- `evaluation-history.ts:10` 读取时复用相同白名单校验。`evaluation-engine.ts:81–95` 重放时保留完整名单，同时核对已存在步骤的协议、问题和 grant；历史无名单且启用样本缺输入时明确报 `evaluation_replay_input_missing`，不再默认补命令对象。冻结 plan、planDigest、规则及源码的路径未改变。
- 追加测试通过公开执行入口制造取消，保存后新建 `EvaluationHistory` 读回，再重放完整 12 行并比较结果、计划和源码摘要（`tests/project-evaluation-legacy-replay.test.ts:84–99`）；另覆盖旧/新协议、非法名单、缺失/矛盾证据及独立包 HTTP。测试内容与原缺陷对应。

规格核对：`spec.md:116`“用同一批案例比较工程版本的成功率与成本”，`spec.md:233`“不同版本使用同一数据、样本和规则比较”，以及 `issues/30-complete-learning-journey.md:24` 的原计划摘要、完整分母和两份源码要求，均不再受到原 P2 的协议回退影响。

本次仅静态复核固定提交及新增测试内容，未重跑测试、未改仓库；实现者报告的红绿结果不作为本审查独立实测。实际浏览器连续性仍未验证，HTTP 与历史对象重建不能代替浏览器刷新验收（`spec.md:264`；issue 30:24）。
