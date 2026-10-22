# 05 验证记录

- `pnpm test`：186/186 通过，含流式读取、四终态、迟到写入拒绝、完整响应保留、未知场景拒绝，以及课程前后版本/真实引用/等价实现与写死答案检查。
- `pnpm lint` 和 `pnpm build` 分别 exit 0；生产构建包含两节新课。
- 用 TypeScript 虚拟工程逐个检查 04/05 四节课的起点与参考版本，8 个版本的严格语义诊断均通过。
- `pnpm accept:export`：在三个全新目录安装实际下载包依赖，分别启动最小、指令和流式工程，修改导入模块后两端结果一致。最终流式包目录为 `/var/folders/p2/_ptpxvxs7wvc2_v6bvv2q7x00000gn/T/course-standalone-vWaqLf`。源文件摘要随修改变化；跨站请求拒绝、加载期/运行期停止及重新运行仍通过。

独立 HTTP 增量协议的实际结果：

| 场景 | 实际文本片段数 | 终态 |
| --- | ---: | --- |
| normal | 4 | completed |
| stream-start-failure | 0 | failed |
| stream-interrupted | 2 | failed |
| stop | 1 | stopped |

Ego taskSpace 27 / p9 验证了网页和实际浏览器下载包 `/tmp/browser-project-05.tar` 的界面：

- 完成前先出现「模拟回答：华南 2026」，随后才增长为完整回答。
- 首片段前失败无文本；中途断流保留「模拟回答：华南 2026-02 销售额为 470」，显示失败与未完成。
- 主动停止保留「模拟回答：华南 2026」，等待 700ms 后内容不再增长。
- 最后版本独立包停止后仍显示 `stream-errors-v1`、源摘要 `d66fce8a1dc1`、本次输入和场景，未丢掉运行身份。
- 在 1440×960 网页视口，聚焦高度分隔条按 ArrowUp，结果区高度由 265.40px 增至 298.58px。

父代理在 IAB 中实际运行“两片段后断流”的参考版本，检查失败状态、未完成片段、源码定位和两条 text-delta。截图为 [桌面](05-desktop.png) 与 [手机](05-mobile.png)。1164×655 低高度时面板已达最小高度，需要右栏滚动；该视口没有被记作键盘调高通过。

模型输出由命名模拟场景生成，故障绑定本次流式操作，不按请求次数排队。以上没有调用真实模型供应商。

整合 08：合入 `c515478` 后保留 ProjectDraftProvider 的工程、修订和控制区，场景快照与检查取消选项继续传给执行器。185 项回归、lint、build 和最终 `accept:export` 均通过。浏览器安全切到 `stream-errors-v1` 后断流定位为 `src/model.ts:17:20`；刷新仍是修订 1 的已保存工程，本课五项行为检查通过。最终独立流式验收包位于 `/var/folders/p2/_ptpxvxs7wvc2_v6bvv2q7x00000gn/T/course-standalone-LFCUrG`。

正常跨课补充：父审查发现只补缺失 helper 不会连接已有 main/contracts。已在 `stream-text` 明确补文件、增补流式契约、保留原请求对象接到 streamAnswer 的前置步骤，并引用实际起点文件；也说明选择本课参考起点时这些接线已提供。

新增公开草稿/执行器用例及 Ego p11 均从修改过的上一课工程开始：保留自定义 prompt、trim 输入、自定义空输入错误和额外 MyLabel 类型；进入流式课仅补缺失 model.ts。接线前没有 text-delta；按导读修改现有 main/contracts 和 helper 后出现增量，答案仍带自定义指令，空输入仍报“我的空输入检查”。浏览器基准保持 `instructions-v1`、修订 9，本课行为检查通过，过程中没有切换到流式参考版本。最终完整回归 186/186，lint/build 通过。
