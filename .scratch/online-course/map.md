# Online course implementation

## Notes

按 [任务计划](ticket-plan.md) 的依赖顺序实施，集成分支 `codex/online-course`。

## Decisions-so-far

- [01 首节在线练习](issues/01-first-online-lesson.md)：确定以独立 Worker 内的 QuickJS WASM 执行课时代码，Monaco 使用本地资源与独立语言服务 Worker。课时、执行快照和可信检查契约已在 0.3 实际使用；[验证记录](evidence/01-first-lesson.md)。

- [03 执行过程与运行控制](issues/03-observable-bounded-runs.md)：异步 QuickJS 桥接、可信事件、源码映射、流式与单请求取消、宿主粘性预算已经通过真实执行和浏览器验证；[契约与证据](evidence/03-observable-runs.md)。

## Fog

- 其余任务和整体验收按图继续；目标尺寸截图需在最终验收补齐。
