# 28 新目录与只读归档

基于27稳定检查点7d6e184；复用已验证支撑486738a/eb02c10。原工作目录、旧浏览器存储和原课时契约均未改动。

## 已实现与公开证据

- 首页、工程页和体验页使用实际注册课时的导航元数据；分阶段展开、按标题/阶段/原课号搜索，自由跳课。课内仅显示起点、完整目录与前后主线课，选做不插入必修顺序。
- `/curriculum`列实际主线及已发布E0配置；E1–E10与后续Web/coding只显示目标、前置和待上线状态，没有虚假运行入口。
- `/knowledge-map`保留全部208行、原分类和一对多位置，链接实际版本的代码片段与行为检查。0.3补首课操作及结构化数据挑战，11.2/11.3改指实际审批课。
- 所有`/lessons/<id>`保留原URL，改挂LegacyLessonArchive。查看旧current/archives/损坏原文只读原键，可导出；不挂旧编辑器、运行器、完成按钮或useRememberLesson。旧64份正文与其余原规划明确区分。
- 超过24行的真实片段默认折叠，完整片段、文件和定位入口保留；独立文档跨满正文列。未改源码或执行行为。

验证：
- `/tmp/project-course-28-final-public.txt`：27/27（目录/全部旧URL声明/映射/旧稿保护/入口及体验隔离）。
- `/tmp/project-course-28-directory-final.txt`、`/tmp/project-course-28-suspense-public.txt`：后续E0搜索、基础按钮复用和对应表内容复验通过。
- `/tmp/project-course-28-mapping-final.txt`：5/5，全部绑定实际源码与check可解析。
- `/tmp/project-course-28-mapping-current.json`：208行，154主线/9拆分/43选修/2选做；当前104已发布课。仅16.8/16.10/16.12待29注册，新增S10后测试要求这三项归零。
- `/tmp/project-course-28-lint-final.txt`：exit0。
- 第一次生产build只因新knowledge-map请求searchParams位于Suspense外失败。已按安装版Next文档移入异步子区，SSR内容复验通过；根代理正在严格包验收，修后Next build由最终集成统一覆盖，尚不声称通过。

## 文案审读及待收尾

使用humanizer通读本次首页/目录/归档/选修目标、知识位置文案、README和新增首课操作说明。沿用已完成逐阶段全文审读记录：`/tmp/project-course-28-prose-readthrough.md`（26课及早期42课范围）、各27阶段证据和原票审读；27最后hostile/evaluation文案与29毕业课由对应实施者收尾，合入后还需最终核对引用/完整映射，不把已有标签当整项知识通过。

没有新的浏览器访问。原localhost:4100旧0.2草稿的刷新/原样下载及短桌面/手机新目录实测仍因站点权限拒绝保留到30；旧522字节下载证据不能替代新归档现场验证。未重种或迁移该现场。

28保持claimed，等待27/29末版整合、最终映射与构建结果后关闭。地图由根代理维护。
