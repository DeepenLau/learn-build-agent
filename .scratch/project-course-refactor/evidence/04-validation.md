# 04 验证记录

- `pnpm test`：170/170 通过。新增 6 项公共行为测试；最终补充参考输出与手机示例一致断言后，6 项定向测试也通过。
- `pnpm accept:export`：两个全新目录实际安装和启动，最小工程与指令工程均与网页执行器一致；改被导入模块、取消后重跑、跨站拒绝通过。指令工程证据目录：`/var/folders/p2/_ptpxvxs7wvc2_v6bvv2q7x00000gn/T/course-standalone-oD1ur4`。
- `pnpm lint`：首次发现继承的命名错误；修正 `loadedModule` 后独立调用 exit 0。

首次 lint 的原始诊断：

```text
src/lib/execution/sandbox.ts
  317:7  error  Do not assign to the variable `module`. See: https://nextjs.org/docs/messages/no-assign-module-variable  @next/next/no-assign-module-variable
✖ 1 problem (1 error, 0 warnings)
[ELIFECYCLE] Command failed with exit code 1.
```

- `pnpm build`：独立调用 exit 0，219 个静态页，含 `/project/first-model-request` 和 `/project/model-instructions`。
- Ego taskSpace 27 / p5：运行第一课起点，手工键入使用 `reply` 的等价实现，换输入后返回来自实际模型响应；引用无法匹配时保留对照，行为检查三项通过。
- 同一浏览器进入第二课，接入 instructions，保持问题不变修改 prompt，再换地区、金额和来源；实际返回依次反映修改。下载 `/tmp/browser-project-04.tar` 后，在 `/tmp/browser-project-04` 安装并启动，在独立 Web 界面得到相同问题与指令的回答。
- 首课截图由父代理在独立 IAB 中检查，保存在 [桌面](04-desktop.png) 和 [手机](04-mobile.png)。桌面三栏、编辑器、输入与运行区同屏；手机 390×844 阅读没有横向溢出。截图范围仅首课这两个视口，不代表全学习流程视觉验收。

模型证据来自回显模拟器，没有调用真实供应商。自动草稿与跨课检查点由任务 08 完成；当前页面明确提示未自动保存。

开发期导航补充：停止验收服务时发现 `instant-shell-url-data` 诊断，动态课时缺少 Suspense。按安装版本的 Next.js loading 约定添加 `loading.tsx`；Ego p6 双向导航后只有以下请求日志，没有该诊断。修复后 lint 与 build 分别 exit 0。

```text
GET /project/first-model-request 200 in 544ms
GET /project/model-instructions 200 in 50ms
GET /project/first-model-request 200 in 29ms
```
