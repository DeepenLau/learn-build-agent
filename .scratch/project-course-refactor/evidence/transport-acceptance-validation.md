# 导出验收脚本适配当前流协议

基线 `d54af65`，独立分支 `codex/project-course-transport-acceptance`。仅修改两个验收脚本，没有修改产品、运行器或资源额度，也不新增票数。

## 实际红绿

- 原 `accept-project-models.ts` 在精简流末记录上读取 `outputText.length`，真实独立包抛 TypeError，见 [原失败](transport-acceptance-models-red.txt)。改为复用正式 `startStandaloneExecution`，测试仅将相对 fetch 映射到临时独立服务，finally 恢复全局 fetch。
- 原 `accept-project-export.ts` 错误要求纯本地计算的“真实模式”也必须配置模型，实际返回 completed，见 [配置前置失败](transport-acceptance-export-red.txt)。现由夹具明确声明是否需要模型：本地计算成功且无模型请求；需要模型时保留 configuration 失败、请求证据且无模型响应或最终成功。
- 修正该旧前置后，流式检查在同一 `outputText.length` 假设处实际失败，见 [流末失败](transport-acceptance-export-stream-red.txt)。导出脚本保留逐帧 runId、顺序和终态之后无事件的协议检查，从真实 text-delta 累计文本，不再读取已移除的重复字段。

## 验证

先运行 `pnpm prepare:export`，再分别执行 `pnpm exec tsx scripts/accept-project-models.ts` 与 `pnpm exec tsx scripts/accept-project-export.ts`；设置 `pnpm_config_verify_deps_before_run=false npm_config_offline=true`。临时包实际安装使用本机已有 pnpm 缓存，没有用 node_modules 链接代替安装。

- [两家 SDK 夹具](transport-acceptance-models-green.txt)：OpenAI、DeepSeek 均通过，每家13次 SDK transport 调用；八类安全错误、usage、密钥隔离、工具反馈、收到片段后停止、上游 abort、无迟到请求及正常重跑均保留。供应商响应来自测试夹具，没有 live provider 或付费调用。
- [三种独立工程](transport-acceptance-export-green.txt)：最小多文件、指令、流式恢复工程均在新目录实际解包、安装、启动，原始与修改后结果同源，运行快照改变，停止后可重跑，非同源请求拒绝。四个流场景的片段数依次为4/0/2/1，状态依次为 completed/failed/failed/stopped；逐帧身份与无晚到事件断言保留。
- [lint](transport-acceptance-lint.txt)、[build](transport-acceptance-build.txt) 各自 exit 0，git diff --check 通过。所有临时服务都在 finally 中停止并等待退出。

以上是实际包及后端、传输验证，没有进行浏览器访问，不替代票30的网页编辑、真实下载按钮、刷新与原存储现场验收。未验证空机器断网安装或全量课程回归。
