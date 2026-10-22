# 13 验证记录

基线包含 12 查询/比较和 18 MCP；整合提交 b3a32ba。原始用户工作目录未修改。以下是本票行为与接口验证，不替代最终全工程两轴审查。

## 实现范围

四课为 context-lifecycle、context-output、context-pairing、context-followups。沿用普通 TypeScript runAgent 和 12 的查询/事实模块；第四参数接历史与完成回调，保存完整 output、调用、回执和终答。真实模式发送原问题和完整历史，问法解析只存在于明确标注范围的模拟器。

会话通过独立 ConversationSnapshot 和窄 adapters.session 传入，input 保持字符串，data 保持独立注入。成功返回才提交暂存状态；宿主对选中 id/revision 做并发校验。网页独立 store 与共享路由 provider、本地原子文件保存使用同一记录规则；损坏原文不覆盖，写入失败保留内存和备份。16,000 UTF-8 字节上限、8 个会话、保存最近 8 完整轮/发送最近 3 完整轮均有边界验证。参考运行使用独立临时会话并明确提示。

## 可重复检查

- pnpm test：345/345，通过，exit 0，13-tests-final.txt。含所有当前课程、运行器、真实 SDK stdio 和两端会话组合测试。
- pnpm lint、pnpm build：分别 exit 0，13-lint.txt / 13-build.txt。
- 项目源码语义类型审计：35 课、70 起点/参考、44 份不同源码，0 错误；实际 Zod v3 声明与虚拟相对导入，13-types.json。不是用宿主 build 代替源码字符串检查。
- OpenAI/DeepSeek 官方 SDK 入口：只替换外部传输，两轮真实模式请求保留受支持供应商项与配对，凭据不进入会话。13-models.txt。没有调用真实付费供应商，不能据此声称语言理解质量。
- 公共执行/检查测试覆盖完整 output、同轮唯一 call_id、跨轮同 id、无终答过程 message、孤立回执/未知版本/系统项拒绝、跨年/地区/渠道、当前新事实、无锚点澄清、当前问题只追加一次、失败与停止不提交、源码改名仍有会话适配。
- TDD 初始失败和针对父审读反例的失败日志以 13-red-* 保存；对应最终回归全部通过。

## 个人工程连续路径和两端

13-ui.json 记录实际 CUA UI 操作。个人工程从 12 的 sales-comparison-v1 继续：保留输入守卫和个人角色，修改 s2 为 51001，仅补缺少文件并编辑现有 contracts/agent/main 接线。版本名仍是 sales-comparison-v1、修订 9；渠道/比较/追问按实际来源完成，本课 12/12 检查通过，个人会话修订没有被检查夹具改变。新会话澄清，切回旧会话继续，刷新保留源码与历史。

实际浏览器下载 (6).tar 与公开备份的 19 个源文件逐字一致；包中无个人会话文件，哈希与路径见 13-final-download.json。新目录按包内依赖离线安装 exit 0 后，真实本地 UI 查询 10 月线下 60000/s6 → 上月个人数据 51001/s2；延迟终答场景先验证超时保留事实，再在工具结果可见后主动停止，修订仍为 2。停止旧服务、启动新 Node 进程，UI 恢复修订 2，换线上追问得 100000/s1、修订 3。展开可见历史确认只有 3 个完整轮，每轮用户问题各一次。

父 IAB 在独立浏览器上下文补充参考 UI：1440×960 显式切换完整参考 → 明确查询 → 上月 150000/s1,s2，刷新后修订 2 保留；390×844 无横向溢出、源码只读、示例边界清楚，检查/参考/新会话禁用。见 13-reference-ui.json、13-desktop.png、13-mobile.png。桌面控件高度的后续布局工作仍归 28/30，不把此处当全站视觉验收。

## MCP 整合回归

同一核心第四参数组合 tools/items/onTurn，通过真实 SDK 内存协议发现和调用当前工程查询，后续模型请求仍包含完整历史。独立包实际 stdio 两轮 → 新进程恢复 → tools/call 未完成时 Stop 不提交 → 继续追问成功，见 13-mcp-context.txt / 13-mcp-standalone.txt。保留 18 的异步连接与子进程清理。

另修复父复现的 18 学习记录缺陷：旧 reader 不接受 mcp-message/mcp-state，使实际 7/7 报告无法保存。TraceEvent 与 reader 现在共用 traceEventKinds；实际 MCP 检查报告保存后用新 Store 读回，全部协议 JSON 与原报告相同，阅读和参考使用不被补记。修前 13-mcp-progress-before.json / 13-red-mcp-progress.txt，修后 13-mcp-progress.txt。
