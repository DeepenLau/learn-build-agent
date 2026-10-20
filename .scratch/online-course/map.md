# Online course implementation

## Notes

按 [任务计划](ticket-plan.md) 的依赖顺序实施，集成分支 `codex/online-course`。

## Decisions-so-far

- [01 首节在线练习](issues/01-first-online-lesson.md)：确定以独立 Worker 内的 QuickJS WASM 执行课时代码，Monaco 使用本地资源与独立语言服务 Worker。课时、执行快照和可信检查契约已在 0.3 实际使用；[验证记录](evidence/01-first-lesson.md)。

- [02 完整目录与课时状态](issues/02-course-catalog.md)：208 节目录、具体目标、实际发布状态、搜索与导航、手机目录焦点和主题选择已交付；CourseLink 先触发可取消的学习记录守卫，再通知执行器停止。实际浏览器流程及生产构建通过；[验证记录](evidence/02-course-catalog.md)。
- [03 执行过程与运行控制](issues/03-observable-bounded-runs.md)：异步 QuickJS 桥接、可信事件、源码映射、流式与单请求取消、宿主粘性预算已经通过真实执行和浏览器验证；[契约与证据](evidence/03-observable-runs.md)。

- [05 学习记录与草稿版本](issues/05-learning-records-and-draft-versions.md)：每课自动保存、共享 64 分母手动进度、失败导航保护、白名单导出和可取回原稿的原子迁移已实现；真实配额/损坏/旧版本等浏览器流程通过，双可编辑课时与刷新弹窗的待补验范围见[验证记录](evidence/05-learning-records.md)。

## Fog

- 其余任务和整体验收按图继续；目标尺寸截图需在最终验收补齐。
