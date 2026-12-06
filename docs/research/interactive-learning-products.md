# 交互式编程与 Agent 课程产品调研

核查日期：2026-12-05。范围是教人构建 AI Agent / LLM 应用的课程，以及交互方式有特点的通用编程学习产品，目的是给 Agent Lab 的课时交互找可借鉴的做法。本次只做调研，没有修改代码。来源优先取产品官网、官方文档、GitHub 仓库和论文；只有二手来源的地方会单独说明。

## 结论

按“对 Agent Lab 的契合度 ÷ 实现成本”排序，最值得借鉴的六种交互：

1. 可拖动、可链接的执行回放。Python Tutor 用 Prev/Next 和滑块前后走每一步，并支持用 `curInstr=N` 直接打开第 N 步。Agent Lab 正在做的轨迹回放已经有“逐帧 + 代码高亮”，下一步可以补拖动和帧链接。再往前一步是“从这一帧改工具返回值再跑”：教学产品里没找到现成例子，分叉语义可以参照 LangGraph 框架的 time travel 接口（那是框架的调试功能，不是教学交互）。模拟模型是确定性的，分叉重跑的结果可以预先校验。[Python Tutor 链接格式](https://pythontutor.com/for-ai-assistants.html)、[LangGraph time travel 接口文档](https://docs.langchain.com/oss/python/langgraph/use-time-travel)
2. 先预测，再运行对照。Execute Program 让学习者先写出代码的结果，再交给真实解释器计算比对；Learn Git Branching 每关同时给出起始树和目标树；Brilliant 先出题后讲方法。放到“观察”一步，可以在运行起点前先问“模型会被调用几次、会先调哪个工具”，再用轨迹对答案。[Execute Program 机制](https://notes.andymatuschak.org/z9DRugkwcBv7iLRACEnWVDL)、[LGB 关卡定义](https://github.com/pcottle/learnGitBranching/blob/main/src/levels/intro/commits.js)、[Brilliant](https://brilliant.org/about/)
3. 在轨迹上做错误标注。Hamel Husain 与 Shreya Shankar 的 AI Evals 课要求先手工看至少 30 条轨迹，每条记第一处失败，再把开放标注归成失败类别。这和 Agent Lab 后续评测章节直接对应，回放面板可以加“标出第一处出错的帧”。[Hamel 的说明](https://hamel.dev/blog/posts/evals-faq/why-is-error-analysis-so-important-in-llm-evals-and-how-is-it-performed.html)
4. 分阶段测试，并能回归跑前面的阶段。CodeCrafters 每一阶段先给失败的测试，`codecrafters test --previous` 会先跑之前所有阶段；Rustlings 的练习默认编译不过，watch 模式改完即重跑，按 `h` 看提示。Agent Lab 全程只有一个工程，验收时顺带回归前几课的检查，能尽早发现“这一课改坏了上一课”。[CodeCrafters CLI](https://docs.codecrafters.io/cli/usage.md)、[Rustlings 用法](https://rustlings.rust-lang.org/usage/)
5. 攻防关卡。Lakera 的 Agent Breaker 对每次攻击按 0–100 打分，75 分解锁下一关；Tensor Trust 让玩家既写防御又攻击别人，并能看到别人打过自己的攻击。安全、权限和审批章节可以让学习者先写防护，再由课程回放一组预设攻击的轨迹。[Agent Breaker 规则（二手）](https://breakpoint.games/g/gandalf)、[Tensor Trust 论文](https://arxiv.org/abs/2311.01011)
6. 看得到课程上下文、但不直接给答案的 AI 助教，且求助有成本。Boot.dev 的 Boots 能看到题目、官方答案和学习者的改动，按苏格拉底式提问；完成前求助要消耗道具，否则扣一半经验。Scrimba 的 Explainer 把暂停那一刻的文件、选中代码和讲师旁白一起发给模型。这一条要用真实模型，和 Agent Lab 默认模拟、Key 只在本页内存的设计冲突，所以排在最后，适合作为填了 Key 之后的可选功能。[Boots 课时页](https://www.boot.dev/lessons/e4fac74c-9d67-41ad-a85c-c579cb3ad76f)、[Scrimba Explainers](https://docs.scrimba.com/explain/scrims)

## 交互模式分类

| 模式 | 代表产品 | 核心机制 | 对 Agent Lab 的契合度 |
| --- | --- | --- | --- |
| 执行回放 / 时间轴 | Python Tutor、Scrimba、Deadlock Empire | 每一步状态可前后移动 | 高。正好补强轨迹回放；分叉重跑的语义另参照 LangGraph 接口 |
| 目标状态对照 | Learn Git Branching、Oh My Git! | 当前状态和目标状态并排可视化 | 高。可对照“起点轨迹 vs 参考轨迹” |
| 预测后运行 | Execute Program、Brilliant | 学习者先给出结果，再由解释器或题目判定 | 高。放在“观察”之前，成本低 |
| 先坏后修 | Rustlings、CodeCrafters、SQL Murder Mystery | 起点就是失败状态或谜题，修到测试通过 | 已具备。Agent Lab 的起点运行就是这个思路 |
| 分阶段测试 + 回归 | CodeCrafters、Exercism、Anthropic 提示词教程 | 每阶段测试、可回归；简单规则判分 | 高。验收可加跨课回归 |
| 视频与代码合一 | Scrimba、DeepLearning.AI 短课 | 讲解和可运行环境在同一屏，可暂停改代码 | 中。Agent Lab 没有视频，可借鉴“暂停点上下文” |
| 浏览器内完整环境 | TutorialKit/WebContainers、Svelte 教程、蓝桥云课、ModelWhale | 编辑器、预览、终端、一键看答案 | 已具备核心部分（Monaco + QuickJS Worker） |
| 有上下文的 AI 助教 | Boot.dev Boots、CS50 Duck、Python Tutor AI、Khanmigo、Brilliant Koji | 模型拿到题目/答案/代码/可视化状态，不直接给答案 | 中低。需真实模型，可做可选项 |
| 学习者指挥或教 AI | TeachYou、MatlabTutee 等研究；Agent Lab 的“提示”步 | AI 只按学习者说清的内容行动 | 已具备雏形，可加强 |
| 攻防与排行榜 | Gandalf/Agent Breaker、Tensor Trust、HF Agents Course 期末题 | 对抗打分、关卡解锁、公开榜单 | 中。适合安全和评测章节 |
| 轨迹错误分析 | AI Evals 课（LangSmith、OpenAI Traces 是开发工具，仅作界面参照） | 人工浏览、标注、归类运行记录 | 高。评测章节可直接复用回放数据 |
| 间隔复习 | Execute Program、Brilliant、NotebookLM 测验 | 按间隔重新出题 | 低到中。课程以工程推进为主 |

## 产品逐个记录

### Agent / LLM 方向

#### Hugging Face Agents Course

- 免费，证书也免费。Unit 1 讲 Thought/Action/Observation 和工具，Unit 2 对比 smolagents、LlamaIndex、LangGraph，Unit 4 是期末作业，另有可观测性与评测等附加单元。动手部分放在预配置好的 Hugging Face Spaces 里。[课程介绍](https://huggingface.co/learn/agents-course/unit0/introduction)
- 期末作业：复制模板 Space，写一个 Agent 回答 20 道 GAIA level 1 验证集题目，通过 API 取题、提交，答案按完全匹配判分，结果进学生排行榜。课程把 30% 当作合理目标，不是硬性及格线。[期末作业说明](https://huggingface.co/learn/agents-course/unit4/hands-on)
- 可借鉴：阶段末尾用一组固定题目跑学习者的 Agent 并给分，相当于把验收套件变成“挑战赛”。Agent Lab 用模拟模型跑时结果稳定，排行榜价值不大，但“同一题集上的得分变化”可以作为个人进度展示。

#### Anthropic 课程与提示词交互教程

- GitHub 上的 [anthropics/courses](https://github.com/anthropics/courses) 有 API 基础、提示词交互教程、真实场景提示、提示评测、工具使用五门课，仓库已归档只读。
- 提示词教程分 9 章加附录，每章有讲解、练习和 Example Playground。README 推荐使用 Google Sheets 版。[教程 README](https://github.com/anthropics/courses/tree/master/prompt_engineering_interactive_tutorial)
- 判分方式：本次下载了第 1 章 notebook 核对，练习单元调用模型后用 `grade_exercise` 做正则或关键词匹配并打印是否通过，提示放在单独的 `hints.py` 里按需打印。[第 1 章 notebook](https://github.com/anthropics/courses/blob/master/prompt_engineering_interactive_tutorial/Anthropic%201P/01_Basic_Prompt_Structure.ipynb)
- 新课程已移到 Skilljar 上的 Anthropic Academy，免费，结课有证书；课程细节多来自新闻报道，未逐门核对。[Anthropic Academy](https://anthropic.skilljar.com/)
- 可借鉴：每章最后留一块不判分的 Playground，鼓励改着玩。Agent Lab 通过验收后可以明确开放“自由试验”区，与验收结果分开。

#### DeepLearning.AI 短课

- 官方课时“Navigating the learning platform”介绍了布局：左侧目录，中间 Jupyter notebook，右侧视频，可拖动调整宽度。工作只保留两小时，之后 notebook 重置；可用“Restore Original Version”恢复起点；看完视频即打勾。[官方课时](https://learn-dev.deeplearning.ai/courses/ai-python-for-beginners/lesson/f3rib/navigating-the-learning-platform)
- 平台内预置 API Key，学习者不用自带。付费层（Pro）与测验、证书的关系只见于第三方页面，未核实。
- 可借鉴之处有限：它的进度按“看完视频”算，Agent Lab 按验收算更可靠。值得注意的是“恢复原始版本”入口很显眼，Agent Lab 已有恢复起点。

#### LangChain Academy 与 LangSmith Studio

- Intro to LangGraph 免费，55 课约 6 小时视频，模块 3 讲流式输出、断点、编辑状态和 time travel。教学形式是常规的视频加 notebook，学习者自己写代码调用这些接口，课程本身没有特别的交互设计。[课程页](https://academy.langchain.com/courses/intro-to-langgraph)
- Studio 是面向 Agent 的 IDE（开发调试工具，不是教学产品），Graph 模式展示经过的节点和中间状态。[Studio 文档](https://docs.langchain.com/langsmith/studio)
- Time travel 是 LangGraph 框架的功能，接口语义写得很清楚：`get_state_history` 列出检查点；从某个检查点 `invoke(None, config)` 会真实重跑之后的步骤；`update_state` 写入修改后的状态形成分叉，原历史保留。[time travel 接口文档](https://docs.langchain.com/oss/python/langgraph/use-time-travel)
- 可借鉴的是工程语义，不是教学交互：轨迹回放做“分叉”时可以照搬“分叉产生新轨迹、不覆盖原轨迹”。Studio 界面里具体怎么操作 time travel，本次文档页没有写。

#### OpenAI Agents SDK 追踪与 OpenAI Academy

- Agents SDK（JS）默认记录 Task → Agent → Turn 三层，模型生成、函数工具、护栏、交接各有 span，可在平台的 Traces 面板查看，也可接自定义处理器。浏览器环境默认关闭追踪。[追踪指南](https://openai.github.io/openai-agents-js/guides/tracing/)
- OpenAI Academy 有 14 门免费自学课，含“Design and Build Agentic Systems”“Evaluate AI Applications”等，用 ChatGPT 账号登录。课程形式（文本、视频、练习、结课测验 80% 得徽章）主要来自 ZDNET 和第三方报道。[帮助中心课程列表](https://help-lb.openai.com/en/articles/20001270-openai-academy-courses)、[ZDNET 体验](https://www.zdnet.com/innovation/openai-academy-free-ai-courses-hands-on/)
- 可借鉴：Agent Lab 的轨迹事件分层可以对照 Task/Agent/Turn/Generation/Function 的划分，评测章节引入外部追踪工具时概念能直接衔接。

#### Microsoft AI Agents for Beginners

- 18 课加环境准备，每课 README 正文，多数配短视频和 Python 示例，示例基于 Microsoft Agent Framework 和 Microsoft Foundry，课程文本翻译成 50 多种语言。仓库带 `.devcontainer`。[仓库](https://github.com/microsoft/ai-agents-for-beginners)
- 交互上是传统的“读 + 克隆跑代码”，没有新机制。它的“每课独立、可任选起点”与 Agent Lab 的单一工程主线正好相反。

#### Scrimba AI Engineer Path

- Scrim 录的是编辑器操作和讲师语音，而不是视频像素。学习者随时暂停，就在同一个编辑器里改代码、运行，继续播放时回到讲师的版本；时间轴上标出挑战点，到点自动暂停。这部分来自 Launch HN 和非官方指南。[Launch HN](https://hn.svelte.dev/item/24579699)、[非官方说明](https://scrimbaguide.tech/docs/how-it-works/how-scrims-work/)
- 官方文档写明的 Explainer：在暂停处点 Explain，可先选中几行代码；发送的上下文包括课程标题、编辑器文件、选中代码、截至此刻的旁白和暂停位置；生成的讲解带时间戳挂在侧栏，有“回到课程”链接。免费账号 5 次，Pro 每月 100 次。[Explainers 文档](https://docs.scrimba.com/explain/scrims)
- AI Engineer Path 模块含 Agents、Context Engineering、MCP 等，路径需要 Pro。[官方路径文档](https://docs.scrimba.com/ai-engineer-path/)
- 可借鉴：“暂停点上下文”的思路。Agent Lab 若做“解释这一帧”，上下文应是当前帧、调用栈、相关文件和本课目标，讲解挂回到对应帧。

#### Gandalf 与 Gandalf: Agent Breaker（Lakera）

- 本次访问 `gandalf.lakera.ai/baseline` 时被 308 重定向到 `play.lakera.ai/agent-breaker`，原来的 8 关密码游戏入口目前似乎已合并进 Agent Breaker。页面是前端渲染，没有取到正文。
- 根据第三方说明：Agent Breaker 是一组可被攻击的 AI 应用，目标包括套出系统提示、列出工具、经由文档/网页/MCP 描述做间接注入、污染记忆等；每次尝试打 0–100 分，75 分以上解锁该应用下一关。应用和关卡数量各来源说法不一。[breakpoint.games](https://breakpoint.games/g/gandalf)、[hackerdna](https://hackerdna.com/blog/gandalf-ai)
- 游戏收集的攻击被整理成 b3 基准。[Lakera 博客](https://www.lakera.ai/blog/the-backbone-breaker-benchmark)
- 可借鉴：间接注入类关卡（文档、网页、工具描述里藏指令）和 Agent Lab 的业务数据、工具调用场景完全对得上。

#### Tensor Trust

- 研究性质的在线游戏：防守方写开头防御、访问码、结尾防御，只有模型回复“access granted”才算设置成功；进攻方看不到防御，只能看到回复；成功判定用正则。玩家能看到所有打过自己的攻击，于是会拿去攻击别人。[论文](https://arxiv.org/abs/2311.01011)、[作者论文第 4 章](https://escholarship.org/content/qt6401c6g9/qt6401c6g9.pdf)
- 可借鉴：“先写防御，再看到别人怎么打你”的顺序。Agent Lab 用预设攻击轨迹即可，不需要真实多人。

#### AI Evals 课（Maven，Hamel Husain、Shreya Shankar）

- 课程强调错误分析先于写评测：自己标注至少 30 条轨迹，每条记第一处失败，到新轨迹不再出现新失败类型为止，再把开放标注归类。[Hamel 的 FAQ](https://hamel.dev/blog/posts/evals-faq/why-is-error-analysis-so-important-in-llm-evals-and-how-is-it-performed.html)
- 作业围绕一个 Recipe Bot，课上现场让 LLM 写了一个标注小工具：备注框、进度条、前后翻页、系统提示折叠、关键词高亮。来源是学员笔记和合作方博客。[学员笔记](https://vishalbakshi.github.io/blog/posts/2025-08-14-ai-evals/)、[Arize 博客](https://arize.com/blog/ai-evals-maven-course-homework-the-recipe-bot-workflow/)
- 可借鉴：这套标注界面几乎就是“轨迹回放 + 一个备注框”。

#### Transformer Explainer

- 浏览器里实时跑 GPT-2，用户输入自己的文本，看各组件如何得出下一个词的预测。MIT 许可，论文发表于 CHI 2026。[仓库](https://github.com/poloclub/transformer-explainer)
- 适合 Agent Lab 讲模型基础的课时做外链，不建议自建。

### 通用交互式编程

#### Boot.dev

- Boots 是每课内的聊天助教，能看到题目、官方答案和学习者的改动，被要求用苏格拉底式提问而不直接给答案。完成课时前求助消耗一个道具，没有道具则扣一半经验；完成后免费。[Boots 课时页](https://www.boot.dev/lessons/e4fac74c-9d67-41ad-a85c-c579cb3ad76f)
- 另有连对奖励、宝箱、看答案不扣分的道具、排行榜等游戏化设计，这部分来自 Class Central 评测。[评测](https://www.classcentral.com/report/review-boot-dev/)
- 可借鉴：“完成前求助有代价，完成后鼓励多问”。Agent Lab 不必做积分，但可以记录“看过参考实现”并在完成记录里区分。

#### CodeCrafters

- 用自己的语言从零实现 Redis、Git 等。每阶段测试先失败，写到通过；提交可用 `git push`，也可用 CLI `codecrafters test` 不提交直接跑，`--previous` 先跑之前所有阶段。说明按所选语言定制。[挑战机制](https://docs.codecrafters.io/challenges/how-challenges-work)、[CLI](https://docs.codecrafters.io/cli/usage.md)
- 免费层内容受限，会员解锁全部内容、更快测试和他人代码示例。[定价](https://codecrafters.io/pricing)
- 可借鉴：回归跑前面阶段；看别人的实现作为通过后的奖励。

#### Rustlings

- 练习默认编译不过或测试不过，搜 `TODO` 找要改的地方；watch 模式在文件变化时自动重跑；`h` 看提示，`l` 看列表、跳题或重置单题。[用法](https://rustlings.rust-lang.org/usage/)
- 可借鉴：Agent Lab 的“起点先跑出问题”与此一致；“重置单题”Agent Lab 已有。

#### Exercism

- 免费、非营利。Learning Mode 下，概念练习教一个或几个概念，组成一棵大纲树；练习声明 `prerequisites` 和 `practices` 两组概念，前置未学完则锁定。概念练习不配导师，测试通过后由分析器给自动反馈。[解锁规则](https://exercism.org/docs/building/product/unlocking-exercises)、[概念练习](https://exercism.org/docs/building/product/concept-exercises)
- 练习类提交后可排队请志愿者导师点评，也可把链接私下发给朋友。[反馈文档](https://exercism.org/docs/using/feedback)
- 可借鉴：每课显式声明“练的是哪个知识点”，Agent Lab 的知识点地图（`/knowledge-map`）已有类似基础。

#### Execute Program

- 几乎所有题都要求输入一段代码的求值结果，答案交给真实解释器计算，所以写法不同、值相同都算对；进阶题给出目标值，学习者改代码直到产出该值。内置间隔复习。官网是前端渲染，本次未取到正文，机制来自 Andy Matuschak 的笔记。[笔记](https://notes.andymatuschak.org/z9DRugkwcBv7iLRACEnWVDL)
- 可借鉴：预测题不要做选择题，而是“写出你预计的结果”，再用实际运行结果比对。例如让学习者填写预计的工具调用顺序，再和轨迹对照。

#### Learn Git Branching 与 Oh My Git!

- LGB 在浏览器里模拟 Git，命令执行后提交图实时变化。本次读了关卡源码：每关定义 `startTree`、`goalTreeString`、`solutionCommand` 和 `hint`，界面支持查看目标、提示和答案，并按命令数做“git golf”计分。MIT 许可。[仓库](https://github.com/pcottle/learnGitBranching)、[关卡定义](https://github.com/pcottle/learnGitBranching/blob/main/src/levels/intro/commits.js)
- Oh My Git! 用卡片代表 Git 命令，新手出牌、老手用内置终端，仓库内部结构实时可视化。[官网](https://ohmygit.org/)
- 可借鉴：目标状态可视化。Agent Lab 可以在回放里叠加“参考实现的轨迹”作为目标，学习者看自己的轨迹差在哪一帧。

#### Python Tutor

- 支持 Python、Java、C/C++、JavaScript，不支持 TypeScript。可用 First/Prev/Next/Last 和滑块前后走，链接可带 `curInstr` 定位到某一步。[链接说明](https://pythontutor.com/for-ai-assistants.html)
- 内置 AI 助教，发送代码、当前可视化状态、终端输出和问题；出错时自动填入“帮我修这个错”。[Philip Guo 的论文](https://par.nsf.gov/servlets/purl/10618667)
- 可借鉴：帧级链接（方便课程正文、提示和讨论直接指向“看第 5 帧”）；AI 求助时附带当前帧状态。

#### The Deadlock Empire

- 并发教学游戏，失败后可“回到代码并撤销上一步”，说明是逐步推进的。仓库说明只写了“教加锁与并发”，玩家扮演调度器这一点本次未从一手资料核实。GPL v2。[仓库](https://github.com/deadlockempire/deadlockempire.github.io)
- 可借鉴：让学习者控制事件顺序（例如工具返回的先后、超时出现在哪一步），观察 Agent 是否出错。适合进阶篇的并发和重试课。

#### SQL Murder Mystery

- 下载 SQLite 数据库或在线玩，用 SQL 一步步查出凶手，最后 `INSERT INTO solution` 提交名字核对。代码 MIT，内容 CC BY-SA 4.0。[仓库](https://github.com/NUKnightLab/sql-mysteries)。在线站点本次返回 403。
- 可借鉴：用叙事包装查询任务。Agent Lab 的业务数据可以设计成“查一桩异常订单”之类的案例章节。

#### TutorialKit / Svelte 教程

- TutorialKit 基于 WebContainer API，MIT 许可，提供编辑器、实时预览、交互终端和“Show me the answer”。[仓库](https://github.com/stackblitz/tutorialkit)、[介绍](https://tutorialkit.dev/guides/about/)
- Svelte 官方教程右上角有 Solve 按钮，教程明说不要依赖它。[Svelte 教程](https://svelte.dev/tutorial/svelte/welcome-to-svelte)
- 对 Agent Lab：运行环境已经自建，这类工具主要提供界面参照。

#### Josh Comeau 的课程

- 自建课程平台，与博客同一技术栈，课里嵌入练习、小游戏和特殊活动；代码沙箱基于 Sandpack，并自加 Strict Mode 开关、ESLint 提示、自动保存等。来源是作者邮件和他在 CodeSandbox 博客的自述。[作者 FAQ](https://www.joshwcomeau.com/email/jor-launch-004-faq-primary/)、[CodeSandbox 博客](https://codesandbox.stream/blog/how-codesandbox-empowers-coding-educators-and-students)
- 可借鉴：针对一个概念专门做一个小组件，而不是全靠通用编辑器。

#### Bartosz Ciechanowski 的可探索文章

- 以《Moon》为例：拖动旋转 3D 场景、时间滑块、正文里的短语点击后让旁边的演示切到对应视角。[ciechanow.ski](https://ciechanow.ski/)
- 可借鉴：正文里的文字直接驱动回放，例如“模型第二次请求”这几个字点一下，回放跳到对应帧。

#### Brilliant、Khanmigo、CS50 Duck

- Brilliant 先让人试题再讲方法，每道交互题按答案给定制反馈；AI 助教 Koji 能看到学习者屏幕，只问不答。[about](https://brilliant.org/about/)
- Khanmigo 宣称从不直接给答案，学生版每月 4 美元，仅限美国。[学习者页](https://www.khanmigo.ai/learners)
- CS50.ai 包括鸭子聊天、解释选中代码、style50 建议；系统提示禁止给出完整作业答案，同一问题问太多会放慢回复。[SIGCSE 2024 论文](https://cs.harvard.edu/malan/publications/V1fp0567-liu.pdf)、[工作坊字幕](https://cdn.cs50.net/2024/x/workshop/ai/lang/en/ai.srt)
- 对 Agent Lab：这一类都依赖真实模型和服务端。Agent Lab 当前采用预先写好的分层提示，更可控。

#### NotebookLM 与 Google Learn About

- NotebookLM 2025 年 9 月加入闪卡、测验（可按答错题生成新学习材料）和苏格拉底式的 Learning Guide 聊天模式。[9to5Google](https://9to5google.com/2025/09/08/notebooklm-flashcards-quizzes/)、[Google 博客](https://blog.google/intl/en-in/company-news/technology/9-ways-you-can-use-googles-ai-to-give-your-learning-a-powerful-boost/)
- Learn About 仍是实验，仅限美国、英文、13 岁以上。[帮助页](https://support.google.com/websearch/answer/15662709)
- 对 Agent Lab 参考价值低，记录在此以便排除。

#### 学习者教 AI（研究方向）

- 未找到成熟商用产品，主要是研究：TeachYou/AlgoBo（CHI 2024）用流程防止 AI 学生“本来就会”；MatlabTutee（CHI 2025）发现学习者难以长期主动使用；EPFL 在 546 人的算法课上部署了 11 周。[TeachYou](https://acm-stag.literatumonline.com/doi/10.1145/3613904.3642349)、[MatlabTutee](https://dl.acm.org/doi/10.1145/3706598.3713644)、[EPFL 研究](https://dl.acm.org/doi/abs/10.1145/3774398.3811623)
- 这些研究反复遇到的问题是 LLM 会跳过学生没教的内容。Agent Lab 的模拟编码助手只按命中的意图条件改代码，天然避开了这个问题。

### 中文市场

- Datawhale hello-agents：16 章，从概念、ReAct、自建框架 HelloAgents 到多 Agent 综合项目，在线阅读加 PDF，代码在仓库里，CC BY-NC-SA 4.0，约 8.9 万星。交互依赖读者自行运行代码和社群。[仓库](https://github.com/datawhalechina/hello-agents)
- 掘金小册：有 TypeScript 的《手把手做一个 Mini Code Agent》，23 节，每节给代码、命令和“过关输出”，源码在 `jiji262/mini-code-agent`。仅见作者公众号介绍，未进入小册页面核对。[作者文章](http://mp.weixin.qq.com/s?__biz=MzI1MzQ3NzcwNg==&mid=2247486618&idx=1&sn=5f5575f1ffe3115642d7ab5c4d7a3c86)
- 蓝桥云课（含原实验楼）：浏览器内提供 Linux 桌面、WebIDE、Jupyter、Shell 四种环境，都能写实验报告；教师可共享桌面远程帮忙。[实验楼文档仓库](https://github.com/shiyanlou/shiyanlou-docs)、[使用指南](https://www.lanqiao.cn/questions/96277/)
- 和鲸 ModelWhale：面向高校的 Notebook 教学平台，作业可在 Notebook 内提交、按教师脚本自动评分，教师可查看并运行学生代码后修改分数。[版本更新](https://blog.csdn.net/modelwhale/article/details/135153301)
- 飞桨 AI Studio（星河社区）：在线 Notebook、免费 GPU 额度、课程和比赛。本次只找到百科和第三方目录，未从官网核实。[百度百科](https://bkso.baidu.com/item/AI%20Studio/58364173)
- 总体看，中文产品的强项是“给环境”和“给内容”，交互形式仍以读文档、跑代码、交作业为主，未见轨迹回放或预测题这类设计。

## 对 Agent Lab 的启发

### 现状里已经相近的部分

- “观察”先运行练习起点，再给出预期现象，思路接近 Rustlings 和 Brilliant 的先坏后修、先试后讲。
- 轨迹回放已按“用户 / 你的代码 / 模型 / 工具”四条泳道逐帧播放，并在代码面板高亮对应位置（`src/lib/project-course/trace-replay.ts`），形式上接近 Python Tutor 的“代码 + 状态逐步对照”。
- “提示”步由学习者给模拟编码助手写开发提示词，课程按意图条件判断，部分命中时先落到中间快照（`src/lib/project-course/intent-matcher.ts`）。这与“学习者教 AI”的研究方向一致，而且没有 LLM 自作主张的问题。
- “审阅”看助手说明和代码差异，“验收”用几组输入跑检查，通过后并排展示改前改后的回答。模拟模型保证结果稳定，与 Anthropic 教程用 temperature 0 加规则判分是同一个考虑。

### 按课时流程的具体建议

观察
- 预测题：运行起点前先让学习者填一两个可核对的预测，如“模型会被调用几次”“第一个工具是什么”。运行后在轨迹上标出预测对错。参照 Execute Program，答案用实际轨迹判定，不做选择题。
- 目标轨迹叠加：在回放中可选显示参考实现的轨迹，两条轨迹在第一处分歧处对齐提示。参照 Learn Git Branching 的目标树。

提示
- 求助分层保持预写规则，但把“看过参考实现 / 看过提示思路”记入完成记录，参照 Boot.dev 的做法而不做积分。
- 填了真实 Key 的学习者，可选“解释这一帧”：只发送当前帧、调用栈和本课相关文件，生成内容挂在该帧下，参照 Scrimba Explainer 和 Python Tutor AI。默认关闭，并说明会产生费用。
- 编码助手在部分命中时，可以故意只实现学习者说到的部分，然后在下一次运行的轨迹里暴露缺漏，让学习者从轨迹里找原因再补充提示。中间快照机制已经支撑这一点，需要的是在回放中把“缺的那一条”对应到具体帧。

审阅
- 差异视图和回放联动：点击某段改动，回放跳到这段代码第一次起作用的帧；反过来，回放到某帧时标出相关改动。参照 Ciechanowski 的“正文驱动演示”。

验收
- 跨课回归：验收时额外跑之前几课的关键检查，失败时指出是哪一课的目标被破坏，参照 `codecrafters test --previous`。本次未核实仓库现有验收是否已经包含跨课检查。
- 失败的检查项直接链接到轨迹中出错的帧，帧链接格式可参照 Python Tutor 的 `curInstr`。

轨迹回放本身
- 时间轴滑块和键盘左右键，帧号写进 URL，便于正文和提示引用“第 N 帧”。
- 分叉重跑：在某一帧修改工具返回值或模拟模型的回复后从该帧继续运行，生成新轨迹，原轨迹保留。语义参照 LangGraph 的 replay/fork。适合讲重试、超时、错误分类和审批中断。
- 帧标注：每帧可写一句备注并标为“第一处出错”，评测章节把这些标注汇总成失败类别，参照 AI Evals 课的开放标注与归类。

章节级活动
- 安全和权限章节做攻防关：学习者先写防护（输入校验、工具权限、审批），课程用一组预设的直接注入和间接注入（业务数据、文档、工具描述里藏指令）跑一遍，给出被攻破的轨迹。参照 Agent Breaker 和 Tensor Trust，用模拟模型即可复现。
- 进阶篇的并发与重试课，可以让学习者手动安排工具返回顺序和超时位置，参照 Deadlock Empire。
- 阶段挑战可以设一个固定题集和得分，参照 HF Agents Course 的期末作业；本地展示个人得分变化即可，不必做公开排行榜。

### 不建议照搬的

- 视频讲解与代码合一（Scrimba、DeepLearning.AI）：制作成本高，和每课约 10 分钟、以运行和轨迹为中心的设计不符。
- 重游戏化（经验、宝箱、排行榜）：Boot.dev 甚至有用户做样式表把它们隐藏掉，说明并非人人想要。[userstyle](https://userstyles.world/style/28133/)
- 间隔复习：Agent Lab 是沿一个工程推进，后续课时本身会反复用到前面的能力，单独加复习收益有限。

## 未核实与局限

- Gandalf 原版入口现重定向到 Agent Breaker，页面为前端渲染，规则、应用数量和打分方式只来自第三方说明，且说法不一。
- Execute Program 官网为前端渲染，没取到正文；机制来自 Andy Matuschak 的笔记，价格只见于第三方评测，未写入正文。
- Scrimba 的暂停编辑、挑战点等基础机制来自 Launch HN 和非官方指南；官方文档只核实了 Explainer。定价页没有取到内容。
- Boot.dev 和 Brilliant 的价格未核实。Brilliant 编程课的具体交互没有看到。
- `cursor.com/learn` 本次 308 重定向到一个 docs.grok.com 地址，原因不明，未把它列入产品记录。
- Codecademy 帮助中心返回 403，其 AI 学习助手未核实；SQL Murder Mystery 在线站点返回 403，只读了仓库。
- LangSmith Studio 中 time travel 的界面操作，文档页没有写；只核实了 Python API 语义。
- Deadlock Empire 中“玩家扮演调度器”未从一手资料确认。
- DeepLearning.AI 的 Pro 订阅内容、价格以及搜索结果里提到的“Practice Build”新环境，均未从官方核实。
- Anthropic Academy、OpenAI Academy 的课程形式主要来自新闻和评测；OpenAI 课程列表来自官方帮助中心。
- 飞桨 AI Studio、掘金小册的内容来自百科、第三方目录和作者公众号，未进入官网或小册页面核对。极客时间、Duolingo、Advent of Code、Replit 本次没有调研。
- 学习者教 AI 方向只有研究论文，部分论文仅读到摘要或二手综述。
- 本文没有试用任何付费产品，也没有在 Agent Lab 中验证上述建议的可行性。
