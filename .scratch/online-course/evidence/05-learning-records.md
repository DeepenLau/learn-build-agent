# 05 学习记录与草稿版本：契约与验证

## 实现契约

- `LearningProgressProvider` 在根布局共享完成记录与上次位置。侧栏和总览按目录中基础篇有效课时的手动标记计数，分母固定 64；运行和规则检查不改完成标记。无有效位置回到首个已发布课时。
- `agent-lab:progress:v1` 仅写 `schema / completed / lastLessonId`。`agent-lab:draft:v1:<lessonId>` 每课独立，包含 `schema / lessonId / current / archives`；每个草稿仅含 `code / lessonVersion / exerciseVersion / checksVersion / updatedAt`。读回与写出都重建白名单对象。
- `useLessonDraft` 在读回完成后才挂载编辑器，初始化不写草稿。编辑立即更新当前引用，450 ms 合并保存；导航、页面隐藏和 beforeunload 同步 flush 当前引用。旧定时器不能写入旧版本或其他课时，也不能提前显示已保存。
- 读取失败或 JSON 损坏保留原存储，当前页面仍能编辑、导出。配额失败保留内存代码，状态明确失败。恢复空间后可重试；页面隐藏也会再次 flush。
- `LessonWorkspace` 的 `editCode` 继续维护 04 的检查 revision。确认重置/应用才调用 `draft.replace`，成功后停止执行并使旧检查过期；取消不改稿、不停止。旧版本替换先确认，然后用一次 localStorage 写入同时归档旧稿、设置新版起点；归档失败不更新编辑器。
- 根布局 `beforeInteractive` 脚本只将 popstate 转发为可取消的 `course-history-navigation-request`。它在 Next 路由器前安装，以防路由同步隐藏 Activity 后移除组件守卫。接受导航才触发 `course-before-navigation`，Workspace 和 CodeEditor 据此停止/卸载。普通 CourseLink 仍使用 02 的 request → approved 事件顺序。06 合并根布局时应同时保留该脚本、LearningProgressProvider 与其 ModelProvider。
- Monaco 初始化使用共享 Promise 合并并发挂载；失败清空 Promise，保留资源失败后的重试。
- 导出 JSON 是当前代码或某份归档代码及课时、版本信息。学习记录不会接收模型配置；注入的额外 `apiKey / providerConfig` 字段也会在读取/再次持久化/导出时排除。无需账号，不提供跨设备同步。

## 浏览器证据（2026-10-21）

共享 Ego TaskSpace 8，05 独立页面 p5，生产构建 `http://localhost:4305`。浏览器测试入口为 `tests/browser-records.mjs`；仅对本测试源的课程键和 `course05:quota` 测试键设置数据，没有清理浏览器全局资料。

通过：

1. TDD 首轮断言首次 0/64 为红；共享记录接入后总览与侧栏都显示 0/64、开始学习进入 0.3。草稿状态入口同样先确认缺失再接入。
2. 快速连续写入两份代码，保存中 → 已保存，刷新只读回最新 `return 305`。保存中切到待上线 0.4，再返回 0.3、刷新，保留最新 `return 506`。
3. 手动完成使总览与侧栏可见进度共同为 1/64，继续学习返回 0.3；刷新保留标记。失效 `999.999` 位置显示开始学习并回到首个已发布课时。Activity 隐藏节点不计入可见 UI 断言。
4. 在该源填满真实 localStorage 配额，编辑新增代码触发真实 QuotaExceededError；页面保留代码、显示容量不足、可取消 CourseLink 离开。实际下载 `/tmp/course05-quota-backup.json` 含未保存代码和版本信息。
5. 真实配额失败后 history.back 的确认取消，URL、可见课时都保持 0.3，Monaco 仍为可用，并能继续编辑 `return 511`。初次回归发现普通组件 popstate 监听会被 Next 提前隐藏 Activity 的清理移除；改为根布局早期事件桥后此场景通过。
6. `beforeunload` 事件在未保存时被 preventDefault；空间恢复后写入成功、刷新读回最新 `return 513`。真实刷新确认弹窗的验证限制见下节。
7. 将该课记录设为损坏 JSON 后刷新：显示读取/损坏错误，不覆盖原值；仍可编辑 `return 514` 并实际下载 `/tmp/course05-corrupt-backup.json`。
8. 在浏览器 Storage API 边界注入 SecurityError：进度与草稿明确报错，编辑和下载仍工作。移除注入后刷新恢复正常持久记录；下载证据 `/tmp/course05-unavailable-backup.json`。
9. 使用历史提交 `4b13a2d` 的真实 0.3 参考代码与规则 v1 草稿，读回后显示 v1 → v2；旧稿不被覆盖，明确用当前 v2 的四项规则检查，实际检查通过。
10. 迁移取消保留旧代码；真实配额不足时确认迁移仍保留旧代码并提示无法可靠归档。恢复空间后确认迁移切到新起点，旧检查过期。刷新及 0.3 → 0.4 → 0.3 后仍有归档原稿；实际下载 `/tmp/course05-archived-v1.json` 与原代码完全一致、规则版本仍为 1。
11. 旧记录注入 synthetic credential 字段，迁移后的存储及实际归档下载均不含该 sentinel、`apiKey` 或 `providerConfig`。
12. 重置取消/确认、参考预览/应用取消/确认均按约定执行；只有确认后的代码跨刷新保存，既有原稿归档保持可取回。
13. 真实阻断 `/monaco/vs/loader.js` 后显示编辑器失败、运行不可用；解除阻断并点击重试恢复。随后切课、返回、刷新可用，只加载一个 AMD loader，未捕获 `_amdLoaderGlobal` 重复声明错误。
14. 390×844 手机只读代码与示例结果，无运行、检查、应用、重置或迁移入口；完成按钮可用 Space 取消和重新标记。系统深浅主题背景不同、Geist 字体映射保留、无横向页面溢出。

## 检查与边界

- 已运行 `pnpm lint`；它被本机现有锁文件的 minimumReleaseAge 前置重校验拒绝（6 个现有依赖），没有变更依赖或全局策略。随后命令级 `pnpm --config.verify-deps-before-run=false lint` 通过。
- 命令级 `pnpm --config.verify-deps-before-run=false build` 通过，213 页面；`pnpm --config.verify-deps-before-run=false test` 24/24 通过。
- 本集成点只有 0.3 一个可编辑课时。已验证与待上线课时的往返和归属保护；两个正式可编辑课时之间的双向草稿隔离、快速保存切换由 12 在 06/07 内容合入后补验，当前不声称已验证。
- Ego 的 page.reload / location.reload 直接刷新，ControlOrMeta+R 未触发 beforeunload（事件计数为 0）。因此仅确认 beforeunload 取消事件的行为，未确认真实浏览器刷新/关闭弹窗的人工取消；12 或原生 UI 回归需补验。浏览器本身也可能限制未获用户激活的离开提示。
- 深浅/手机的结构、状态与布局为真实 DOM 检查；Ego 截图路径在本任务已有环境故障，截图级视觉对照由父任务 CUA 验证，不把 DOM 结果写成视觉截图验收。
- 仍未做跨标签页同步或跨设备同步，符合首版范围。没有推送、PR 或部署。
