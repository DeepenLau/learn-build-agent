# 11 验证记录

2026-10-22。基于 10 的 `ccd96a4` 开始；已合入源码边界修复 `6e320ad` 与教学澄清 `9bf50d3`。没有读取真实凭据或调用付费模型。

## 交付与行为

五节课按正常工程连续路径推进：

| 课时 | 起点 → 参考 | 本次可观察变化 |
| --- | --- | --- |
| decide-agent-step | sales-feedback + decision 文件 → agent-decision-v1 | 工具优先于过程文字，直答进入校验，空响应和同批 ID 冲突失败 |
| complete-tool-batch | agent-decision-v1 → agent-batch-v1 | 同轮全部调用与全部同标识回执；保留完整模型项 |
| bounded-agent-loop | agent-batch + agent/limits 文件 → agent-loop-v1 | 多批次继续，模型/工具尝试/步骤在派发前计数 |
| keep-partial-facts | agent-loop-v1 → agent-partial-v1 | failRegion 绑定查询地区，失败不抹掉其它事实 |
| loop-budget-challenge | 故意多发一次的起点 → agent-partial-v1 | 修正 >= 边界，核对停止、超时及无晚到终答 |

公共入口仍是 `run(input, adapters)`；`runAgent(input, adapters, instructions)` 返回现有 `answer/facts/errors`，查询、描述、事实 schema、流式 helper 沿用 10。所有新核心源码可编辑并原样导出。`seen` 只属于当前运行：同批重复 ID 或跨批复用当前历史中的 ID，在派发前拒绝；新运行可使用同样 ID。

模拟器按问题范围、完整原调用与实际反馈判断待查范围，支持同批、倒序和分批，不按模型请求序号消费固定响应。永不终答是明确的故障场景；重复操作的 ID 后缀来自已有调用历史，不决定下一条业务答案。工具事实来自实际回执，没有读取课程记录生成另一份答案。

## 红绿回归与静态检查

测试先观察单调用限制、第二批再次请求工具、第五次工具执行、步骤不足、跨批重复 ID、未实现模拟场景与检查控制器忽略工具结果停止等失败，再实现对应行为。最终公共执行检查覆盖：

- 两个地区分别 7100/9300 分，完整 reasoning/message/function_call 反馈与每次 operationId/callId 配对。
- 不同顺序和批次取得同一事实；华南读取失败时华东仍为 7100 分。
- 首轮直答一次模型请求且无工具；空白/非文本不能完成；本次历史 ID 冲突不执行第二批。
- 模型第 4 次、工具第 5 次派发被拒绝；步骤只够模型加一工具时保留第一份事实。
- 主动停止、超时无最终回答或晚到事件；捕获宿主硬限额仍为 limited，新运行正常。
- 统一检查接受反向执行同批工具，拒绝虚构终答，并将计划内停止与取消整批检查区分。
- 从个人上一版工程逐步补缺文件和接线，保留自定义提示词、输入守卫、求和写法与 contracts；不切换 11 的整份参考替代普通路径。

`pnpm test` **275/275**，退出 0；`pnpm lint`、`pnpm build` 各退出 0。真实工程字符串另做语义审计：21 课、42 个起点/参考变体、27 份唯一源码版本，**0 错误**，包括已锁定的 Zod v3 声明和负向控制。日志见 `11-tests.txt`、`11-lint.txt`、`11-build.txt`、`11-type-audit.txt`、`11-types.json`。

## 实际个人工程浏览器路径

Chrome 独立验收标签，1440×960，应用 `127.0.0.1:4119`。Ego 原共享空间 27 已消失且空间列表为空，子代理 IAB 也不可用；未重建或清除这些状态。改用 CUA Chrome 的真实 locator、原生 click/keyboard/paste，evaluate 只读 DOM；没有修改隐藏应用状态或直接调用 Monaco 模型 API。

1. 在 10 的 feedback-sales-facts 页先保留原起点并选择该课参考，建立上一版基准。通过编辑器加入“保留我的简短语气”、`personal_input_guard` 和等价 for 求和。单地区运行完成，180000 分来自 s5/s6。
2. 进入 decide-agent-step，点击补入文件，编辑自己的 main；“介绍当前能力”只请求一次模型，facts/errors 为空。
3. 进入 complete-tool-batch，只改自己的入口反馈部分，双地区运行返回华东 180000/s5,s6 与华南 120000/s7,s8。
4. 进入 bounded-agent-loop，补 agent/limits 后接自己的入口，原输入守卫保留。分批场景实际 3 次模型请求、2 次工具执行，事实相同。
5. 进入 keep-partial-facts，只扩自己的 query-sales 故障字段，在原 sales-data 中加入 failRegion:华南。实际华东成功、华南 data_unavailable；本人的修改工程 **22/22** 检查通过（修订 11）。移除故障标记后是修订 12。
6. 进入挑战课，当前个人工程 **24/24** 检查通过，包括计划内停止和超时；随后正常运行完成。截图 `11-personal.png` 同屏显示原个人守卫、通过结果与下载完成提示。
7. 点击“下载当前工程”。Chrome 下载事件捕获 API 超时，但页面显示已导出且无控制台错误；实际下载目录出现本次 tar。读取归档核对 **15 个工程文件与预期个人续写源码逐字一致，差异为 0**，guard/prompt 均保留。归档 SHA256：`b00820f68baa3c8e8bfaaaab83c06846a79a2b509de7b95650a38fb7e7a57173`。

Chrome 最后挑战页的 selectOption 没有生效，没有通过 evaluate 改值绕过。父代理在独立 IAB 补做参考工程的手动停止/超时：终答首片段延迟 6s，总预算 5s，超时 limited 并保留华东 180000/s5,s6；再次运行在实时 `.project-tool-results` 出现后停止，stopped 保留同事实，等待超过 7s 后输出逐字不变且无 `.project-answer`。这是父参考路径，不是个人工程步骤；见 `11-stop-timeout-ui.json`、`11-stopped.png`、`11-timeout.png`。

父 IAB 另完成挑战课桌面 1440×960 和手机 390×844 的实际截图。桌面参考双区域来源正确；手机无横向溢出，运行/检查禁用、只读提示和示例结果已核对。截图首屏主要为导读，不泛称整页视觉验收，见 `11-desktop.png`、`11-mobile.png`。

## 独立工程

`pnpm accept:loop` 和 `tsx scripts/accept-project-loop.ts /tmp/project-course-11-browser.tar` 均退出 0，分别覆盖直接打包的个人工程及上述浏览器实际下载包：

- 干净目录安装、实际服务/子进程启动；网页核心和本地结果逐字段一致。
- 正常、倒序、分批及每种路径的地区故障都正确；完整、空响应、ID 冲突、请求/工具/步骤上限分别验证。
- 已收到工具结果后调用停止，NDJSON 无终态后事件；`pgrep -P` 确认执行子进程已退出。超时保留一份成功事实，无终答。
- 修改包内 limits 源码得到 step_limit；恢复后修改实际导入的数据模块，结果变为 87654 分。停止/超时后均能重跑。

实际进程日志见 `11-export.txt`、`11-browser-export.txt`。模型为明确的请求式模拟，销售计算确由当前源码执行；未验证真实模型推理质量或外部供应商。

最终已关闭本次 Chrome 标签、恢复视口，并停止 4119 服务；未关闭父浏览器或其它用户标签。
