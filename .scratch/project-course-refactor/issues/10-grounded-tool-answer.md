# 10: 一次有来源的工具问答

Status: resolved

**Parent:** [新课程实施规格](../spec.md)

**What to build:** 学习者让模型请求销售查询，由自己的工具实际取数，再把结果交给模型回答并展示来源。

**Blocked by:** [09: 工程级行为验收与独立学习进度](09-project-checks-and-progress.md)

原草案编号：11。

- [x] 交付工具职责、JSON Schema、运行时校验、注册与一次调用反馈的小课及可运行版本。
- [x] 工具从课程记录计算整数分金额并附筛选条件、单位和来源，空集与失败分开。
- [x] 工具名与参数在分发前校验；未知/原型名称和越界参数不会执行。
- [x] 完整模型输出与工具结果按原调用标识回传，替换地区、记录与标识仍然正确；两端一致。

## Answer

已交付 S2 五节小课及对应可运行工程版本。工具校验、查询、原标识反馈与终答事实核对位于学习者的普通 TS 文件；同一工程导出后运行。查询结果包含整数分、范围、单位、数据集与实际记录 ID，区分零值、空集和失败。

实际从保留个人定制的 S1 工程补文件并逐课接线，浏览器反馈课 16/16 通过，下载后的个人工程与网页答案及守卫一致。全量 243 项通过，最后变更的工具测试 10 项及 S2 导读测试 10 项通过；32 份工程类型审计无诊断，lint/build 均 exit 0，导出包 9 组 HTTP 对照通过。

证据、首次失败与验证边界：[10-validation.md](../evidence/10-validation.md)。没有调用真实供应商或数据库；截图只覆盖反馈课所列两个视口。

文案澄清：校验与执行课明确 validateCall、registerSales、dispatch 已提供，本课在已有 main.ts 接入；S1→S2 预算明确 contextWindow=16384，maxOutputTokens 与 remainingOutputTokens 均为 2048。未改起点或业务逻辑。相关四课的 8 项既有导读/引用与行为检查、lint、build 均 exit 0，见[三处文案澄清验证](../evidence/content-clarity-validation.md)。
