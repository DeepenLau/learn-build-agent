# 01 首节在线练习验证

2026-10-21；分支 `codex/course-01`；课时 `/lessons/0.3`。

## 实现与公开契约

- `src/lib/course/types.ts`：课时、正文、练习起点／参考实现、预置数据、不同输入的检查用例和版本。
- `src/lib/course/first-lesson.ts`：0.3 正式内容；起点返回第一条销售额 120，参考实现求和 680，替换数据后返回 35。
- `src/lib/execution/sandbox.ts` 的 `executeSandbox`：实际 TypeScript 转译后在独立 QuickJS WebAssembly VM 中执行；执行 Worker 与 Monaco 语言服务 Worker 分开。
- `src/lib/execution/client.ts` 的 `startExecution`：宿主创建 Worker，提供结果 Promise 与停止操作；运行／检查快照具有独立 ID、课时、版本、代码和模式。
- `src/components/course/lesson-workspace.tsx`：正文、编辑、数据预览、运行／检查、结果、参考预览与重置保护。后续接入目录、持久化和丰富轨迹。

## 隔离与预算

QuickJS guest 没有浏览器／Node 对象；宿主仅注入 JSON 数据与受限 console，没有注入页面、存储、网络、Worker 通信、凭据或模块加载能力。guest 的 Function 仍在 guest realm。检查由宿主比较实际返回值，打印成功不会产生通过状态。

本课参考实现浏览器运行约 100 ms，预算为 1500 ms guest 时间、16 MiB guest 堆、8000 字符／200 条输出。宿主额外给予资源初始化 5000 ms，之后直接 terminate Worker。guest 无法改写中断处理器；输出与返回值有大小限制。后续课时依据各自参考和故障样例调整预算。

## 已通过

- `pnpm lint`、`pnpm build`、`pnpm test`。实际命令使用 `--config.verify-deps-before-run=false` 避免 pnpm 非 TTY 校验问题；构建保持原 Turbopack 配置。
- 5 个执行器／检查边界测试。先记录 missing module 红灯，再实现取得绿灯。覆盖真实 TS、数据、无权限全局、抛错、无限循环、输出与异常消息限制、恢复执行和不同输入的可信检查。
- `tests/browser-lesson.mjs`：15 项浏览器断言通过。进入课时；起点 120；改稿求和 680；两份数据验收；改稿过期与伪造失败；抛错；页面／存储／凭据哨兵／网络／宿主进程不可访问；循环超限；主动停止；再次运行；重置取消／确认；TS Worker 真实类型错误 2322；数据一致；键盘标签；系统深色；390×844 手机只读且无运行／检查／替换入口。
- 屏蔽编辑器 loader 后正文可读，运行／检查禁用；解除屏蔽并重试恢复。
- 屏蔽 `/runtime/ts-language-worker.js` 后编辑器仍可用，单独显示语言服务失败；解除屏蔽并重试恢复诊断。
- 真实失败测试发现 Monaco 0.57 会在 AMD 加载时覆盖 Worker 工厂；已将项目工厂安装移到 AMD 完成之后。

## 验证范围

ego-browser 截图与 CDP 截图超时／失败。父任务已用内嵌浏览器取得 1265×712 深色桌面截图。1440×960、390×844 的截图级视觉对照留给整体验收；这些目标尺寸的功能断言已通过。

本课不调用模型、无需凭据；模拟数据验收不代表模型质量。完整目录、持久化、完整轨迹等按任务图继续实现。
