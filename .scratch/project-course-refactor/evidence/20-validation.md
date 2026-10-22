# 20 受限分析验收

- 集成边界：开发基于 05208bc，先合 19 的 eae1173，再合 15 的 0a8edbb；最终能力组合在 3850794 验证。原始目录未修改。
- 主线为 S7 六课（1000–1050）：bounded-analysis-contract、bounded-analysis-artifact、bounded-analysis-errors、bounded-analysis-resources、bounded-analysis-stop、bounded-analysis-challenge。第一课补两个新文件并明确 main/agent/prompt 三处接线；第二课实现独立事实核对。其它查询委托原 dispatch，复用销售 Fact/Zod/汇总函数。
- 真正的独立 QuickJS runtime 接收最多 4096 UTF-8 字节 TS 和 64 条/8000 UTF-8 字节冻结允许数据；无桥接适配器、Zod、文件、网络、process、require。父剩余时间/输出/堆额度约束分析，单次最多 1 秒、8 MiB且不超过父堆一半、最多 2 次/1 个并发。先预留父堆再创建子 runtime；finally 等待清理。CPU、微任务、内存、输出、文件 canary、网络计数器与合成环境凭据均有真实边界测试。
- 产物是实际执行返回的 JSON，哈希按文件 UTF-8 字节计算；学习者模块独立核对类型、金额、条数、件数、排序、过滤条件、单位和来源，错误产物保留供读取，不能回填成成功事实。编译/运行错误精确定位不可变 analysis.ts，父调用位置分别保留。
- 合 19 后完整测试 446/446，通过日志见 20-tests-before-preferences.txt。合 15 后 43/43 相关分析、偏好、MCP HTTP/会话和旧执行器接缝通过（20-integration-tests.txt），另有共享尝试额度 1/1。
- 一次并行运行与语义审计/真实HTTP子进程重叠时，资源测试的外层 wall-clock <1800ms 断言失败；失败完整保留在 20-integration-concurrent-failure.txt。原 300ms 运行额度和断言都未放宽：单独 1/1、串行共享接缝 43/43 随后通过。调度抖动是外层耗时证据边界，不宣称严格进程实时保证。
- 全部 63 课/126 个起点参考工程使用实际 Zod v3 声明完成语义检查，0 errors。lint 独立 exit0；build 见最终构建日志。
- pnpm accept:analysis 实际导出、离线安装新目录、启动独立 HTTP 服务；15 场景与网页同源执行结果一致，JSON 写磁盘读回/hash核对。观察停止时 worker PID，确认退出后没有迟到产物；正常重跑以及新服务进程均成功。最终结果见 20-export.txt。
- 个人浏览器路径：明确选12比较参考，然后实际编辑 input guard、个人 prompt 与销售数据；查询得到121234分/personal-s5。到20课只补两个新文件，手动改三个接点；先观察金额121235被类型检查误接纳，再补 factKey 后得到 analysis_validation。个人修订9通过19/19；刷新仍保留报告、代码和独立学习记录。
- 在实际UI打开 analysis.ts:2:18 的只读错误快照；切换下次场景不会改旧片段。等待分析中实际点击停止，无迟到产物，下一次运行完成。
- 浏览器下载个人包的19个TS文件与预期逐字一致，保留guard/prompt/数据；同一实际包安装后在4121界面运行下载JSON，两端文件字节相同，SHA-256 347098ad2ca1d3878aa7b70297fc2d81df800d7d5482953ad0ccffd88ad58f6a。旧比较差额21234，personal-block在模型派发前拒绝。20-personal-download.json/20-personal-guards.json列证据。
- Chrome下载等待API一次超时，但原点击已完成；通过实际磁盘文件确认内容，没有重放同一次下载。后续直接点击并核对落盘文件。应用刷新无错误；Chrome扩展自身的Tauri warning不计为应用错误。
- SDK真实模式传输夹具实际经过现有gateway，供应商工具代码实际执行、原call_id接回、不调用模拟fallback；无付费真实供应商或回答质量验证。
- 教学边界：QuickJS分配器额度不是浏览器/Node总RSS，不宣称操作系统容器或任意远程服务隔离已验证；没有新增分析文件仓库、任意路径或通用任务框架。Blob下载文件是分析返回产物，和报告交付目录独立。

- 父代理在合15后用IAB真实验证1440×960与390×844：完整参考120000分/1条/12件/s5，实际下载逐字同预览；错误定位analysis.ts:2:18而编辑文件仍main.ts；真实分析中停止后无下载/无终答，正常恢复；手机只读/示例、检查和参考运行禁用，无横向溢出。详见20-reference-ui.json及desktop/location/mobile截图。
- 最终 pnpm build、pnpm lint、语义类型审计分别exit0；浏览器专用页已关闭，4120/4121本票服务已停止。
