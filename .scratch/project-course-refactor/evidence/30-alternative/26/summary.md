# 26 替代验收及旧评测重放修复

用户明确要求换一种方式验证。本次使用已经保存的实际浏览器评测JSON和下载包，不访问浏览器、不读取浏览器内部数据库、不重种原页面状态。

## 现已验证

- 原 `26-browser-personal.json` 与 `26-browser-replay.json` SHA-256均匹配已有 `26-browser-download-proof.json`。
- 实际下载 `my-business-assistant (23).tar` SHA-256为 `7e15ccdb25f24727c2ab028a7e7cfb5ef4d9449e77c4ed86ece5a6b6d68613ac`。包内25份当前源码与20份基准源码全部逐字匹配原个人评测快照，原失败/修复报告中的修复源码也与个人报告一致。见 `project-course-26-alternative-input-proof.json`。
- 当前最终执行器经修复后，重放原个人对照以及原失败/修复对照，均为5/6与6/6规则通过；任务成功单独均为4/6。原6个样本、12行分母、完整plan及planDigest保留。
- 原源码摘要保持：基准 `8beb65a98a124b656f295da03bb4b1b67fadf13943ef1d3fbbf4142a06ad95a5`，实际失败 `c2f1a35d0e4807b64d02227077e25e66ba577b0cd8db2b12bdc50354edcabf53`，修复 `d85022087fbedaa190ad2ee43de2b979e235153888641a8aad75fed18b4d06c6`。
- 原planDigest保持 `4956ab24d75e63677f782ddd680ec0edc7a88aa4751fcc5f11f58d4328c0263b`。原历史JSON没有id，正式 `readEvaluationReport` 按既有规则只生成存储id；保存后的全部字段在新进程逐字段一致。
- 通过正式 `EvaluationHistory` 和独立临时文件适配，3个Node进程PID47777→48424→48746依次真实退出：保存、重新读取和重放、再读取。跨进程存储字节SHA相等，原两份报告与新两份结果及取消报告共5份完整读回。
- 执行中真实AbortSignal取消后12行均保留：1取消、11跳过、0通过；未把取消结果移出分母。第三个新进程又从该取消记录重放完整计划，恢复5/6与6/6，源码与计划摘要继续一致。

关键结果：`/tmp/project-course-26-alternative-final-result.json`。完整报告、存储及各阶段摘要均在同前缀。

## 发现与修复

初次纯 `runProjectEvaluation({frozenPlan})` 没有原输入证据，无法知道旧入口约定，得到2/6与2/6。随后**正式永久回归测试直接调用 `replayProjectEvaluation` 对原失败记录**，修前同样失败，证实不是仅将脚本切换API便能恢复。

根因：当前执行器把所有preview样本统一传为 `{action:'preview-report',question}`，而原实际快照的preview步骤使用字符串问题。旧源码把对象分派到审批命令，立即拒绝不认识的action。

最小修复只影响有保存记录的重放：`createEvaluationReplay`从所选原候选的实际preview步骤提取文本样本ID，并核对原问题、样本类型及授权条件。重放通道只传至多6个白名单样本ID，不传任意动作或输入。普通评测继续使用命令式预览。新报告持久化有效输入契约，正式History读取时校验；取消后尚未运行的样本因此仍保留原输入形式。已记录契约必须与实际步骤一致；无元数据且缺实际预览输入的旧记录明确拒绝，不静默猜测。原plan、规则源码、业务源码及摘要均不改；不按版本字符串、文件名猜协议，不执行探测或副作用重试。

同一上下文接入网页评测和独立包HTTP。修复提交：`725ca03`（工作树 `project-course-30-legacy-replay`）；取消再重放修复`143612b`，最终测试提交`eb96e0d26079dccc6b054aba6bc0fefcdc23e2c2`；最终工作树干净。

## 验证入口与范围

- 永久修前红：`/tmp/project-course-26-alternative-replay-red.txt`。
- 永久同测试修后绿：`/tmp/project-course-26-alternative-replay-green.txt`。
- 第一轮旧/新累计评测及7课guide等专项：`/tmp/project-course-26-alternative-regression.txt`，44/44，exit0。此轮在取消再重放修复之前。
- 审查发现取消再重放边界，公开测试修前3/6+3/6，修后5/6+6/6；完整22项评测/存储/新测试通过，见 `project-course-26-alternative-cancel-replay-red.txt`、`project-course-26-alternative-cancel-replay-green.txt`。
- 最终实际导出包HTTP客户端→服务端的旧快照重放、取消、JSON读回、再重放及非法白名单拒绝专项通过，见 `project-course-26-alternative-http-final.txt`。自建server真实退出。
- 最终lint：`/tmp/project-course-26-alternative-lint-final.txt`，exit0。
- 最终生产build：`/tmp/project-course-26-alternative-build-final.txt`，exit0；diff检查通过。
- 临时3进程执行：`COURSE_ROOT=<修复工作树绝对路径> COURSE_EVIDENCE_PREFIX=<全新/tmp前缀> node /tmp/project-course-26-alternative-run.mjs`。工作脚本为 `/tmp/project-course-26-alternative-worker.ts`。默认严格断言5/6与6/6；不要用旧前缀覆盖已有存储。

## 边界

这是用户认可的替代验证依据，不是找回原Chrome配置。未验证原4126 IndexedDB仍然存在或原页面最终截图；文件适配证明正式History保存和跨进程读回，不等同浏览器IndexedDB重启。原下载包仅在本轮核对源码/哈希；其旧服务器本轮未再次启动。新的实际HTTP透传测试使用本轮最终导出器生成的独立包，必须与原下载包区别记录。

执行采用课程模拟模型。没有真实模型账户、外部收件人或业务服务写入；报告效果在评测隔离夹具中。无产品代码以外新依赖、没有完整817项重跑。测试自建服务均在finally停止，原4100预览不由本代理操作。

## 最终交付

分支 `codex/project-course-30-legacy-replay`；合入目标SHA `eb96e0d26079dccc6b054aba6bc0fefcdc23e2c2`。所有临时验收进程已经退出，未启动固定端口服务，也未操作原4100预览。增量两轴审查由根代理完成。

精简可复制目录：`/tmp/project-course-26-alternative-delivery/`。目录中的 `manifest.json` 记录原始/压缩字节数和SHA-256；两份大文件无损gzip保留：正式History含原两份报告、新个人重放、新失败重放与取消报告，另存取消后新进程再次重放报告。原始输入JSON继续引用仓库已有证据，不重复复制。
