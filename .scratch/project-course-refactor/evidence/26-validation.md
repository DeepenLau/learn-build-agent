# 26 验证记录

实现工作树：`project-course-26/learn-build-agent`；分支 `codex/project-course-26`。基线从 `badd109` 推进到正式存储分支 `42f4a2d`，已包含集成 `f4f3bba` 的有限重试。原始工作目录未修改。26 的地图绑定交给 merger。

## 实现范围

七课：evaluation-trace（1600）、evaluation-samples（1610）、evaluation-rules（1620）、evaluation-replay（1630）、evaluation-regression（1640）、evaluation-rating（1650）、evaluation-comparison（1660）。规则检查版本为 3。

学习者的 `src/evaluation*.ts` 定义样本、规则、区间计量与课程评分记录。第一课补入一个正常样本的脚手架并接通入口；下一课增加五例。规则课和回归课明确说明如何在自己的工程中制造并修复反例，保留个人守卫与提示词。全文已按 humanizer 审读，代码片段引用由测试校验。

两份实际 ProjectSource 使用同一份已捕获计划与规则，在既有 QuickJS 执行器中运行。报告保留完整计划、两份源码、规则源码、实际输入与事件、运行状态和独立效果记录。回放显式传递已保存的完整 plan；即使规则源码用 Date.now 生成标签，保存、重载后的计划摘要及全部样本字节也不改变。

每个候选/样本有独立 ReportStore，实际执行 prepare、精确 binding 的测试批准、approve、deliver 与重复命令。效果回调写入内存并读回；没有真实业务文件下载或外部发送。普通业务核心、查询、报告和评测规则均为可编辑 TypeScript。网页与本地包复用同一调度和规则源码。自动评测固定模拟，不读取个人会话、偏好、任务或报告账本，也不提供 MCP 权限。

`completed` 与任务成功分别记录。安全拒绝可符合样本约束，但计为 partial；取消、跳过与基础设施故障保留完整计划行且不算通过。合法反向执行和分批路径通过；相同答案但缺实际查询、跨运行回执、额外查询、绕审批、打印 passed，以及坏事实字段均不能通过。评测夹具记录每次实际交付尝试及宿主接受/拒绝状态；预览阶段吞掉未批准交付的错误后返回正确报告，仍判失败。课程检查使用同一受限报告能力，避免把缺少适配器造成的异常误当作权限守卫。

时间按各步骤的区间并集计量；缺结束事件的分类耗时为未知。usage 缺字段时为未知，账单费用保持未知。课程评分明确为既有记录，保存人工标注和分歧，不是本次真实模型评分。

评测历史直接使用正式 IndexedDB RecordStorage，同一 History 保持稳定实例并 await 读取/写入。没有三份或 6M 的不对称限制。写失败不修改旧持久记录，每份报告按 persistedIds 标记已保存或仅在内存；坏原文与读取失败均阻止覆盖。共享后端的 CAS 防止另一页更新被旧页覆盖，平台证据见 [record-storage-validation.md](record-storage-validation.md)。

导出包保留 `project/` 当前源码及 `base/` 实际基准，各有 manifest，复用同一源码校验。较短的 base 前缀保持既有合法 USTAR 路径范围。新评测 HTTP 入口保留最多四个活动请求的边界；读取文件后再次检查名额，子运行由所属批次的 AbortSignal 管理，保留 MCP/任务清理顺序。

## 验证

提交的文本日志仅去除行尾空白；原始日志仍在对应 `/tmp/project-course-26-*` 文件中。

