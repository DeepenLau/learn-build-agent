# 19 验证范围

基线为18的94b4a86；实施分支合入13、16及14，最终包含集成05208bc。没有修改原始用户工作树。

## 已验证

- 全量 `pnpm test`：419/419，exit 0，410.6 秒。之后只增补测试：个人连续工程与HTTP/会话组合2/2、实际HTTP请求保护1/1。生产代码未再改变；最终lint、build分别exit 0。
- 51课、102个起点/参考变体、69个不同源码版本语义检查零诊断。公共课程测试逐一运行前后版本、核对样例、实际代码引用及定位失败回退；通过等价实现，拒绝固定回答。
- 五课统一规则分别8/9/12/21/21项；挑战缺少filters校验时失败。HTML UI不调用真实模型；合成文档和网页资料只进入发现的工具元数据，模拟模型故意尝试越权，程序分别拒绝。
- 官方SDK1.32.1实际HTTP子进程：初始化、发现、查询、关闭；两个客户端会话ID不同，DELETE A不影响B，SDK close B后其会话仍可POST，直到显式DELETE。五个并发初始化最多四个成功。DELETE405为mcp_termination，不算确认终止。
- 原生HTTP验证缺凭据401、未初始化400、未知会话404、Origin/Host403、未知路径404、PUT405、超过64KB请求413。参数dataset越权为JSON-RPC -32003；客户端重定向保护确认目标端点收到0请求。原生Host使用node:http发送，fetch会规范化Host，未把它当作成功伪造Host的证据。
- 同连接第五个并行查询在执行前拒绝；前四个实际运行中的隔离查询在结束时被清理。格式合法的2026-11为课程授权拒绝，2026-09/10是课程服务配置，不是MCP通用限制。
- tools/call前服务断开：stdio和HTTP立即mcp_connection，无需等待请求超时；协议error、工具isError、错误范围、错误dataset、坏正文和越权描述分别验证。合法空集及零金额仍通过原18检查。
- 实际HTTP查询源码进入无限循环后，记录query-entered，再停止或等待超时。服务/查询所有PID退出、端口不可连接、源码临时快照删除、没有最终回答，恢复源码后成功。合成OPENAI_API_KEY/MCP_TEST_SECRET没有进入服务/查询环境；macOS只追加__CF_USER_TEXT_ENCODING，证据不含私有授权值。
- 19个人Chrome页面从上一课参考建立自定义main输入守卫、prompt/query注释、my-mcp-sales数据125000及自定义服务描述。进入HTTP课只补传输文件/接线，再补分类和scope。24个导出源码字节与此增量fixture相同，原main/agent/prompt/query/data/service保留。页面21/21通过，刷新后仍显示21/21及修订13；没有用19整份参考替换个人工程。
- 实际点击下载得到 `my-business-assistant (13).tar`。`accept:mcp-http`可复现干净离线安装和启动；36组实际HTTP/stdio正常/倒序/分批与故障运行、两次未授权月份均通过。渠道125000/s5、排名及跨月比较与同核心内存执行相同。编辑包内同一sales-query函数后行为变化，恢复后事实一致。
- 下载包真实UI显示“实际 MCP Streamable HTTP 服务”和模拟模型模式；查询125000/s5/my-mcp-sales，断线mcp_connection；停止后再次读取页面逐字不变且无最终回答，恢复正常场景成功。实际查询开始后的停止证明来自上面的进程测试，界面即时停止不冒充已经进入查询。

## 复现命令

均从本分支工作树，使用 `pnpm_config_verify_deps_before_run=false` 防止共享环境的非TTY重装：

- `pnpm test`
- `pnpm lint`
- `pnpm build`
- `pnpm exec tsx --test tests/project-mcp-http.test.ts tests/project-mcp-policy.test.ts tests/project-mcp-http-lifecycle.test.ts tests/project-mcp-http-course.test.ts`
- `pnpm accept:mcp-http`；可在tsx脚本后传实际下载tar及报告路径，核对源码字节后运行。
- `pnpm exec tsx /tmp/project-course-type-audit.mjs "$PWD" /tmp/project-course-19-types.json`（最终统一源审计脚本由30入库）。

## 边界

真实证据是本机SDK、HTTP/stdio和隔离进程；模型全部为明确模拟，没有付费供应商、真实数据库、任意远程服务或生产OAuth验证。服务只允许捕获数据的query_sales；数据授权固定在课程月份。文档/网页投毒是合成资料，证明程序约束，不证明真实模型抵抗任意注入。

截图19-personal为Chrome个人工程的21/21与当前结果可见区域；19-local为实际本地包正常查询可见区域。没有把DOM快照当作截图，未截图的区域不作视觉结论。

父代理另用IAB验证当前挑战参考：正常180000/s5,s6、错误范围invalid_result、11月mcp_permission、等待超时limited无终答；在已发出tools/call后停止，完整页面文本间隔7秒逐字相同，随后正常重跑。第一次较早停止仅未出现终答，全文比较有变化且未保留after全文，故不据此证明稳定，原始JSON保留该观察。桌面1440×960、手机390×844可见视口无横向溢出；手机只读、示例及检查禁用。19-desktop/mobile/stopped为父截图；这些证明网页内存协议模拟和界面，不代替真实HTTP进程证据。

专用Chrome标签、预览4139和本地包4140在提交前关闭，未操作集成4100。
