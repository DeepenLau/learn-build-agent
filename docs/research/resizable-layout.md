# 三列课程布局拖拽调宽调研

2026-10-21 实现更新：已通过项目 shadcn CLI 接入 Resizable，锁定安装的 `react-resizable-panels` 为 4.14.7。三栏拖拽、键盘调宽、宽度保存和移动布局已完成，见[实现与验证记录](../../.scratch/online-course/evidence/resizable-layout/README.md)。下文保留选型时的调研结论。

核查日期：2026-10-21；npm 元数据取数时间为 15:04（Asia/Shanghai）。范围是课程目录、课程正文、在线实践三列之间的两条分隔线。本次仅调研并保存记录，没有安装依赖、修改应用或验证实际拖拽。

## 结论

推荐使用 **shadcn/ui 的 Resizable 组件**。项目尚未安装它，但已经采用 shadcn 的 `base-nova` 配置，可通过现有 CLI 添加。其拖拽实现来自 `react-resizable-panels`，无需另外换一套 UI 库，也无需自己实现指针和键盘交互。[官方 Base UI 文档](https://ui.shadcn.com/docs/components/base/resizable)、[base-nova registry](https://ui.shadcn.com/r/styles/base-nova/resizable.json)

建议用一个横向 Group 放三个 Panel 和两个 Separator，让每条分隔线直接调整相邻栏。保留最小可用宽度，避免正文或编辑器被挤到无法使用；具体限制在实现时用真实页面确认。手机端继续使用当前的目录抽屉和正文/代码切换。

## 项目现状

- `src/components/ui` 只有 button、dialog、sheet；`package.json` 没有 resizable/split 依赖。
- 已使用 shadcn 4.22.1、`base-nova`、Base UI 1.9、React 19.3、Next.js 16.4.2。已运行只读命令 `pnpm --config.verify-deps-before-run=false exec shadcn view resizable`，成功取得符合当前配置的组件源码。
- 当前是两层 Grid：`CourseShell` 管理目录和内容，`LessonWorkspace` 管理正文和实践；默认目录为 232px，正文/实践为 0.9fr/1.1fr。900 至 1200px 目录为 200px，低于 900px 切换移动布局。
- `globals.css` 的直接子元素选择器负责独立滚动。增加 Panel 包装层时要同步调整高度、`min-width`、`min-height` 和滚动容器，不能只替换 Grid。
- Monaco 已设置 `automaticLayout: true`，有随容器变化调整尺寸的基础。拖动时应保留同一个编辑器实例，不通过修改 React key 或重挂载刷新尺寸。

本地依据：[package.json](../../package.json)、[components.json](../../components.json)、[CourseShell](../../src/components/course/course-shell.tsx)、[LessonWorkspace](../../src/components/course/lesson-workspace.tsx)、[样式](../../src/app/globals.css)、[CodeEditor](../../src/components/course/code-editor.tsx)。

## 候选与维护情况

| 方案 | GitHub stars（约数） | npm 当前版本 / 发布时间（UTC） | 本项目判断 |
| --- | ---: | --- | --- |
| shadcn Resizable / [react-resizable-panels](https://github.com/bvaughn/react-resizable-panels) | 5.4k | 4.14.8 / 2026-10-20 | 首选，接现有 shadcn，提供键盘和 SSR 方案 |
| [Allotment](https://github.com/johnwalley/allotment) | 1.3k | 1.20.6 / 2026-10-12 | 备选，适合 VS Code 风格的面板；键盘与 SSR 接入成本更高 |
| [Split.js](https://github.com/nathancahill/split) | 6.3k | 1.6.5 / 2022-01-07 | 小型原生 JS 工具；需自行补 React 生命周期和键盘操作 |
| 同仓库的 Split Grid | 与 Split.js 共仓库，不能单独累计 | 1.0.11 / 2021-04-05 | 适合保留 CSS Grid，但对当前项目没有比 shadcn 更直接的优势 |

所有候选均为 MIT。版本、发布日期和依赖范围来自本次实时读取的 npm registry：[react-resizable-panels](https://registry.npmjs.org/react-resizable-panels)、[allotment](https://registry.npmjs.org/allotment)、[split.js](https://registry.npmjs.org/split.js)、[split-grid](https://registry.npmjs.org/split-grid)。GitHub 仓库页面支持表中的关注量级；公开 API 请求遇到限流，未将缓存中的精确 stars 或提交时间当作实时结果。stars 不能代表兼容性或实际使用人数。

### react-resizable-panels

- 当前包声明 React / React DOM `^18.0.0 || ^19.0.0`，覆盖项目版本。包含 TypeScript 类型。[包声明](https://github.com/bvaughn/react-resizable-panels/blob/main/package.json)
- 鼠标和触摸统一通过 Pointer Events 处理；Separator 可聚焦，带 `role="separator"`。方向键、Home、End、F6，以及可折叠面板的 Enter 都有内置处理。[事件绑定](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/global/mountAxis.ts)、[键盘处理](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/global/event-handlers/onDocumentKeyDown.ts)、[分隔线语义](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/components/shared/ResizeSeparator.tsx)
- `defaultSize`、`minSize`、`maxSize` 支持像素、百分比及其他明确 CSS 单位；可以嵌套 Group。[Panel 类型](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/components/panel/types.ts)、[嵌套示例](https://github.com/bvaughn/react-resizable-panels/blob/main/src/routes/NestedGroupsRoute.tsx)
- 有布局保存 hook 和 Next.js / Server Components 示例，适合需要跨课时保留宽度的页面。[持久化源码](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/components/group/useDefaultLayout.ts)、[服务端组件示例](https://github.com/bvaughn/react-resizable-panels/blob/main/src/routes/PersistentLayoutsServerComponentsRoute.tsx)

### Allotment

- 来自 VS Code 的 split view 实现。当前版本已经声明 React 17/18/19，不能按旧资料认为不支持 React 19。[仓库](https://github.com/johnwalley/allotment)、[包声明](https://github.com/johnwalley/allotment/blob/main/package.json)
- 支持 Pointer Events、嵌套、折叠吸附、双击恢复；`minSize`/`maxSize` 为像素，`preferredSize` 可用像素或百分比，`defaultSizes` 会按容器尺寸缩放。[尺寸说明](https://github.com/johnwalley/allotment/blob/main/website/docs/sizing.md)、[嵌套说明](https://github.com/johnwalley/allotment/blob/main/website/docs/nested.md)
- 当前 sash 源码监听指针、双击和悬停；未发现用于拖拽分隔线的键盘监听、`tabIndex` 或 separator ARIA。若选它，需要另行补齐并验证键盘操作，不能因外观类似 VS Code 就认定具备同样能力。[sash 源码](https://github.com/johnwalley/allotment/blob/main/src/sash/sash.ts)
- 通过 `onDragEnd` 保存、`defaultSizes` 恢复；官方说明仅在浏览器布局，Next.js 必要时使用 `ssr: false`，嵌套 Pane 要把整个布局组件作为动态导入边界。[持久化](https://github.com/johnwalley/allotment/blob/main/website/docs/persist-sizes.md)、[SSR 说明](https://github.com/johnwalley/allotment/blob/main/website/docs/server-rendering.md)

### Split.js / Split Grid

- 两者不依赖 React，没有 React peer 版本限制；这不等于已验证 React 19。React 中仍需在挂载后建立实例、卸载时销毁，并避免库和 React 同时改同一布局属性。
- Split.js 支持鼠标与触摸，初始比例和像素最小/最大值；可用 `onDragEnd`/`getSizes` 保存，再用 `sizes` 恢复。当前拖拽源码没有键盘 resize 处理。[说明与保存示例](https://github.com/nathancahill/split/blob/master/packages/splitjs/README.md)、[源码](https://github.com/nathancahill/split/blob/master/packages/splitjs/src/split.js)
- Split Grid 修改 `grid-template-*`，支持 `fr`、px、%、repeat，当前文档未支持 `auto`；各轨道可设置像素最小/最大值，也提供触摸拖拽。键盘、SSR 初始化、存储由应用组织。[说明](https://github.com/nathancahill/split/blob/master/packages/split-grid/README.md)、[Gutter 源码](https://github.com/nathancahill/split/blob/master/packages/split-grid/src/Gutter.js)
- 发布间隔较长，因此本项目不优先采用。长期未发版不单独证明不可用；这里的取舍主要是现有 React/shadcn 结构和额外集成成本。

## shadcn 接入要注意的 API

正式接入按项目规则使用已安装 CLI：

```sh
pnpm exec shadcn add resizable
```

本次 `view` 返回三个本地导出：`ResizablePanelGroup`、`ResizablePanel`、`ResizableHandle`，底层分别是 v4 的 `Group`、`Panel`、`Separator`。registry 依赖为 `cn` 和 `react-resizable-panels`；项目已有 `cn`。组件使用当前语义颜色和 focus ring，可沿用主题。[实际 registry](https://ui.shadcn.com/r/styles/base-nova/resizable.json)

1. 使用 `orientation="horizontal"`。不要复制旧版 `PanelGroup direction="horizontal"`、`PanelResizeHandle` 或 `autoSaveId` 示例。
2. **v4 数字尺寸是像素**，如 `minSize={200}`；百分比应明确写成 `defaultSize="45%"`。不能把旧版 `defaultSize={45}` 当作 45%。[尺寸定义](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/components/panel/types.ts)
3. 布局是按稳定 Panel ID 保存的对象。拖动结束后使用 `onLayoutChanged` 保存，避免 `onLayoutChange` 每个指针移动都写存储；当前 API 的 `meta.requestedLayout` 可避免把临时容器约束后的宽度永久覆盖到偏好。[Group 定义](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/components/group/types.ts)、[保存实现](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/components/group/useDefaultLayout.ts)
4. Next.js Client Component 仍可能在服务端预渲染，不能在 SSR 路径直接读 `localStorage`。官方提供 cookie/defaultLayout 方案；若保持当前静态页面，应设计挂载后恢复和稳定初始布局，并验证首屏变化。官方特别提醒不要给 hook 随意切换服务端/客户端 storage。[SSR 文档源码](https://github.com/bvaughn/react-resizable-panels/blob/main/src/routes/PersistentLayoutsServerRenderingRoute.tsx)
5. 面板的 class/style 有内部布局包装约束。独立滚动应放在正确的内容容器里，避免原有 Grid、最小宽度和新 Panel 的 Flex 计算互相覆盖。[Panel 类型与样式说明](https://github.com/bvaughn/react-resizable-panels/blob/main/lib/components/panel/types.ts)

## 建议的实现边界

- 三栏作为同一横向组。为目录、正文和实践各设稳定 ID；总览的两栏布局与课时的三栏布局分别保存，避免切页时错误套用宽度。
- 不采用只加 CSS `resize` 的方式。它不能直接提供两条全高分隔线和相邻面板联动，也不能替代键盘行为。
- 拖动仅改变布局，保持编辑器草稿、运行状态和独立滚动；不要用重新挂载编辑器来刷新宽度。
- 给分隔线可识别的名称、悬停/聚焦状态及足够的命中面积；两条线都应可用键盘调节。最小宽度需要在 900px 附近到大屏范围验证。
- 后续实现时再验证 Next 构建、主题、导航保留状态、拖动与 Monaco 联动、刷新恢复、存储不可用，以及移动端不受影响。

本次确认的是官方能力、版本范围和接入条件；没有实际安装或运行这些候选，未声称本项目已通过兼容性、性能或触摸设备验证。
