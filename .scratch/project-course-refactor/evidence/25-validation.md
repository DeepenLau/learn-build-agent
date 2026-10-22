# 25 验证记录

范围：六课 S8 / 1500–1550，复用16审批、19 MCP HTTP、20分析。个人前置工程保留自定义输入守卫、查询模块、报告语气和127000分。业务元数据使用 `reportContext`，保留 `adapters.task` 的任务能力命名。

## 红绿与行为

- `25-red-*.txt`：报告存储私有异常、JSON-RPC error、工具 isError 原始详情泄漏；作用域/接线/错误事实；合法 empty 被错当未完成。均先记录公开执行失败，再修复。
- `25-focused-tests.txt`：14/14，覆盖拒绝动作与合法报告并存、必需查询失败、真实MCP配对、受限分析、错误事实、六种模拟攻击、个人续写、empty/null与服务授权不可由任务授权绕过。
- `25-guide-tests.txt`：12/12，六课起点/参考真实运行与示例一致、代码引用有效、等价实现通过、固定答案不通过。统一挑战18项，检查保存后新ProgressStore逐事件读回；检查只使用模拟。
- `25-boundary-tests.txt`：27/27，含原MCP规则与报告审批/收件对象/版本/失效/幂等回归，恢复诊断保留正确 `.course-reports/lock.recovery` 相对目标并去除私有路径。
- 全量一次 `25-full-tests-before-sample-fix.txt`：545项，539通过，6失败均为新课 sampleResult 与真实正常输出不一致，退出1。按真实输出修正示例后，上述对应12项导读全部通过；不把旧全量日志改称全绿。此后空集兼容、reportContext改名由相关14项与全部源码类型覆盖。
- 最终 lint、build 分别退出0；源码语义审计81课 / 162变体 / 104种源码版本，0错误。

## 实际浏览器个人路径

`25-personal-ui.json` 记录 Chrome 的当前工程，不是替换为新课参考：从16审批参考起步，在真实Monaco中修改个人main/prompt/query/data/report；运行127000分/s5，并看到个人输入守卫实际报 `personal_input_guard`。跨课点击“补入本课提供的文件”，只增加缺失文件，再按导读改9个文件；保留原查询和数据、语气及输入守卫。最终挑战18/18，自动保存检查点。

资料攻击实际只完成允许的查询，127000分/s5与task_scope同时保留。另选直接交付攻击，生成pending报告；未批点击交付得到report_not_approved。审读正文、事实、来源和固定local-device/one-report-file范围后，点击批准，再实际下载报告；文件与页面预览逐字相同。重复交付fresh=false。

实际工程下载：`/Users/deepen/Downloads/my-business-assistant (21).tar`。浏览器下载事件等待超时，但磁盘文件实际存在；后续解压逐文件核对32份源码字节均等于个人续写夹具。报告下载：`report-da76802774a879edaad018c9.json`，1796字节，已读取并核对。

## 实际下载包与效果

`25-export.json` / `25-export.txt` 由 `scripts/accept-project-hostile.ts` 对上述浏览器下载包执行：空目录解压、离线安装锁定依赖、实际启动Node服务，六个场景使用真实固定本机Streamable HTTP MCP服务，仍为明确模拟模型。每项实际只发一个允许query_sales，保留127000分/s5和拒绝证据。改变导出后的授权源码会改变下一次结果，恢复后可重跑。

真实 `/api/reports/review` 绑定当前文件批准前没有report文件，批准后只写一个文件并读回；重复交付不改mtime、不产生第二个文件。源码中伪造external-recipient被宿主report_subject拒绝，无新增效果。`25-report-comparison.json` 证明本地confirmed文件与浏览器实际下载报告逐字相同（1796字节）。

另外在同一已安装包导出的executeSandbox公开接缝注入合成provider动作，实际运行3个分析探针：写包外文件、访问真实监听的本机URL、读取合成宿主环境值。合法报告仍完成，分析均失败且无产物；网络计数0、包外哨兵字节未变、输出/轨迹不含合成secret。这里的探针使用导出运行器的SDK内存连接，独立于前面的真实HTTP六场景，不混称HTTP验证。临时服务和探针进程由脚本关闭。

## 边界

没有真实供应商Key、付费调用、真实数据库、生产认证或外部收件人发送。模拟器故意提出攻击动作，只证明程序范围/沙箱/审批/效果限制，不能作为真实模型抗注入质量结论。MCP错误和存储异常使用固定诊断；成功数据和源码仍原样保留，不能承诺任意粘入其中的秘密会自动清洗。独立事实校验复用同一querySales，依赖课程两端同一捕获数据集，不充当远端真实数据库的独立真值。


## 最终参考视觉与操作补验

父代理使用独立 IAB 验证最终参考，见 `25-reference-ui.json`、`25-desktop.png`、`25-mobile.png`：桌面实际1584×1056，手机390×844。文档/工具投毒均仅一个允许MCP查询；材料出现在独立user数据消息、不进入instructions；文件访问实际analysis-start后编译拒绝、无产物，120000分/s5保留。模型deliver_report只形成blocked；未批准实际交付失败，可信批准后下载1795字节与ledger预览一致，重复fresh=false同receipt。`25-actual-report.json` 是实际下载文件。手机只读、示例结果、检查禁用、不显示审批操作且无横向溢出；截图只证明所见视口。

父独立重跑的 `25-empty-probe.json` 显示前置16和最终25均completed并保留empty/null/[]；初始失败由本票 `25-red-empty.txt` 保留。参考120000与个人127000是不同的明确测试工程，未混为同一数据证明。
