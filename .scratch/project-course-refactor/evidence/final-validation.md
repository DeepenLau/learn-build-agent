# 最终交付验证

> 这是收口前的历史快照；当前完成状态、替代验证依据及限制见[最终验收](30-alternative/closure.md)。

2026-10-23。集成分支：`codex/project-course-refactor`；起始快照：`04caf53ea0574b436514653ec472dfdfe21d1adf`。最终产品代码验证于 `8687c04`，此后的回归修复只改测试及证据。01–29 已 resolved；30 的实际浏览器交互仍未完成，整体 spec 保持 claimed。

## 检查结果

| 范围 | 实际结果 | 证据 |
| --- | --- | --- |
| 完整串行回归 | 817 项，814 通过，3 失败；无跳过。失败均定位为旧测试预期，保留原始结果 | [原始整轮输出](final-suite-initial.txt) |
| 失败项复验 | 两个测试文件共 7 项全部通过；未改变产品行为 | [回归修复](final-regression-followup.md) |
| 静态检查、生产构建 | `pnpm lint`、`pnpm build` 均 exit 0 | [命令与退出码](final-checks.json)、[构建输出](final-build.txt) |
| 工程语义审计 | 110 课、220 起点/参考变体、132 份独立源码、141 个版本，错误 0、版本冲突 0 | [完整类型报告](final-project-types.json) |
| 知识映射 | 208 个唯一旧课号；154 主线、9 主线＋选修、43 选修、2 选做；主线绑定缺口 0 | [映射快照](final-mapping.json) |
| 旧课兼容 | 64 份参考均通过、64 份故意失败均被识别；所有旧课起点/参考语义检查通过 | [运行报告](final-legacy-accept.json)、[类型输出](final-legacy-types.txt) |
| 双轴审查 | Standards 2 项、Spec 1 项已修复；独立增量复核未解 0 | [审查及复核](final-review.md) |
| 独立交付 | 另一代理只按包内说明安装、启动、执行评测，当前 6/6、基准 5/6 符合预期 | [独立说明复现](29-independent-reproduction.md) |
| 原工作目录 | 原 HEAD `0ce0f16`，开始时的 59 项文件内容全部保持 | [逐文件哈希](final-original-checkout.json) |

测试补修合入 `66c79c8` 后再次执行完整 lint 与生产构建，均 exit 0，见 [最终构建](final-build-after-tests.txt) 和 [最终 lint](final-lint-after-tests.txt)。`src/`、`scripts/`、依赖及构建配置与完整验证时一致。

整轮后的测试修复分别是：报告对照使用当前核心要求的显式 `preview-report`，两个传输断言比较实际 JSON 线上数据，不要求序列化后仍保留 `undefined` 属性。修复后仅复验相关两个文件，未重复耗时约 42 分钟的整轮；先前通过的 814 项产品代码没有再次改动。

27/29 已有实际导出包、新 Node 进程恢复、文件审批与幂等交付、冻结评测和取消证据，详见 [27 最终验证](27-final-validation.md) 与 [29 验证](29-validation.md)。独立复现使用任务构造的个人续写工程，不声称是用户浏览器当前草稿。最终包仅两处 README 说明与独立复现包不同，其余成员一致，见 [逐成员比较](29-final-archive-comparison.json)。

## 未完成边界

- 30 保留实际学习路径、原草稿/存储失败现场、刷新、下载、桌面/手机、键盘/输入法、主题与拖拽/滚动验收。用户已授权并设置始终允许，原标签仍被工具的保存权限或托管策略拒绝。没有换端口、浏览器或接口绕过，也没有把 CLI/SSR/构建当成浏览器操作。见 [最终工具拒绝](30-browser-policy-block.md) 和 [30 完整清单](../issues/30-complete-learning-journey.md)。原现场已有证据另存于 [备份清单](30-original-browser-backups.json) 与 `30-original-browser-backups.tar.gz`。
- 未据模拟测试推断真实供应商可用性、模型质量、费用或真人学习时长。
- 应用因任务或工作区置顶而拒绝归档。全部工作树保留，未绕过保护删除；见 [清理记录](final-worktree-cleanup.md)。

本次交付到独立集成分支，没有合并原 `main`、推送或创建 PR。

## 2026-10-24 续办增量

实际浏览器验收已推进到108节必修全部连续通过，新增修复、101项范围回归、真实下载包及进程恢复见[续办验收](30-resumed-validation.md)。原22/26浏览器配置仍无法定位，30与整体规格未关闭；本段不把新实测当作原现场复验。
