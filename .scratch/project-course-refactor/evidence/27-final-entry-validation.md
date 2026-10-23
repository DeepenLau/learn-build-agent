# 最终工程入口与共享控件验证

本切片以 `2bc1a1e` 为基线，负责入口、源码选择与现有控件接线。累计业务行为由 27 的各阶段验证覆盖；本记录不关闭 27 或 30。

- `/experience` 直接运行 `evaluationCompleteProject`，不另建演示循环。阶段列表引用各已发布非选修阶段末课的原始 `ProjectSource`，切换时使用该课运行输入。个人工程只按明确操作读取快照。
- 首页进入最终体验或第一课。课程工作区回看早期课时也保留会话、偏好、报告、任务和评测入口；操作仍执行当前源码。未接通的命令不被界面伪装成已实现能力。
- 分析产物、修复差异和查询证据继续使用已有 `ProjectRunOutput`。独立包本来就复用相同业务控件并保留这些入口，本切片未修改其核心或服务。
- 体验路由位于 `/project` 布局之外，没有引入个人工程、学习记录或会话 Provider。既有体验存储命名空间和源码摘要校验保持不变。

验证：

- 首页缺少成品入口、早课隐藏已有操作、阶段选择丢失配套输入，分别先得到失败断言，再修复。日志：`27-final-entry-home-red.txt`、`27-final-entry-controls-red.txt`、`27-final-entry-stage-red.txt`。
- `project-final-entry`、`project-experience-view`、`project-experience` 共 **13/13** 通过。覆盖实际页面静态渲染、源码引用不替换、手机初始只读状态、个人与体验记录隔离、任务来源不匹配时保护旧状态。日志：`27-final-entry-tests.txt`。
- `pnpm lint`、`pnpm build`、`git diff --check` 通过。构建生成 `/experience` 路由。日志：`27-final-entry-lint.txt`、`27-final-entry-build.txt`。

未验范围：没有打开浏览器，没有完成 hydration 后的切换、按钮、下载或键盘走查。浏览器工具仍受保存权限/托管策略阻塞，这些项目保留在 30。未调用真实模型供应商。

后续接线：28 负责完整目录与旧版归档；29 发布毕业参考工程后须更新 `finalProject`，保持它与最后主线参考相同。源码绑定回归会检测遗漏，毕业源码模块不得反向导入这个聚合入口。

入口提交 `bc50f47` 后复查了第一课的正文入口：它仍链接旧版示例。现已指向 `/experience`，说明最终参考与个人源码的区别。导航断言先失败后通过，13 项专项测试和 lint 重新通过，见 `27-final-entry-guide-tests.txt` 与 `27-final-entry-guide-lint.txt`。这次文字/链接修正的完整构建由 27 合入后的最终验证覆盖；上面的构建日志对应 `bc50f47` 的入口接线。
