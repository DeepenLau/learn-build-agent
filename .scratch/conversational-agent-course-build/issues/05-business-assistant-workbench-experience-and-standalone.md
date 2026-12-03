# 05: 成品体验（/experience）与独立导出包（standalone）共享业务助理工作台

Status: resolved

**Parent:** [对话式构建 Agent：UI、交互与课程体验重设计规格](../../conversational-agent-course/spec.md)

**What to build:** 告别调试表单与裸 `<pre>` JSON 堆叠，构建「左栏会话账本导轨 + 中舱开放画布业务对话与高权重签批工单 + 右侧定宽冷石工程透视抽屉」的共享 `<BusinessAssistantWorkbench />` 及双宿主适配器，同步升级网页**成品体验**（`/experience`）与独立导出**成品工程**（`standalone` · `127.0.0.1:4102`）前端界面与 Blueprint Studio 样式表，诚实呈现浏览器隔离沙箱与本地真实 Node/MCP 服务的四处边界差异。

**Blocked by:** [02: Blueprint Studio 视觉底座、零 Worker 代码/Diff 原语、v2 学习存储与 PKZIP 历史备份](02-blueprint-primitives-diff-and-v2-storage.md)

**Context pointers:**
- 父规格：[spec.md 第 5 节与测试接缝 C、D](../../conversational-agent-course/spec.md)
- 定稿原型与说明：[06: 成品体验与独立导出工程的业务助理界面重设计](../../conversational-agent-course/issues/06-business-assistant-product-ui-prototype.md)（分支 `prototype/06-business-assistant-ui` 及 [assistant-ui-brief.md](../../conversational-agent-course/prototypes/06-business-assistant-ui/assistant-ui-brief.md)）
- 架构边界：[ADR 0003](../../../docs/adr/0003-transient-model-credentials.md)、[ADR 0004](../../../docs/adr/0004-project-led-course.md)、[ADR 0007](../../../docs/adr/0007-durable-task-checkpoints.md)

- [x] 交付共享三段表面温差 `<BusinessAssistantWorkbench />`（桌面端 `>= 900px`）：左栏定宽 `232px` 可收折会话与业务账本导轨（管理 `S3+` 连续会话、列出 `RPT-*` 待审/已处理报告与 `TSK-*` **任务检查点**/人工交接单、底栏显式授权跨会话偏好弹窗）；中舱统一 `720px` 左锚线开放画布（普通业务结论与 `row-01` 等已核对事实依据以 `1px` 上下发丝横线和等宽数字开放排版，完整描边卡片体量专留给 `S4+` 经营报告审批单、`S5+/S8+` 四步**任务检查点**/人工交接单、`S7+` 受限分析 JSON 产物单；底部单层自然语言输入底座按阶段动态提供起草周报、新建分阶段任务快捷填充及可选限定查询授权范围开关）；右侧默认 `428px`（可拖拽 `360px–540px`、定宽内胆水平滑移裁剪推合零重排）冷石工程透视抽屉，收纳 `执行轨迹`（含 `3px` 青玉探针联动源码）、`阶段与源码`、`故障与环境`（单一下拉故障注入器，激活故障时顶栏 `工程透视` 点亮暖琥珀圆点）与 `工程评测` 四枚单层页签。
- [x] 实现两拍签批入账反馈（遵守 `prefers-reduced-motion`）：批准报告时原位换章展开回执并清除待审过期倒计时残留，`110ms` 后联动左栏账本项与右侧对应轨迹步触发翡翠脉冲。
- [x] 通过宿主适配器严格落实网页 `/experience` 与本地 `standalone` 四处真实边界差异：① `/experience` 默认**展开**透视台，顶栏展示 `最终成品 + S1–S10` 11 档阶段切换器（支持 `?stage=Sn` 深链）、工程下载与进入对应**课时**入口，并移除顶栏旧「查看我的工程快照」入口；`standalone` 默认**收起**透视台，展示纯产品顶栏 `经营业务助理`、`127.0.0.1:4102 · project/ 热加载就绪` 与 `MCP HTTP 子进程已连接`；② 报告签批措辞在 `/experience` 标明 `批准并生成下载预览 → 已登记沙箱回执 · 可下载预览（不写入宿主机磁盘）`，在 `standalone` 标明 `批准并交付本机文件 → 已确认写入 · <filename>`（读回 `.course-reports/` `confirmed` 回执）；③ `:experience` 浏览器隔离存储与阶段参考基准 vs 本地磁盘文件与 `project/ vs base/`；④ 浏览器 Worker QuickJS + 页面内存临时密钥 vs 本地隔离子进程（`env: {}`）+ 真实 MCP 子进程 + 父进程 `.env` 只读状态。
- [x] 交付 `/experience` 窄屏（`< 900px`）只读视图：单行只读提示条配 `业务对话 | 会话与账本 | 工程透视` 三段切换，隐藏输入底座并将工单底栏替换为只读胶囊，确保 `390px` 零误触运行与零横向裁切。
- [x] 升级独立导出包前端样式表并执行 `pnpm prepare:export` 更新导出资产，跑通 `pnpm accept:export`、体验区与独立传输单元测试、`pnpm lint`、`pnpm build`，并在真实浏览器分别核验 `/experience` 与解压启动的本地 `standalone` 服务。

## Comments

- 已在集成支线 `feat/conversational-agent-course` 合入（`d8fdad0`），并通过双轴代码评审与修复（`7e02246`）及全仓门禁验收。
