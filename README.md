# Agent Lab

中文 Agent 开发课程：每课一个最小可运行的 TypeScript 文件，先运行起点代码看问题，再照着灰色占位代码手写几行，提交后立刻得到行为检查结果和执行轨迹。

课程覆盖第 0～8 章共 39 节必修课与 8 节互不依赖的选修课（E1～E8）。主线全部使用接口形状与 OpenAI Responses API 一致的确定性模拟模型，不需要 API Key；通过结业课 8.1 后，可下载包含 `mini-agent.ts`、`runtime.ts`、`checks.ts` 和 `README.md` 的压缩包，在本地用 Bun 或 Node 24 运行，并按包里 README 的说明切换为 OpenAI 或 DeepSeek 真实模型。在网页里也可以点顶栏的「真实模型」，保存服务地址、模型名和 Key 后，每一课的「运行」都会请求真实模型。

## 本地运行

需要 Node.js >= 22.13 和 pnpm 11.7.0（见 `package.json`）。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 http://localhost:4000 是站点首页，介绍学法并列出全部课程（课程登记在 `src/lib/courses.ts`）。本课程的介绍页是 `/courses/build-agent`，课程目录是 `/learn`。`pnpm dev` 会先执行 `pnpm prepare:runtime`，打包 Web Worker、QuickJS WASM 和沙箱内使用的 Zod 运行时到 `public/runtime/` 与 `src/lib/lessons/generated/`。

学习进度、代码草稿和提示展开状态保存在浏览器 `localStorage` 中，不上传服务器。

## 验证

```sh
pnpm test
pnpm exec tsc --noEmit -p .
pnpm lint
pnpm build
```

- `pnpm test` 会先准备运行时，再在 QuickJS 沙箱中逐课验证全部 47 课：起点代码能运行且过不了检查、参考实现全部通过、逐字符照着敲完与参考实现一致且标记不偏移、每条常见错误用例停在指定检查，以及结课导出包检查。
- 课程内容位于 `src/lib/lessons/chapters/`，运行时与模拟模型在 `src/lib/lessons/guest-runtime.ts`，目录注册在 `src/lib/lessons/curriculum.ts`。
- 设计说明见 [docs/course-redesign.md](docs/course-redesign.md)，决策记录见 [docs/adr/0010-single-file-type-along-lessons.md](docs/adr/0010-single-file-type-along-lessons.md)，术语见 [GLOSSARY.md](GLOSSARY.md)。
