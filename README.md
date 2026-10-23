# Agent Lab

中文 Agent 工程课程：沿同一份 TypeScript 业务助理工程学习，目录从实际已发布课时生成。电脑端可编辑、运行和检查；手机提供阅读、只读源码和明确标注的示例结果。

`/experience` 体验同一最终参考工程，`/curriculum` 查看新版目录与选修状态，`/knowledge-map` 查找全部208个原知识点的新位置。`/archive` 及原 `/lessons/<id>` 保留旧课和旧稿的只读归档；旧完成标记不计入新版验收。

## 本地运行

使用 Node.js >= 22.13 和 pnpm 11.7.0（见 `package.json`）。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 http://localhost:4000 。默认模拟练习无需账号或 Key，TypeScript 在独立 Worker 中的 QuickJS 沙箱执行。`prepare:runtime` 自动生成本地 Monaco、语言服务与沙箱资源。

真实调用可在顶部模型配置中选 OpenAI 或 DeepSeek，填写自己的 API Key 和可用模型，再主动切换运行模式。配置应用不会发请求；Key 只保留在当前页面内存，刷新清除。后端仅临时转发到固定供应商地址。请勿把 Key 写入练习代码。真实请求会产生供应商费用，模拟验收不代表真实模型质量。

工程草稿、代码检查点和学习记录使用独立的新存储；业务会话、偏好和任务记录分别保存。重要源码可下载工程包，学习记录可另行备份。旧草稿保留原存储，不自动转成多文件工程；归档支持当前稿、历史稿及损坏记录的原文导出。

## 验证

```sh
pnpm test
pnpm accept:course
pnpm check:lessons
pnpm check:projects
pnpm lint
pnpm build
pnpm start
```

- 旧版兼容检查 `accept:course` 对照 `docs/course-outline.md` 检查目录、唯一标识、版本、内容与课时引用，并在真实隔离环境逐课执行 64 份参考实现和 64 份故障样例。默认写入 `.scratch/online-course/evidence/12-course-report.json`；也可传输出路径：`pnpm accept:course /tmp/course-report.json`。结构错误、异常执行或故障样例意外通过会以非零状态退出。
- 旧版兼容检查 `check:lessons` 检查全部 128 份起点与参考代码的 TypeScript 语义，使用与编辑器相同的课程类型声明。
- `check:projects` 检查所有已发布新版课时的多文件起点与参考工程。使用 strict、ES2022、运行时导入规则和实际 `zod/v3` 声明，不引入 DOM/Node 类型；源码语义错误或同一工程版本对应不同源码时返回非零。默认报告写入系统临时目录的 `project-course-type-audit.json`，也可指定 `pnpm check:projects /tmp/project-types.json`。相同完整源码只编译一次，报告仍保留每课两种版本及文件位置。控制组可用 `pnpm prepare:zod && pnpm exec tsx --test tests/project-type-audit.test.ts` 单独运行。该命令不执行学习者代码，不代替行为验收或浏览器编辑器检查。
- `tests/browser-*.mjs` 是浏览器流程检查模块，接收已有 Ego Page 和本地服务地址。使用共享任务空间串行执行；不要与其他浏览器操作并发。它们包括编辑、运行、验收、导航、资源失败、存储与模型传输替身验证。
- 新版验收记录在 `.scratch/project-course-refactor/evidence/`，旧版记录在 `.scratch/online-course/evidence/`。真实 OpenAI/DeepSeek 联网和真人 10 分钟试学单独记录，自动测试不会宣称这些已通过。

新版课程位于 `src/lib/project-course/`。新增或更新课时需同步正文、起点、参考实现、检查版本和目录注册；源码字符串还需通过 `check:projects`。旧内容位于 `src/lib/course/`，原第0～4章64份已发布内容和其余规划均作为归档保留。选修及后续独立课程的目标、前置和发布状态见 `/curriculum`，不以未实现入口抵扣主线。
