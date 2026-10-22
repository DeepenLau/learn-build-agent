# 07 验证记录

2026-10-22。合入 09（集成 `b91d0a6`）后验证。所有模型请求使用已安装 OpenAI SDK 7.39.0，仅替换外部 HTTP transport；未读取真实凭据，未请求真实供应商，不据此声明账户权限、在线服务或模型质量已验证。

## 代码与运行链

网页 `/api/model` 和独立包父进程使用同一个 `models/gateway.ts` 与 `createModelHandler`。工程目标绑定服务端预算，禁止传入其他目标或自定义预算。旧 lessonId 入口保留。新增 SDK 普通/流式 usage、缺失用量、非法数值、OpenAI status/phase/refusal、DeepSeek 既有明文推理/phase 兼容回归均通过。

错误只带安全类别和有限等待信息；无 SDK 自动重试或真实到模拟回退。`model-failure-evidence` 的 10 条规则通过 09 的统一检查控制器运行，吞错返回成功不能通过。

## 实际浏览器

Ego taskSpace 27 / p13，生产应用 4117，测试专用 SDK transport 代理 4118，1440×960。

- 未配置模拟运行，外部请求计数 0；应用 OpenAI 合成配置后仍为 0。明确选择真实模式后发出 1 次流式请求，先观察到片段，再完成。
- 完成结果记录 `openai / fixture-model`，实际返回为 `amountCents:47001`，与输入 47000 不同；完整 usage 保留 input/output/total/cached/cache_write/reasoning。夹具跨两个分片回显的合成 Key 已脱敏，最终结果和轨迹无 Key。
- `fail-auth` 输入得到 authentication，定位 `src/model.ts:17:20`，模式仍为 real，无模拟成功。
- `hold` 输入先收到片段，再把下次模式改为 simulated。当前结果仍记 real/openai。点击停止后，上游 abort 计数从 0 到 1；保留片段，无完成事件。下一次模拟运行完成，外部请求计数保持 3。
- 刷新页面后配置清除，真实选项禁用。配置 DeepSeek 后显式运行，实际 SDK 夹具结果记录 `deepseek / fixture-deepseek`。
- 最终合并版本：界面保持真实模式，OpenAI 选修页的 14 项结构化规则检查全部通过；代理请求数检查前后均为 2。报告明确为模拟，不写真实验证结论。
- 修改当前 `src/prompt.ts`，加入“浏览器修改证据”，实际请求轨迹中出现该指令。点击下载取得 `my-business-assistant.tar`；归档中 prompt 原样保留，21 个条目均无配置 Key。
- 客户端导航到必修故障课，保留已编辑 prompt。等待 5000ms、余量 5000ms 场景失败并显示“本次运行结束”，1 次请求且可定位源码。可见报告 10/10 通过，外部请求仍为 2。Next 隐藏的上一页报告有 14 项，计数按可见报告区分。
- `agent-lab:project-draft:v1:business-assistant` 和 `agent-lab:project-progress:v1` 都没有配置 Key。

父代理使用独立 IAB 实际截图检查 configure-openai 的桌面 1280×720、手机 390×844：模式和模拟检查标识清楚，无横向溢出。截图为 `07-desktop.png`、`07-mobile.png`。仅此页视觉范围，不泛称全部课程视觉验收。

## 独立工程

`pnpm accept:models`：两家供应商分别创建干净目录、安装固定依赖、从只含合成凭据的 `.env` 启动实际独立服务，外部 transport 为夹具；各 13 次请求。配置 GET 与模拟运行 0 请求；父进程 SDK→IPC→实际 QuickJS 工程普通、流式、完整推理/函数回执链通过。认证、权限、余额、限流、超时、网络、格式、流中断八类错误无 Key、无重试、无回退。停止传播到上游，无晚到完成，再运行成功。子进程断言凭据环境为空；核心中的 process/fetch 为 undefined。

把浏览器实际下载的归档传给 `tsx scripts/accept-project-models.ts /tmp/project-course-07-browser.tar` 后，两家供应商再次各 13 次请求通过。由浏览器编辑的源码进入本地同一个运行器；环境配置只在父进程读取。

`pnpm accept:export`：最小、指令、流式三个干净工程继续通过安装/启动/编辑导入模块/停止再运行；未配置 GET 返回 false，显式 real 请求以 configuration 失败且零模型事件，不回退。流式四种结果为完成 4 片段、首片段前失败 0、中断 2、主动停止 1。

## 命令结果

- `pnpm test`：225/225，通过。
- `pnpm lint`：退出 0。
- `pnpm build`：退出 0。
- `pnpm accept:models`、浏览器归档验收、`pnpm accept:export`：分别退出 0。

所有 pnpm 命令使用 `pnpm_config_verify_deps_before_run=false`，防止 worktree 中的 pnpm 自动重装。检查退出码分别核对；早期 lint 的 fixture timer 声明和构建的 ReadableStream 类型问题已修复，没有将失败计为通过。

原始结果日志：[测试](07-tests.txt)、[lint](07-lint.txt)、[构建](07-build.txt)、[独立模型](07-standalone-models.txt)、[浏览器归档](07-browser-export.txt)、[默认导出回归](07-export-regression.txt)。
