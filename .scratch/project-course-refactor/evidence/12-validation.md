# 12：筛选、汇总与两月比较

实现提交 `6c30abc`，分支 `codex/project-course-12`，工作树 `project-course-12/learn-build-agent`；基于并包含集成 `d0d165a`。最后只补了模拟计划的两处局部类型注解。10/11 已发布的工程常量未改。

## 同源核心与课程

五课为 filter-sales-channel、aggregate-sales-regions、compare-sales-months、sales-region-tool-challenge、debug-sales-query，顺序 300–340。每课有可运行起点/参考、实际代码引用、差异与公开检查。按 humanizer 通读全部文案，明确已有文件迁移与本课修改范围。

- 新学习者模块 `src/sales-query.ts` 导出 querySales、salesByRegion、compareSales；`src/sales-query-contract.ts` 提供 Query/Fact/schema、描述、规范比较键。旧 tool-contract/query-sales 路径重导出，保留原导入入口。
- month/region/channel 按交集筛选，未填的可选条件不收窄；整数分金额、rowIds、filters、dataset 与 unit 来自同批数据。地区金额、记录条数与商品件数分别累计，排名及地区数随数据变化。
- 单查询 Fact 保持原外形，filters 新增可选 channel；地区事实标记 kind:regions，比较事实标记 kind:comparison。
- compare_sales 读取本次实际 query_sales 返回后经校验保存的事实 Map，按明确月份与完整范围找 before/after。程序计算 deltaCents 和增长比值 growthRate（0.2 = 20%）；模型不能传入金额。零基期、空期与读取失败分别保留 zero_base、empty_period、missing_fact，无法比较时不生成增幅。
- 三个工具均经过描述、运行时参数验证、注册、真实工具执行、原 call_id 反馈和终答事实核对。完整模型输出与流式接口、有限循环及平台限制保留。
- 模拟计划只在可信模拟适配器内解释限定问法，按最新 user 当前块与配对回执推进；正常、倒序、拆批接受同一目标。真实模式继续由模型选择工具，核心不正则解析问题。

普通延续路线写明：补入新文件后还需调整已有 tool-contract/query-sales 重导出、tools 的函数引用与注册、agent 的 salesTools、grounded-answer 的 factKey、prompt 的工具用途和 limits。主入口中的个人输入处理继续保留。聚合与比较函数在相应版本才加入，最后两个挑战明确标注漏注册、非法月份与 OR 筛选故障。

## 验证

| 命令/流程 | 实际结果 |
| --- | --- |
| `pnpm test` | exit 0，295/295，含旧版、S1、工具循环与新查询回归 |
| `tests/project-sales-query.test.ts` | 10/10；个人11工程补文件/逐处接线，旧数据守卫与输入/prompt定制保留；两处故障依次暴露，等价 for 循环筛选通过 |
| 新五课 `tests/project-guide.test.ts` | 10/10，起点/参考可运行、引用真实唯一、等价写法通过而固定答案失败 |
| 真实多文件 TypeScript 审计 | exit 0，26课/52份起点参考/33个工程版本，0诊断，含负对照 |
| `pnpm lint` | exit 0 |
| `pnpm build` | exit 0；首次构建发现模拟计划可选字段推断与 Record 类型不符，补局部注解后通过，未放宽类型检查 |
| 可选字段与比较批次的最终定向复验 | exit 0，2/2；类型注解修复不改运行逻辑，无需再扩大完整回归 |
| `pnpm accept:sales-query` | exit 0，实际安装导出包并运行11组 HTTP 案例，事实、完整模型请求与工具回执同共享执行器一致 |

TDD 初始红例分别证明旧版本缺渠道交集、地区工具与程序比较能力，日志已保留。上述 pnpm 命令均用 `pnpm_config_verify_deps_before_run=false`，逐项检查退出码。

公开检查使用独立预期夹具与可信 tool-call/tool-result 配对，覆盖所有可选条件、省略地区、线上线下干扰、新排名/地区数/来源、零值、空集、未知渠道拒绝、旧结论重查、正常/倒序/拆批比较、零基期、空基期、第二期失败和模型改写事实。读取失败与不匹配参数没有被转换为假零值。

导出验收逐字核对全部核心 TS 文件，11组包含渠道、排名、两期批次、零/空/失败、显式坏数据和模型篡改。另修改包内 sales-data.ts：新来源 local-changed 进入结果，差额随实际记录变成4500分，未使用网页的隐藏数据。

## 实际浏览器与个人下载

Chrome 独立任务标签，所有编辑均用真实文件选择控件、原生点击/全选/粘贴；evaluate 只读 DOM，没有调用 Monaco setter、修改隐藏应用状态或 localStorage。

1. 从11挑战起点修复计数边界，加入个人简短语气、trim/私密输入守卫和 dataset=denied 数据守卫，实际运行基线。
2. 正常进入渠道课，用“补入本课提供的文件”增加两个文件。逐文件修改既有引用与入口依赖；渠道查询得到120000分/s5。
3. 正常进入聚合课，加入地区函数、描述与注册，得到280000分、3条、28件及s5/s7/s9；再进入比较课补比较函数、当前运行事实 Map、工具与预算。
4. 同一工程的倒序和分批比较都得到 before=100000/s1、after=120000/s5、deltaCents=20000、growthRate=0.2。分批有4次实际模型请求。最终个人工程仍为基准 agent-loop-challenge-start-v1、修订21，当前课20/20检查通过，未切整份参考。
5. 私密输入在模型派发前失败。使用页面“下载当前工程”得到实际归档，本地安装运行后逐字核对17个 TS 文件；正常与分批比较同网页，个人输入守卫及数据守卫仍生效。见12-browser-export.json。

父代理另在 IAB 运行比较课参考版本，原 sales-regions-v1 草稿未被替换。CSS视口1440×960与390×844无横向溢出；手机显示只读源码和示例，运行/检查禁用。12-desktop.png、12-mobile.png只覆盖比较课所见位置；菜单较长留给既定目录整理，不泛称全部尺寸/整页视觉验收。12-personal-desktop.png记录Chrome的个人工程20/20与实际编辑状态。

没有真实供应商、真实数据库或MCP调用。自然语言表达仍需另评；此处证明的是程序事实、完整调用关系、真实UI延续和共享核心导出边界。
