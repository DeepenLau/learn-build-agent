# 01: 兼容旧课的最小多文件工程运行

Status: resolved

**Parent:** [新课程实施规格](../spec.md)

**What to build:** 学习者在新入口编辑两个互相导入的 TypeScript 文件并运行，输出来自当前文件；旧课仍按原入口正常工作。

**Blocked by:** None (can start immediately)

原草案编号：01。

- [x] 新工程有独立身份、入口与文件集合；修改被导入模块会改变实际结果，核心不使用教学专用 course API。
- [x] 在最小文件选择与编辑界面完成编辑到执行的闭环；本票只需不调用模型的最小程序，不提前搭建通用 IDE。
- [x] 相对导入受工程范围和预置依赖限制，保留现有隔离、取消与预算底线，不开放宿主文件或任意网络。
- [x] 旧单脚本调用形式、旧 URL、旧草稿及已有检查仍兼容；新旧身份不会串用记录。

## Answer

- 新增 `/project`，使用独立 `business-assistant` 工程身份和 `minimal-v1` 版本。文件选择、Monaco 多文件类型诊断和实际 Worker 执行已接通；不读写旧课草稿或学习进度。
- `executeSandbox` / `startExecution` 兼容 `{ code }`，同时接受 `{ project: { id, version, entry, files } }`。入口导出 `run(input, adapters)`，模块运行在原 QuickJS 隔离边界内。相对导入仅访问工程文件，预置依赖仅 `zod`；未知依赖、越界路径与缺失模块失败。
- TDD：先观察新工程测试在旧 `request.code.length` 处失败，再实现模块执行。新增 3 项行为测试覆盖实际导入修改、zod、越界导入、宿主能力不可访问、取消、死循环及输出预算；完整回归 155/155 通过，`pnpm lint` 与 `pnpm build` 通过。
- 浏览器：Ego taskSpace 27 / p2，在 `http://localhost:4101/project` 运行得到「你好，学习者。」；选择 `src/greeting.ts`，经键盘改为「欢迎」后再次运行得到「欢迎，学习者。」并能切回入口。Monaco 可见尺寸 541 × 281。截图接口超时，未将截图级视觉验收记为通过。
- 本票不新增模型调用或工程持久化；页面明确提示刷新会回到起点。跨文件定位与导出分别由 02、03 完成。