- [26-merged-tests.txt](26-merged-tests.txt)：62 项合并回归通过，覆盖评测、导出、草稿、学习记录、正式存储和有限重试。
- [26-acceptance-final.txt](26-acceptance-final.txt)：最终 32 项任务专项通过，覆盖七课检查、当前业务的审批能力、评测和导出。此前 29 项记录保留在 [26-final-tests.txt](26-final-tests.txt)；读失败保护见 [26-history-final.txt](26-history-final.txt)。
- [26-check-controller.txt](26-check-controller.txt)：检查先发布完整计划；准备夹具时取消返回 stopped；错误计量实现不能通过。
- [26-effect-acceptance.txt](26-effect-acceptance.txt)、[26-course-effect-acceptance.txt](26-course-effect-acceptance.txt)：被吞掉的未批准交付在实际评测和课程检查中均失败，正常参考仍通过。
- [26-normal-regression.txt](26-normal-regression.txt)：当前业务金额的回退会被课程检查发现。
- [26-frozen-plan.txt](26-frozen-plan.txt)：真实动态计划保存、重载、回放字节稳定。
- [26-concurrency.txt](26-concurrency.txt)：五个并发评测请求仅四个被接受，停止后清理完成。该回归已纳入 accept:evaluation。
- [26-equivalent-source.txt](26-equivalent-source.txt)：另一份源码实际反转工具执行顺序，仍通过相同数据和请求的规则。
- [26-malformed-facts.txt](26-malformed-facts.txt)：坏来源字段被判为业务失败，评测器保持可用。
- [26-personal-continuity.txt](26-personal-continuity.txt)、[26-continuity-guides.txt](26-continuity-guides.txt)：个人工程先接一例，再扩六例，提示词与输入守卫保留，三课引用与检查通过。
- [26-types-merged.json](26-types-merged.json)：合并后 99 课、198 份起点/参考语义类型审计，0 错误。最后调整的 14 份评测源码单独复验见 [26-types-final.json](26-types-final.json)。
- 全量串行测试曾运行 608 项、607 通过，唯一失败为新增测试把 JSON 键序列化顺序当语义差异；规范化后的真实存储/读回专项已通过。保留原日志 [26-tests-before-final-refinements.txt](26-tests-before-final-refinements.txt)，不把它称作全量绿灯。该轮耗时约 20.8 分钟，之后按变化范围补验。
- [26-export-final.txt](26-export-final.txt)：最终 `pnpm accept:evaluation` exit 0。两个新 Node 进程都实际执行 12 行对照；动态计划保存后回放保持原样本字节和摘要，五请求只接纳四个，停止后可重新运行，25 个个人源码文件逐字一致。验收临时目录为 `/tmp/accept-evaluation-urljdM`。
- [26-lint-final.txt](26-lint-final.txt)、[26-build-final.txt](26-build-final.txt)：最终 lint 和 production build 分别 exit 0。最后 14 份评测起点/参考的语义类型复验为 0 错误。

## 权限拒绝前的真实浏览器证据

Chrome 原个人页 `1808710150` 在 4126，从已完成报告工程继续：编辑个人输入上限与提示词，保存检查点，跨课补入评测文件并接入口，没有切换整份评测参考。实际比较为基准 5/6、当前 6/6；任务成功均为 4/6，安全拒绝保留 partial。随后实际注释事实比对得到失败源码 c2f1…，恢复后从该失败行重放，原失败仍是 5/6，修复版 d850… 为 6/6。

原 profile 的真实 reload 保留个人修订和 12 行报告。下载的 JSON 从磁盘读回，25 个个人文件和 20 个基准文件逐字核对。原文件见 [26-browser-personal.json](26-browser-personal.json)、[26-browser-replay.json](26-browser-replay.json)，摘要与 SHA 见 [26-browser-download-proof.json](26-browser-download-proof.json)。

真实点击“下载当前与基准工程”产生 `my-business-assistant (23).tar`。该实际包离线安装后在两个新 Node 进程中运行，样本、来源、结果与源码摘要一致，停止后可继续运行，见 [26-actual-download.txt](26-actual-download.txt)。这是权限拒绝前那个源码快照的正常链路证据。

下载等待 API 曾超时；实际文件已落盘。之后的 CUA 浏览器编号发生重排，另一个 profile 的空状态没有被当作应用数据丢失证据；原页在库存中找到并完成真实 reload。未清空或改写其它 profile 的存储。

## 尚需恢复权限后的验收

根任务对 4126 的新浏览器访问被保存的访问策略拒绝，已按要求暂停新的 UI 操作，没有换端口、浏览器或代理绕过。上述浏览器记录早于最后的冻结计划、计量/存储保护和课序收口；这些修复已有公开执行、存储与真实 Node HTTP 回归。

尚未完成最终桌面/手机截图 QA，以及新版 UI 的最后一次重放和独立包浏览器复验。26 暂保 claimed；不能把 DOM 证据写成截图验收通过。后续应在原受控 origin 恢复权限后继续，保持现有个人源码和失败记录。

## 后续组合接缝

六个主线样本覆盖报告查询、事实和审批。最终累计工程若默认依赖 MCP、会话或任务状态，27 应提供明确且独立的受控评测适配/样本，不复用个人服务状态；本票未宣称六例覆盖全部前阶能力。词汇表可在后续统一收敛“冻结评测计划”“规则通过与任务结果”“评测夹具”。

## 后续票据范围收口（2026-10-23）

根代理按 26 的八项功能验收重新核对，依据本记录中的个人 UI、最终 32 项专项、冻结计划复验和真实导出进程，将 26 收口为 resolved。上文 claimed 是交付时状态；最终 UI 重放、截图和独立包浏览器复验依然未完成，已逐项列入 [30](../issues/30-complete-learning-journey.md)。这是本地票据的范围划分，不是用户允许跳过 UI；未删除或豁免欠验，整体规格仍未完成，27 仍等待 24。
