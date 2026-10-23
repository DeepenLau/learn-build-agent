# 新版工程语义检查命令

Status: 独立支撑切片完成，不认领或关闭30。

分支 `codex/project-course-validation`，指定工作树 `project-course-validation/learn-build-agent`，基线与最新集成为 `60b0d54`，实现提交 `2f76761`。本次仅增加检查脚本、package 命令、README 用法与小型控制组，未修改运行器、课程源码或额度，也未运行浏览器和完整 `pnpm test`。

## 用法与检查边界

`pnpm check:projects [报告路径]` 先从锁定的 `zod/v3` 生成类型声明，再调用 `scripts/check-project-types.ts`。缺省输出为系统临时目录的 `project-course-type-audit.json`；示例：`pnpm check:projects /tmp/project-types.json`。控制组单独运行：`pnpm prepare:zod && pnpm exec tsx --test tests/project-type-audit.test.ts`。

语义检查使用 TypeScript 完整 Program：strict、ES2022、ESNext、Bundler、noEmit，允许 .ts 扩展名，仅载入 ES2022 标准库与实际 console.log/error 声明，没有 DOM/Node 环境。裸 zod 由实际生成的 v3 ambient 声明解析，不落到宿主 v4 包。skipLibCheck 仅跳过第三方声明内部检查，不跳过使用者的 API 和跨文件类型错误，也不忽略旧单段包装器的诊断代码。

源格式及导入先经现有 compileProject 检查，类型解析直接复用其 resolve，包含 .ts、.js→.ts、无扩展名与目录 index.ts、父目录及越界/未开放依赖规则。compileProject 的转译不提供语义结论；真正的类型诊断来自随后 createProgram/getPreEmitDiagnostics。检查覆盖所有 files，包括未被入口导入的模块，不执行学习者代码。

去重键包含 entry 及按固定顺序排列的完整路径/源码，保留所有课时 starter/reference 行及源码摘要。projectId+version 另行核对：同一身份版本如果对应不同 entry/files，报告列出冲突并返回非零；不会仅按 version 跳过编译。诊断和冲突返回1，审计期间 Git HEAD 变化返回2。报告记录起止commit、TS版本、声明摘要和环境。

## 红绿与最终结果

- `project-types-red-types.log`：正式检查入口尚未存在时控制组失败；实现后 `green-types.log` 通过。
- `project-types-red-versions.log`：逐课报告/版本冲突入口未实现时失败；`green-versions.log` 最终 **2/2**，退出0。
- 正控制：真实 v3 `.number/.nonnegative/.parse` API，.js→.ts、显式.ts、父目录 index、合法相对路径规范化。
- 负控制：v4-only `z.iso` 得到TS2339；跨文件 string→number 得到TS2322并定位main第2行；缺失模块、非法/越界路径、node:fs与未开放zod/v3导入被拒绝；document/process/fetch无环境声明；未引用文件的错误仍被检查。同version不同源码保留四个课时变体行，错误与冲突均可见，插入顺序不同的相同文件不误报冲突。
- 全量仅运行一次 `pnpm check:projects /tmp/project-course-validation-types.json`：**104课、208起点/参考行、129唯一源码、137唯一工程版本，0诊断、0版本冲突**，退出0。编译器5.9.3；起止commit均为2f76761。`project-types-types.json` 保留逐课文件列表和结果，`types.log` 保留命令输出。
- `pnpm lint`、`pnpm build` 各自退出0（`project-types-lint.log`、`project-types-build.log`）；build包括runtime生成及宿主TypeScript检查。`git diff --check` 通过。Node24.16.0、pnpm11.7.0，依赖为工作树内私有克隆，没有修改共享依赖或锁文件。

这份结果覆盖当前已发布参考数据中的源码语义，不证明学习者个人草稿、运行行为、入口契约、隔离边界或Monaco交互已经通过。27/29增加或修改阶段源码后，应使用同一正式命令重新检查；本切片不代替30完整学习路径验收。

## 合入前元数据缓存补修

父通过公开 inspectProjectLessons 复现：starter 身份合法，reference 源码相同但 id 含空格，旧缓存仍返回 errors=0。`project-types-red-metadata.log` 保留此失败（期望1实际0）。现每个变体先调用共享 readProjectSource 校验，再允许使用按entry/files缓存的语义结果；身份错误不进入缓存，也不会污染后来合法的相同源码。

新增控制同时覆盖非法id和非法version，以及合法/非法变体的两种顺序；相同源码仍只语义检查一次。专项最终3/3、lint退出0（`project-types-green-metadata.log`、`project-types-lint-metadata.log`）。此修复未改变Program或模块解析配置；按根代理要求没有重复全量types/build，上述104课全量及构建结果仍明确对应2f76761。

## 集成复验（2026-10-23）

从 `60b0d54` 无冲突快进合入最终 `8a3576b`，地图记录后为 `8858a2a`。`pnpm prepare:zod`、三项正式控制组、`pnpm lint` 分别 exit 0；本次合并范围 diffcheck 通过。见 [3 项专项](project-types-merge-tests.log)、[lint](project-types-merge-lint.log)。此切片仅校验脚本与文档，未重跑全量源码审计、生产构建或运行器打包；原全量结果和构建提交边界仍按上文记录。没有改变任何任务状态或票数，未触碰原始工作区和进行中的 27 分支。
