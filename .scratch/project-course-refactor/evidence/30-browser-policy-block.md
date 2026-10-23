# 最终浏览器阻塞复核

2026-10-23，用户已明确授权并表示把 `http://localhost:4100` 加入始终允许。最终验收阶段仍只使用原 in-app browser 和原标签，没有换浏览器、端口、代理或重种数据。

原编号 browser4/tab2 已不可用；工具库存显示同一 providerTabId `browser-use:c8c4c4a9-d060-4966-af18-31aa525ea408` 现为 browser6/tab1，URL仍为 `http://localhost:4100/project/describe-sales-tool`。重新绑定这个原标签被拒：

> Browser Use rejected this action due to browser security policy. Reason: A saved user permission setting blocks this action. Browser use could not acquire authority to observe page content. The origin approval gate did not grant access for http://localhost:4100. A saved permission or managed policy denies access.

工具同时禁止以间接执行、原始CDP、其它浏览器surface或其它方式绕过。未执行页面读取或交互，没有新的UI通过证据。库存另报Mac锁定，仅说明原生应用不可用；不把它冒认为浏览器拒绝的原因，也未尝试解锁。

既有4122、4124、4126及127.0.0.1:4100的欠验继续保留。CLI/公开运行/实际独立包验证的是其它已授权接口，不替代原现场和整条交互路径。无需用户再次口头授权；继续UI验收需要工具实际获得原站点访问权限。

## 2026-10-23 21:28（Asia/Shanghai）续办复核

用户要求继续。当前同一 IAB 的标签清单不再包含原4100标签，仅列出4105的无法访问页面；没有操作该其他来源。重新打开原地址 `http://localhost:4100/project/describe-sales-tool`，工具在网络访问前再次拒绝：

> Browser Use rejected this action due to browser security policy. Reason: A saved user permission setting blocks this action. Browser use could not acquire authority to trigger network egress. The origin approval gate did not grant access for http://localhost:4100. A saved permission or managed policy denies access.

未出现新授权流程，未读取页面或浏览器存储，未改动或重种现场。未换端口、浏览器或协议绕过。已向用户请求应用侧权限状态；本轮没有新增 UI 通过项。

## 始终允许并重启后仍拒绝：诊断结论

用户确认 `http://localhost:4100` 已设为始终允许，重启应用后仍被拒绝。这是用户提供的设置状态，未通过另一界面绕过浏览器门禁读取。已核查官方 Browser、Managed configuration 和 Troubleshooting 文档及工具内置诊断说明；本轮没有再次访问受阻来源。

- 当前应用：ChatGPT `26.1016.62342`，build `21477`，bundle ID `com.openai.codex`；macOS `27.0.1`，本地 Codex 任务。版本来自运行应用的 Info.plist。
- 最新官方浏览器操作仍在原 origin 的网络访问前返回保存权限或托管策略拒绝，没有新的授权提示。
- 文档说明组织策略可约束本地允许项，重叠规则采取较严格结果；但该说明不能证明本机实际存在组织拒绝。
- 只读核查未发现 `/etc/codex/requirements.toml` 与 `/Library/Managed Preferences/com.openai.codex.plist`。这不排除其他来源或云端有效策略。
- 仅在本次重启对应的应用日志中定向检索 `localhost:4100`、origin approval、saved permission、browser denied，没有匹配记录，不能进一步定位根因。未修改设置、清除数据、停用策略或切换浏览器。

### 可提交的反馈文字

> 本地网页验收被 Browser Use 权限门禁拦截。Settings → Browser → Agent permissions 中 `http://localhost:4100` 已设为始终允许，重启应用后仍返回 “A saved permission or managed policy denies access”，且不弹出新的授权请求。应用 26.1016.62342（21477），macOS 27.0.1。请核查该 origin 的有效权限来源以及界面设置与工具门禁是否一致。原页面数据需要保留，请勿以清除浏览器存储作为默认修复。

官方入口：在当前对话输入 `/` 并选择反馈，可选择附带当前会话。此文件仅准备反馈，未向外发送日志或创建公开问题。

依据：[Browser](https://learn.chatgpt.com/docs/browser)、[Managed configuration](https://learn.chatgpt.com/docs/enterprise/managed-configuration)、[Feedback and logs](https://learn.chatgpt.com/docs/reference/troubleshooting#feedback-and-logs)。

## 2026-10-24 已恢复访问

用户确认应用侧有修复或设置变化后，同一 localhost:4100 IAB 来源成功打开；原容量来源和4124也已补验。原22/26的可用Chrome配置只有较早草稿，原配置未定位，属于新的现场连续性缺口。最新范围以[续办验收](30-resumed-validation.md)为准，不再要求重复授予浏览器权限。
