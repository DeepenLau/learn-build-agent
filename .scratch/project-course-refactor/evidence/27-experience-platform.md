# 27 Experience 平台切片验证

工作树：`/Users/deepen/.codex/worktrees/project-course-27-experience/learn-build-agent`；分支 `codex/project-course-27-experience`；基线 `0a22655`。没有复制父工作树未提交的S4修改。

## 交付接口

`ProjectExperience({finalProject,stages})` 接收精确ProjectSource和只读阶段数组：`{id,label,stage,project}`，阶段条目类型由 `src/lib/project-course/experience.ts` 导出。组件没有import最终项目常量，没有新增route，也不修改Workspace、standalone client、core/runtime、阶段工程/目录/课程。

新页面应放在 `/project/layout.tsx` 之外，继续使用根ModelProvider。否则祖先个人Provider仍可能初始化/迁移记录；组件自身不挂个人Draft/Progress/Context Provider。

- 默认选择finalProject；阶段选择只换传入源码。源码展示只读，下载交给ProjectExport。所有run/明确命令直接委派同一个startExecution，不写另一个Agent。当前采用normal场景；阶段专用故障选择器未复制到这个平台组件。
- 浏览器Preference/Report/Task工厂新增 `scope:'personal'|'experience'='personal'`。personal使用原键，experience在键后加`:experience`；实例缓存与事务/任务运行Web Locks一并分开。
- ContextStore协议未改。createExperienceContext只通过既有storage注入把键映射到`:experience`，保持稳定server snapshot与原capture/commit保护。
- `drafts.ts`只导出现成纯reader。readPersonalProject只调用传入storage.getItem；不load/init/flush/migrate/setItem。只有点击“查看我的工程快照”才读取；不存在就给第一课链接；损坏保留原文可下载。再次读取失败也保留已获得的旧快照，不悄悄改选最终源码。
- 核心project.id/version/files原样进入执行、批准绑定和任务上下文。所有体验会话/偏好/报告/任务均使用体验scope，个人工程与完成记录不被体验操作改写。
- 复用Model/Conversations/RunConsole（含AnalysisResults）、ReportControls、Tasks、Preferences与ProjectExport。报告/任务IO与执行handler使用同一体验Store实例。切换版本保留体验记录，旧记录仍由核心sourceDigest规则保护。
- 同步busy保护、导航/unmount停止、已有startExecution的Worker/模型取消与TaskHandler.close；MCP仍使用既有Worker内协议连接，没有新增MCP管理器。

## 验证

- `/tmp/project-course-27-experience-final-tests.txt`：8/8公开测试通过。包括三种Store的同ID隔离/锁/批准不串用；个人源码getter-only读取、损坏原文保留；真实executeSandbox会话保存与新ContextStore读回；精确Source选择；真实任务运行关闭锁后重新读取，换源码仍拒绝且原状态不变；SSR默认精确final源码、无个人存储读取/初始化、无学习标记或检查入口。
- `/tmp/project-course-27-experience-shared-tests.txt`：57/57串行回归通过，涵盖上述用例和草稿、会话、偏好、报告、任务现有公共边界。
- `/tmp/project-course-27-experience-lint.txt`：pnpm lint exit0。
- `/tmp/project-course-27-experience-build.txt`：pnpm build exit0。
- git diff --check通过。新增文案已按humanizer全文审读。

namespace红灯是现有工厂忽略scope、从个人记录读到数据/共享锁/审批账本，相关日志为 `/tmp/project-course-27-experience-red-{preference,task,report}.txt`，对应green日志保留。新reader/Source组件接口不存在时的初始失败日志也保留；第一次会话执行因新工作树缺generated/zod-source失败，用prepare:runtime补齐后才实际验证，未将环境失败算作产品回归。

Store测试用受控Storage/Web Locks外部适配记录键名与事务；真实执行用executeSandbox。没有浏览器，不宣称原生Web Locks/刷新持久化/UI点击或最终累计核心已经实测。最终route、实际最终reference和新获准预览由父接入验证。没有创建测试服务，没有修改票或地图。
