# Agent Lab

中文 Agent 开发课程：每课一个最小可运行的 TypeScript 文件，先运行起点代码看问题，再照着灰色占位代码手写几行，提交后立刻得到行为检查结果和执行轨迹。

站点目前有两门课。《从零写一个 Agent》有第 0～8 章共 39 节必修课和 8 节互不依赖的选修课（E1～E8）。《从 0 写一个 coding agent》有第 0～7 章共 28 节必修课和 3 节选修课（E1～E3，讲怎么把 Agent 接到界面上），以开源的 pi 为参照，写出 read、write、edit、bash 四个工具、系统提示词、AGENTS.md、上下文压缩、安全钩子和 JSONL 会话；Agent 操作的是内存里的一个小项目，项目测试在沙箱里真的执行。两门课都使用接口形状与 OpenAI Responses API 一致的确定性模拟模型，不需要 API Key；通过第一门课的结业课 8.1 后，可下载包含 `mini-agent.ts`、`runtime.ts`、`checks.ts` 和 `README.md` 的压缩包，在本地用 Bun 或 Node 24 运行，并按包里 README 的说明切换为 OpenAI 或 DeepSeek 真实模型。在网页里也可以点顶栏的「真实模型」，保存服务地址、模型名和 Key 后，每一课的「运行」都会请求真实模型。

## 本地运行

需要 Node.js >= 22.13 和 pnpm 11.7.0（见 `package.json`）。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 http://localhost:4000 是站点首页，介绍学法并列出全部课程（课程登记在 `src/lib/courses.ts`）。课程介绍页是 `/courses/<课程 id>`，课程目录是 `/learn/<课程 id>`，课时页是 `/learn/<课程 id>/<课时 id>`。旧地址 `/learn/<课时 id>` 会跳转到第一门课。`pnpm dev` 会先执行 `pnpm prepare:runtime`，打包 Web Worker、QuickJS WASM 和沙箱内使用的 Zod 运行时到 `public/runtime/` 与 `src/lib/lessons/generated/`。

学习进度、代码草稿和提示展开状态保存在浏览器 `localStorage` 中，不上传服务器。

## 验证

```sh
pnpm test
pnpm exec tsc --noEmit -p .
pnpm lint
pnpm build
```

- `pnpm test` 会先准备运行时，再在 QuickJS 沙箱中逐课验证两门课的全部课时：起点代码能运行且过不了检查、参考实现全部通过、逐字符照着敲完与参考实现一致且标记不偏移、每条常见错误用例停在指定检查，以及结课导出包检查。
- 第一门课的内容在 `src/lib/lessons/chapters/`，目录在 `src/lib/lessons/curriculum.ts`；coding agent 课的内容、目录和它的运行时扩展（虚拟文件系统、模拟 shell、项目测试和模拟模型的任务规则）在 `src/lib/lessons/coding/`。通用运行时与模拟模型在 `src/lib/lessons/guest-runtime.ts`，两门课在 `src/lib/lessons/catalog.ts` 登记。用 `COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts` 可以只验证一门课。
- 设计说明见 [docs/course-redesign.md](docs/course-redesign.md)，决策记录见 [docs/adr/0010-single-file-type-along-lessons.md](docs/adr/0010-single-file-type-along-lessons.md)，术语见 [GLOSSARY.md](GLOSSARY.md)。
