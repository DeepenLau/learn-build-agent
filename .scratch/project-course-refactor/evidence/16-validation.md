# 16 验证记录

分支 `codex/project-course-16`，工作树 `/Users/deepen/.codex/worktrees/project-course-16/learn-build-agent`。已合入集成 `74429596db5a23ad2d6ded7db21d8e1fa3150aa7`，保留独立 session/report/MCP 边界及 MCP 异步清理。未改原始脏目录、未创建 PR。

文本日志只规范化行尾空白与终端回车；报告 JSON 与截图保持原字节。所有 pnpm 命令前使用 `pnpm_config_verify_deps_before_run=false`。Node v24.16.0，pnpm 11.7.0。

| 命令/范围 | 结果 | 证据 |
| --- | --- | --- |
| 首条 executeSandbox 报告生成用例 | 先 exit 1（旧核心没有 report），实现后 exit 0 | 16-red.txt / 16-green.txt |
| `pnpm test` | 367/367，exit 0 | 16-tests.txt |
| 最终报告 guide 与 core 定向检查 | 21/21，exit 0；在起点改成真实待写分支后运行 | 16-guide-tests.txt |
| 报告、会话、MCP stdio 实际导出进程 | 3/3，exit 0；并发交付、重启、过期、撤销、源码变化和磁盘读回 | 16-process-tests.txt |
| 模拟/real 分发两种路由的自定义模型正文 | 1/1，exit 0；受控适配器，不是线上模型质量证据 | 16-real-routing.txt |
| 英语/土耳其语新进程与实际导出 reports.mjs | 先 exit 1，再 exit 0；I.ts/i.ts 与文件插入顺序 | 16-identity-red.txt / 16-identity-green.txt |
| 多文件 TS 语义审计 | 80 variants / 52 versions / 0 diagnostics，exit 0 | 16-types.txt / 16-types.json |
| 真实个人编辑工程语义审计 | 0 diagnostics，exit 0 | 16-personal-types.json |
| `pnpm lint` | exit 0，无 warning | 16-lint.txt |
| `pnpm build` | exit 0 | 16-build.txt |

全量 367 项通过后，最终改动仅为审批起点的真实分支练习、个人续写夹具、standalone 哈希完成后的停止检查、locale 无关身份排序及文案同步；对应定向检查、类型审计与最后 lint/build 均已通过。未把这些定向检查冒充重新运行的全量 368 项。

## 浏览器和真实文件

Chrome 实际编辑：从 sales-comparison-v1 个人工程保留 main 输入守卫、个人 prompt 与查询逻辑，补 report.ts/report-contract.ts/report-approval.ts，明确修改旧 main/contracts，运行最终 17/17 检查并保存检查点。`16-personal-project.json` 是这次实际浏览器工程快照；它允许保留自己的等价实现，不是强行切换整份参考。最终合入会话后的浏览器检查见 `16-browser-check.txt`。

通过真实“下载当前工程”取得 `my-business-assistant (10).tar`，其中 20 份 TS 与当时工程逐字相同，并含合并后的 session/report/MCP 宿主。真实 Chrome 页和本地包 UI 均运行生成→未批拒绝→批准→交付，实际文件读回结果见 `16-browser-report.json` 与 `16-local-report.json`，两者 2335 UTF-8 字节相同。查询事实为 2026-09/2026-10 华东 online、100000/120000 分、差额 20000、增长比值 0.2、来源 s1/s5、数据集 course-sales-v1。

浏览器一次下载后重复点击、reload 再点击，匹配文件仍仅 1 份。独立包亦核对重复/reload 的原 receipt，并用真实并发 HTTP 与新进程测试证明同 key 不重写。宿主会先持久化意图；known-not-started 可重试，unknown 不自动重做。源码与导出 bundle 已修正 locale 无关排序；当前个人和参考工程的摘要都与上述实际文件保持相同，见 `16-identity-proof.json`。因此修正没有使现有文件读回证据失效。

父 IAB 的参考链路与实际报告见 `16-reference-ui.json`、`16-reference-report.json`。桌面 1440×960 与手机 CSS 390×845 仅验证该课可见区域，没有横向溢出；手机只读、示例结果，无审批按钮。`16-delivery-receipt.png` 显示真实审批控件与 requested 回执；`16-local.png` 显示最终独立包 confirmed 回执和源码身份。长目录布局留给 28，不宣称全课或全屏尺寸视觉验收。

修复过两处真实问题：个人入口将 unknown 重新赋值后失去收窄（改为 const question，语义 0）；独立 UI 把对象命令快照当作 React 子项（改为 JSON 序列化）。最初独立包 HTTP attachment 自动下载未在 Chrome 落盘，改为读取已确认文件后使用 Blob 下载，再实际读回。上述成功证据来自修复后的路径。

## 范围

独立包运行复用已安装的声明依赖（临时 node_modules 链接），本票未重新验证全新网络安装；本票没有新增第三方依赖。没有真实供应商模型调用、账户配置修改或外部收件人发送。程序核对 facts 字段，正文仍需人工审读。requested 仅说明浏览器收到下载请求；confirmed 仅说明本地服务写入并读回，浏览器文件另行验证。私有报告记录不随工程包导出；持久锁异常需人工核对，完整任务恢复不在 16 内。
