# 在线交互式编程课程平台：单课结构与学习兴趣调研

核查日期：2026-12-05。范围是主流在线交互式编程课程平台怎样安排一节课和一条学习路径，以及哪些机制真正带来学习兴趣；Boot.dev 作为重点样本深入看。本次仅调研，未改代码。没有登录任何付费账号，单课流程以公开课时页、官方文档、作者规范和开源仓库为准。上一轮的广泛调研见 [交互式编程与 Agent 课程产品调研](interactive-learning-products.md)，本文不重复其中已记录的 Python Tutor、Learn Git Branching、Rustlings、Scrimba Explainer 等内容。

证据等级用四种写法标注：一手设计规范（平台写给作者的规则或开源代码）、一手数据（平台或创始人公布的数字，多为相关性，没有对照实验）、研究（同行评审论文）、二手（评测、媒体、非官方指南）。

## 结论

按“能直接回答‘什么带来兴趣’”和证据强度排序：

1. 开头只交代“要达到什么”，不交代“怎么做”，并让学习者先亲手碰到一个能运行的失败。CodeCrafters 每阶段第一句只写目标（“In this stage, you'll add support for the `TYPE` command”），细节和测试放后面，测试一开始就是红的；Total TypeScript 的题目文件直接是一段报类型错误的代码加一个测试，视频里只说一句“that's all the information I'm going to give you”；Exercism 规定任务标题“describe _what_ to implement, not _how_”。这些平台的开场白本身都很平淡，吸引力来自工具里那条红色的失败，而不是文案。Agent Lab 现在的开场句把做法也说了（“改成异步模型调用，并在派发请求前拦截空白输入”），这才是“观察只是在确认已被告知的事”的原因。证据：一手设计规范；研究上，Sinha 与 Kapur 2021 年的元分析（53 项研究）显示“先解题后讲解”在概念理解和迁移上优于“先讲后练”，g = 0.36，但这测的是学习效果，不是兴趣。[CodeCrafters 写作规范](https://docs.codecrafters.io/contributors/authoring-challenges/writing-stage-instructions.md)、[Total TypeScript 仓库](https://github.com/total-typescript/beginners-typescript-tutorial)、[Exercism 概念练习规范](https://exercism.org/docs/building/tracks/concept-exercises)、[元分析全文](https://www.research-collection.ethz.ch/bitstream/handle/20.500.11850/490417/00346543211019105.pdf)
2. 反馈要小步、频繁、确定。freeCodeCamp 要求每个工作坊步骤“solvable within 120 seconds”，一步只教一个概念；CodeCrafters 要求前两三个阶段熟手 5–10 分钟内能完成，第一阶段只需取消注释再 `git push`；Execute Program 号称“rarely go a full minute without completing an interactive code example”；Boot.dev 把“运行”和“提交”分开，运行不罚。证据：一手设计规范，各家都没有公布对照数据。[freeCodeCamp 贡献指南](https://feature-starlight-to-nimbus-contribute.freecodecamp.workers.dev/how-to-work-on-coding-challenges/)、[CodeCrafters 阶段规划](https://docs.codecrafters.io/contributors/authoring-challenges/planning-your-challenge.md)、[Execute Program 博客](https://www.executeprogram.com/blog/why-you-should-learn-sql)
3. 做一个看得见、叫得出名字的真东西，并让上一步的局限成为下一步的开场。CodeCrafters 的“Build your own Claude Code”第 4 阶段开头写“So far, your program handles a single interaction… falls short when the task requires multiple steps”，再引出 agent loop；Boot.dev 的“Build an AI Agent”整门课做一个能修真实 bug 的编码 Agent；Hyperskill 先选项目，再由项目的阶段拉出需要学的知识点。证据：一手课程定义和帮助中心，效果数据只有 CodeCrafters 用户推荐语。[Claude Code 挑战定义](https://github.com/codecrafters-io/build-your-own-claude-code)、[Boot.dev AI Agent 课](https://www.boot.dev/courses/build-ai-agent-python)、[Hyperskill 入门](https://support.hyperskill.org/hc/en-us/articles/8770808176404-Getting-started-with-Hyperskill)
4. 求助要有梯度，完成前有代价、完成后免费。Boot.dev 公布的数据显示，AI 助教 Boots 的消息总数比看答案次数高约 50%，Boots 在完成课时前更常用，答案在完成后更常看；题目越难、文件越多，学习者越倾向问 Boots 而不是直接看答案。这是现有材料里少数有数字的行为证据。证据：一手数据（相关性）。[State of Learning to Code 2024](https://www.boot.dev/blog/education/state-of-learning-to-code-2024)
5. 积分、连续天数、宝箱主要影响“回不回来”，不直接制造兴趣，而且会被刷。Boot.dev 创始人在播客里讲过：早期速度成就要求“30 分钟 215 课”，学生乱序狂点选择题来达成，于是被移除；纯宝石经济时期，学生去别的课刷选择题攒宝石，再回来买答案。Duolingo 的公开实验里，连续天数相关改动带来的留存提升多在几个百分点（相对值）。证据：一手访谈与博客，非编程平台的数据只作参照。[Backend Banter #069](https://castro.fm/episode/3PpGRs)、[Duolingo 博客](https://blog.duolingo.com/improving-the-streak/)
6. 用虚构产品或世界观包一层语境，是普遍做法，但没有任何平台公布它对兴趣的效果。Boot.dev 的 Python 课在给游戏 Fantasy Quest 写功能，Go 课在给短信服务 Textio 写后端；Exercism 要求练习以故事命名、故事段不放代码；Codecademy 叙述以“Let's say we want to build…”开头。Agent Lab 贯穿全程的业务助理已经承担了这层作用。证据：只有产品形态，没有效果数据。

## 单课流程对比

| 平台 | 学习者最先看到 | 学习者做什么 | 反馈方式 | 一次展示的代码 | 动机机制 |
| --- | --- | --- | --- | --- | --- |
| Boot.dev | 一两段虚构产品语境加概念讲解，右侧编辑器，顶栏有护甲、连对、连续天数、XP | 浏览器里改代码，先运行再提交；部分课在本地用 `bootdev` CLI 跑检查 | 提交对照答案；错了扣护甲或清零连对 | 多数是一个文件；项目课在本地完整仓库里改一个函数 | XP、等级、连对宝箱、连续天数、联赛、社区 Boss、AI 助教 |
| CodeCrafters | 一句目标加概念说明，再写清测试会怎样调用你的程序 | 本地在自己的仓库里写，`git push` 或 `codecrafters test` | 终端里立刻出测试日志，先红后绿 | 整个仓库都是学习者自己的；第一阶段的代码已被注释好 | 做出真东西、阶段进度、通过后看别人的实现 |
| Total TypeScript | 一个 `.problem.ts`：几行有类型错误的代码加 vitest 测试 | 暂停视频，查文档自己修 | 编辑器红线消失、测试通过；再看 `.solution.ts` | 单文件，十几行 | “先试再看答案”，和讲师的解法比较 |
| Execute Program | 两三句讲解后马上是代码示例，光标停在要填结果的位置 | 输入表达式的求值结果，或改代码直到等于 `// GOAL` | 浏览器内真实解释器比对 | 一个表达式到十几行 | 节奏密、次日复习 |
| Exercism | 故事段（不含代码），再是编号任务 | 本地或在线编辑器写函数 | 测试通过后分析器自动点评；练习类可请志愿导师 | 单文件 | 概念树解锁、导师反馈 |
| Codecademy | 左侧叙述栏，场景开头加概念和示例代码 | 按编号检查点逐个完成 | 每个检查点跑测试，不过不能继续 | 一到几个文件 | 进度、证书、Get Unstuck 求助 |
| freeCodeCamp | 工作坊每步一两句说明，代码里标出可编辑区 | 只改可编辑区，约 2 分钟一步 | 每步测试即时判定 | 整页代码，但只开放一小块可编辑 | 证书、实验从空白编辑器开始、期末考试 |
| Scrimba | 讲师录制的编辑器回放 | 随时暂停改代码；到挑战点自动停下 | 自己运行看结果，再看讲师做法 | 讲师当前打开的文件 | 讲师陪伴感、挑战点 |
| Hyperskill | 项目阶段说明，旁边列出所需知识点 | 先学知识点（理论加小题），再在 IDE 里做阶段 | 阶段测试；知识点小题即时判定 | 项目由学习者自己写 | 项目、每日一题、连续天数、生命值、宝石 |
| DataCamp | 短视频，然后是练习的语境和不超过 5 条的指令 | 在样例代码上补全 | 提交后正确性测试只报第一处错误 | 一个脚本 | XP，提示扣 30 XP，看答案不得分 |
| Mimo / Sololearn / Coddy | 几屏短讲解 | 选择、填空、排序代码、小题 | 每题即时对错 | 几行 | 连续天数、XP、排行榜、生命值或能量限制 |
| The Odin Project | 引言和本课要点列表 | 读外部资源，做作业和项目 | 知识检查题自查；项目靠社区 | 不在页面内运行代码 | 免费、社区、作品集 |

## Boot.dev 深入

### 路径与项目

- 后端路径页写的是 17 门课加 8 个项目，多数初学者约 12 个月完成；另有 DevOps、数据分析路径，2026 年 5 月开放自定义路径（不发证书）。[路径页](https://www.boot.dev/paths/backend)、[FAQ](https://www.boot.dev/faq)、[2026 年 5 月动态](https://www.boot.dev/blog/news/bootdev-beat-2026-05)
- 项目分两类。引导式项目（BookBot、Asteroids、AI Agent、静态站点生成器、Pokedex、博客聚合器）按章节逐课推进。路径中段的 Personal Project 1 和末尾的 Capstone 要求自己选题、自己做，课程页写“you also need to be able to fly solo”。官方博客建议第一个个人项目花 20–40 小时、点子必须是自己的。[Personal Project 1](https://www.boot.dev/courses/build-personal-project-1)、[Capstone](https://www.boot.dev/courses/build-capstone-project)、[博客](https://www.boot.dev/blog/education/building-your-first-coding-project)
- “Build an AI Agent in Python”与 Agent Lab 主题最接近：4 章 20 课约 12 小时，不用框架，自己写工具和 agent loop，最后让 Agent 修好一个计算器项目里的 bug。调用的是 OpenRouter 上的真实免费模型，课程页说免费额度每天约 50 次请求，足够完成课程。2026 年 7 月从 Gemini 换到 OpenRouter，理由是配置更简单。[课程页](https://www.boot.dev/courses/build-ai-agent-python)、[2026 年 7 月动态](https://www.boot.dev/blog/news/bootdev-beat-2026-07)

### 一节课怎么开头

- Python 入门课全程在给文字 RPG “Fantasy Quest”写代码。第一课让学习者运行 `print("Welcome to Fantasy Quest!")`，依次点灰色 Run、金色 Submit。“Enchant and Attack”一课开头先交代游戏设定（武器附魔后造成额外伤害），再列出函数要完成的四步。[欢迎课](https://www.boot.dev/lessons/78b4646f-85aa-42c7-ba46-faec2f0902a9)、[Enchant and Attack](https://www.boot.dev/lessons/7d07216c-d599-40c2-976e-b87027dd5f12)
- Go 课的语境是虚构短信服务 Textio，第一课把 `edit me` 改成 `starting server...`。[Learn Go 第一课](https://www.boot.dev/lessons/224252be-adc9-452f-8ed0-0b305b25d0cb)
- 有一部分课从故障开头。“Lesson Failure”一课的任务是“Fix both syntax errors in the code”（Fantasy Quest 的服务器启动代码）；介绍 Boots 的那课是“游戏对话乱了”，要求先运行、问 Boots 哪里错，再修。[Lesson Failure](https://www.boot.dev/lessons/142c8a73-5ede-49a6-9460-563890646023)、[Boots 课](https://www.boot.dev/lessons/e4fac74c-9d67-41ad-a85c-c579cb3ad76f)
- 项目课会明说哪些已提供。AI Agent 课的“List Files”开头是“We've set up `get_files_info` to safely validate the requested directory; now let's make it actually list files”，随后给出期望输出（包括越界目录的报错文案）。[List Files](https://www.boot.dev/lessons/0bcbe818-fc6d-4277-b61e-5a1d7e3d9b91)
- 总体看，Boot.dev 的开头是“短语境 + 概念 + 任务”，故障开头只占一部分，并没有系统地采用“先看事故”的写法。它的吸引力更多来自课很短、反馈快、游戏化包装。

### 课型

- 浏览器代码题：Run 用于调试、不罚；Submit 和答案比对，课程把它比作“deploying to production”。[Lesson Failure](https://www.boot.dev/lessons/142c8a73-5ede-49a6-9460-563890646023)
- 选择题：2026 年 7 月起一课可以是一组题，答对一题才开下一题。[2026 年 7 月动态](https://www.boot.dev/blog/news/bootdev-beat-2026-07)
- CLI 课：学习者在本地写代码，`bootdev run <uuid>` 跑检查、`bootdev submit` 或 `run -s` 提交。CLI 开源（MIT），读源码可知课时由若干步骤组成，每步要么执行一条命令并检查退出码、stdout 包含或不包含某些字符串、jq 查询结果，要么向 `${baseURL}` 发 HTTP 请求并检查状态码、响应体、头部或 JSON 字段；步骤可以标 `noPenaltyOnFail`。2026 年 5 月起 CLI 只显示第一个失败的测试，6 月起显示获得的 XP。[CLI 仓库](https://github.com/bootdotdev/bootdev)、[数据结构源码](https://github.com/bootdotdev/bootdev/blob/main/client/lessons.go)
- 浏览器内真实环境：Linux 课 2026 年 7 月起在浏览器里跑真实 shell，Kubernetes 课前 8 章 12 月起也在浏览器里跑。[7 月](https://www.boot.dev/blog/news/bootdev-beat-2026-07)、[12 月](https://www.boot.dev/blog/news/bootdev-beat-2026-12)
- 讲解里的交互小组件（如逐步冒泡排序、二进制位开关）2026 年 6 月上线，团队称这是“one of the biggest improvements to the learning experience we've made in a long time”，但没给数据。[6 月动态](https://www.boot.dev/blog/news/bootdev-beat-2026-06)
- Training Grounds：以数千道手写题为种子由 AI 生成练习，类型有写代码、修 bug、模拟面试、测验。[练习页](https://www.boot.dev/practice)

### 游戏化系统（2026-12 核实的名称）

- XP 与等级，等级对应角色称号（旧版说明列出 Apprentice 4 级到 Sage 60 级，二手转载）；100 级为 Archmage。[旧版说明转载](https://www.devopschat.co/articles/how-the-bootdev-game-works)
- Sharpshooter spree：连续答对计数，每到 15 掉一个随机宝箱。护甲（armor）在提交出错时先被消耗，没有护甲则连对清零。[Lesson Failure](https://www.boot.dev/lessons/142c8a73-5ede-49a6-9460-563890646023)
- 连续天数：完成一课或向 GitHub 提交都算；2024 年 11 月由按周改为按天。Embers 在某天“超额完成”时充能，漏一天时先消耗，设计意图是让它更像“每周五天”；Frozen Flames 是较贵的道具，可保护 4 天。[2025 年 1 月](https://www.boot.dev/blog/news/bootdev-beat-2025-01)、[2024 年 11 月](https://www.boot.dev/blog/news/bootdev-beat-2024-11)、[2026 年 10 月](https://www.boot.dev/blog/news/bootdev-beat-2026-10)
- 宝石与商店道具：XP Potion（6 宝石）、Greater XP Potion（2026 年 4 月，72 小时 +25%）、Seer Stone（10 宝石，看答案不扣 XP）、Baked Salmon（2 宝石，问 Boots 不扣 XP）。2024 年 5 月起成就、角色升级、每日任务不再直接给 XP 和宝石，改为以宝箱为主要奖励，XP 奖励更多取决于课时难度。[2024 年 5 月](https://www.boot.dev/blog/news/bootdev-beat-2024-05)、[2024 年报告](https://www.boot.dev/blog/education/state-of-learning-to-code-2024)
- 社区 Boss：每 4–8 周一次，全站学习者获得的 XP 共同扣 Boss 血量，取消了伤害排名，成就改为“参与击败了几个”。Boss 角色来自官方连载小说（Lore）。[2024 年 4 月](https://www.boot.dev/blog/news/bootdev-beat-2024-04)、[2025 年 10 月](https://www.boot.dev/blog/news/bootdev-beat-2025-10)
- 联赛：结束时前三名获得永久徽章（2025 年 12 月）；另有排行榜、公会（guilds）、音效（试点组反馈“more satisfying”，退出的人很少）。[2025 年 12 月](https://www.boot.dev/blog/news/bootdev-beat-2025-12)、[2026 年 6 月](https://www.boot.dev/blog/news/bootdev-beat-2026-06)
- 任务中提到的“salvage”没有找到。2024 年 5 月动态把“出售不需要的道具换宝石”列为计划功能，之后是否上线、叫什么，未核实。

### Boots 与求助成本

- Boots 能看到题目、官方答案和学习者的改动，被要求用苏格拉底式提问而不直接给答案。完成前每次对话消耗一份 Baked Salmon，没有则扣该课一半 XP；完成后免费，并鼓励用来加深理解。看答案消耗 Seer Stone 或 75% XP。[Boots 课](https://www.boot.dev/lessons/e4fac74c-9d67-41ad-a85c-c579cb3ad76f)、[2024 年报告](https://www.boot.dev/blog/education/state-of-learning-to-code-2024)
- 2024 年报告的数字：Boots 消息总数比看答案高约 50%；Python 入门课 9.05% 用 Boots、8.99% 看答案，HTTP Servers 课分别是 35.6% 和 13.59%。作者的解读是学习者更愿意被引导而不是“作弊”。同一份报告还做过 Claude 3.5 Sonnet 与 GPT-4o 的 50/50 分流对比。2026 年 3 月 Boots 换用 Gemini Flash 3、GPT 5.4、Claude Sonnet 4.6。[2024 年报告](https://www.boot.dev/blog/education/state-of-learning-to-code-2024)、[2026 年 3 月](https://www.boot.dev/blog/news/bootdev-beat-2026-03)

### 创始人公开的数据和教训

- Backend Banter #069（2024-09，创始团队对谈，一手）：最早只有宝石没有 XP，看答案要花宝石，卡住又没宝石的人“no recourse”；学生在最难的数据结构课卡住后，跑去别的课刷选择题攒宝石；速度成就的最高档要“215 lessons in 30 minutes”，被移除，理由是奖励赶进度违背游戏化的目的。2022 年 8–12 月重做 XP 期间每月完成课时数从约 3 万降到 2.3 万，2023 年 1 月、2 月回升到 3.7 万和约 6 万，Lane Wagner 认为前期工作“paid off”，但这是时间上的相关，没有对照。Lane Wagner 说“游戏化主要用来激励”是“half truth”，他们更看重它能塑造学习习惯，没有给出数据。[节目页与文字稿](https://castro.fm/episode/3PpGRs)
- State of Learning to Code 2024（一手数据）：Python 入门课流失最高的是第 7–9 章（比较运算、循环、列表），Go 课是第 4、5、8 章（结构体、接口、切片）；作者提醒放弃不等于难度。课时重置次数占成功提交的 11.7%，远高于作者预期的 2–3%，重做不再给 XP；语音朗读只有约 1.4% 的使用率。难度分按尝试次数 0.4、看答案 0.4、AI 对话 0.2 加权，2026 年 10 月起难度分直接显示在课时页上。[报告](https://www.boot.dev/blog/education/state-of-learning-to-code-2024)、[2026 年 10 月](https://www.boot.dev/blog/news/bootdev-beat-2026-10)
- 二手：Indie Hackers 的转述称 Boot.dev 做成 RPG 是为了解决在线课程不到 10% 的完课率，团队 13 人、年经常性收入 1000 万美元。这些数字没有找到一手出处。[转述](https://0-to-traction.com/articles/indiehackers.com/b1jeom0xsuvu4eivpfdf)（本次抓取超时，内容来自搜索摘要）

### 开源部分

- [bootdotdev/bootdev](https://github.com/bootdotdev/bootdev)：CLI，Go 编写，MIT。检查逻辑在 `checks/`（cli、http、jq），课时数据结构在 `client/lessons.go`。
- [bootdotdev/curriculum](https://github.com/bootdotdev/curriculum)：只有路径路线图，课时内容不开源。

## 其他平台

### CodeCrafters

- 流程：选语言后生成起始仓库，README 写明怎样过第一阶段；第一阶段的解法已写在代码里并被注释，取消注释后 `git push` 即可。之后每阶段的说明按所选语言定制，测试结果直接出现在 push 的终端输出里。[挑战机制](https://docs.codecrafters.io/challenges/how-challenges-work)、[起始代码规范](https://docs.codecrafters.io/contributors/adding-language-support/starter-code.md)
- 阶段说明的结构是 Hook（一句话说本阶段做什么）、Explanation、Tests（测试怎样启动程序、按什么顺序发什么、期望什么输出）、Notes（范围和下一阶段预告）。[写作规范](https://docs.codecrafters.io/contributors/authoring-challenges/writing-stage-instructions.md)
- 难度规则：前两三个阶段熟手 5–10 分钟内完成，“If you can split a Medium stage into 3 Easy stages, do it”。[阶段规划](https://docs.codecrafters.io/contributors/authoring-challenges/planning-your-challenge.md)
- Build your own Claude Code（beta）：基础 6 阶段（与模型通信、声明 read 工具、执行 read、agent loop、write、bash），扩展有 Skills 7 阶段和 LSP 5 阶段。测试时平台注入 `OPENROUTER_API_KEY`、`OPENROUTER_BASE_URL`、`OPENROUTER_MODEL`（固定 Claude Haiku），学习者不需要自己的 Key 就能过所有阶段；本地运行则要自备 Key。第 4 阶段先说上一阶段的局限再引出循环。FAQ 写“don't expect this to be a follow-along tutorial”。[仓库](https://github.com/codecrafters-io/build-your-own-claude-code)、[课程页](https://app.codecrafters.io/courses/claude-code/overview)
- 代码量：整个仓库都是学习者自己写的，平台不隐藏脚手架，靠阶段切小控制复杂度。

### Total TypeScript

- 每个练习是一对文件：`*.problem.ts` 是有类型错误的代码加 vitest 测试，`*.solution.ts` 是解法，有的题给两三种解法。README 写“you'll be asked to try to find a solution”，查 TypeScript 文档、试、测试通过即成功，然后看解法比较“better or worse than mine”。官网描述为“problematic code and a concise explanation of what needs to be done”。[仓库](https://github.com/total-typescript/beginners-typescript-tutorial)、[官网](https://www.totaltypescript.com/)
- 第一题全文只有一个没有参数类型的 `addTwoNumbers` 和一个测试。打开文件就能看到红线，问题不需要文字描述。
- 作者没有公开关于练习设计的文章；本次没有核实 AI Hero 的课程格式，官网和 llms.txt 都没列出练习结构。

### Execute Program

- 上一轮调研已记录“写出求值结果再由真实解释器判定”的机制。补充创始人 Gary Bernhardt 的一手说法：每个代码示例都用 Cypress 单独测试，确保不会上线错的示例；做在线课是因为“learning about it through passive media is inherently a mismatch”；动机来自“第二天回来复习”的满足感；React 这类视觉输出很难用“输入结果”的方式教，他没找到先例。[Ship It #62 文字稿](https://raw.githubusercontent.com/thechangelog/transcripts/master/shipit/ship-it-62.md)
- 和 Agent Lab 最相关的一点：所有提问都必须可执行、可判定，没有“说说你的理解”这种题。[Andy Matuschak 笔记](https://notes.andymatuschak.org/zYCRKm7HujiD6CNtcC9gnmk)

### Exercism

- 概念练习的 `instructions.md` 分两段：故事段“should generally contain no code samples”，任务段每条以编号标题开头，只写做什么。练习要以故事命名，不能叫“Booleans”。`introduction.md` 只给“just enough context to figure out the solution themselves”。提示不直接给答案，而是指向讲解答案的资料。参考解法（exemplar）只给导师看，学习者看不到。[规范](https://exercism.org/docs/building/tracks/concept-exercises)
- 每个练习还有 `design.md` 记录目标和不做的内容，用来防止练习越改越复杂。这对 Agent Lab 108 课的长期维护有参考价值。

### Codecademy

- 官方课程仓库里的模板显示，一个练习是“Narrative + Instructions”：叙述以场景开头（“Let's say we want to build a small app…”），接着讲概念、贴示例代码、解释每一行，最后是三个编号检查点，每个附提示。这是“先讲后练”的典型结构，和 Agent Lab 现在的写法很像。[模板](https://github.com/Codecademy-Curriculum/MinimalAPI/blob/main/lessons/narrative-and-checkpoints/narrative-and-checkpoints-template.md)
- 作者检查清单要求每个检查点用几种常见错误代码测一遍，确认会失败且报错信息有用。[检查清单](https://github.com/Codecademy-Curriculum/MinimalAPI/blob/main/docs/author-checklist.md)
- 求助入口 Get Unstuck 里有概念复习、答案、和答案并排对比、FAQ。[帮助中心](https://help.codecademy.com/hc/en-us/articles/1260803449210-Updates-to-our-Learning-Environment)

### freeCodeCamp（新版全栈课程）

- 内容分五类：讲座（短视频或文字加选择题）、工作坊（逐步引导的项目）、实验（只给空白编辑器和测试）、复习页、测验，最后是毕业项目和监考考试。[2025 课程更新](https://www.freecodecamp.org/news/christmas-2025-freecodecamp-curriculum-updates)
- 工作坊每步 120 秒内可完成、只教一个概念，代码里用 `--fcc-editable-region--` 标出唯一可改的区域。工作坊之后接实验，同一技能先扶后放。[贡献指南](https://feature-starlight-to-nimbus-contribute.freecodecamp.workers.dev/how-to-work-on-coding-challenges/)
- 2025 年 3 月论坛反馈：学习者认可复习、测验和实验，批评连续 23 节无障碍讲座、编辑不够细。[论坛](https://forum.freecodecamp.org/t/feedback-re-the-new-curriculum/740777)

### Scrimba

- 上一轮已记录录屏回放和 Explainer。补充：挑战点在时间轴上有图标标记，播放到时自动暂停进入交互模式；免费用户总共 10 个挑战名额，只有写了代码并保存才算用掉一个。[帮助中心](https://scrimba.helpscoutdocs.com/article/69-what-are-free-challenges-for-free-users)
- 没有找到 Scrimba 的完课率或留存数据；常被引用的“95% 学习者更喜欢 scrim”只见于二手评测。

### Hyperskill（原 JetBrains Academy）

- 课程由知识点和项目组成。项目分阶段，每个阶段列出所需知识点，每个知识点是“理论 + 代码题 + 选择题”；同一知识点被多个项目需要时只学一次，已会的可做一道题跳过。知识图谱是知识点之间的有向依赖图。项目在免费版不可用。[入门](https://support.hyperskill.org/hc/en-us/articles/8770808176404-Getting-started-with-Hyperskill)、[学习计划](https://support.hyperskill.org/hc/en-us/articles/4407035732500-My-study-plan-and-how-should-I-use-it)、[知识图谱](https://support.hyperskill.org/hc/en-us/articles/4406586984468-Knowledge-map-and-what-it-is-for)
- 游戏化有每日一题、连续天数、每日重置的生命值和宝石；Trustpilot 上有用户抱怨生命值用完当天就学不下去（二手）。[指南](https://hyperskill.org/guide)
- 一篇 2024 年布拉格经济大学硕士论文用平台数据研究注册首日流失，问卷中 74.3% 的受访者说难题让他们更有动力（问卷样本，非实验）。[论文记录](https://vskp.vse.cz/english/94270)

### DataCamp

- 视频后紧跟编码练习。练习由语境、不超过 5 条指令、提示、样例代码、答案、成功信息和提交正确性测试组成；提示应帮学习者走到一半，测试失败只报第一处错误。旧版公开仓库显示视频练习 50 XP、编码练习 100 XP，看答案完成不得 XP。[作者帮助中心](https://instructor-support.datacamp.com/en/articles/2347523-coding-exercise-anatomy)、[datacamp R 包](https://rdrr.io/github/datacamp/datacamp/src/R/check.R)

### Educative

- 纯文字加浏览器内可运行的代码组件，没有视频；代码组件支持多文件、隐藏代码和只读代码，这是“只露出相关代码”的现成做法。付费档提供 AI 模拟面试。[作者指南](https://www.educative.io/courses/author-guide/gxQy88PwQEj)、[官网](https://www.educative.io/)

### 移动端微课：Mimo、Sololearn、Coddy

- 三家都还在运营，形态相近：几屏短讲解，配选择、填空、代码排序和小编程题，每题即时反馈，配连续天数、XP、排行榜。Coddy 免费版每通过一题消耗 1 点能量，失败的运行不消耗，提前看答案会少拿 XP；Sololearn 免费版用生命值，AI 助教 Kodie 只在最高档。[Coddy 帮助中心](https://coddy.tech/help/how-lessons-work)、[Sololearn 教学方法](https://www.sololearn.com/en/how-sololearn-teaches)、Mimo 只找到应用商店和二手评测
- 这类产品适合碎片时间记语法，和 Agent Lab 面向的“读懂并改一个工程”差得远。

### The Odin Project

- 每课固定为引言、本课要点、正文、作业（外部资源）、知识检查（自查问题，链接回正文段落）、附加资源。课程自己说是“aggregating the best content from across the internet”，页面内不运行代码，项目靠社区求助。[说明课](https://theodinproject.herokuapp.com/lessons/foundations-how-this-course-will-work)

### 中文平台

- 力扣学习计划：2023 年 4 月起改为题目一次全部解锁、自定进度，旧计划并入题单；后加入周排行榜、自选练习日的周计划和打卡日历。每日一题打卡给积分，满月有勋章，补卡最多 3 次且不计入连续天数。机制以刷题习惯为主，没有单课叙事。[学习计划改版](https://leetcode.cn/discuss/post/3449778/xin-xue-xi-ji-hua-zhu-li-chun-ji-bian-ch-7afh/)、[打卡规则](https://leetcode.cn/discuss/post/113009/)
- 蓝桥云课（含原实验楼）见上一轮调研；牛客、慕课网实战本次没有调研。

## 对 Agent Lab 的启发

### 现状里已经相近的部分

- 贯穿全程的业务助理，作用相当于 Boot.dev 的 Fantasy Quest 和 Textio，而且比游戏设定更贴近目标读者。
- 练习起点先运行、看轨迹，等于 Total TypeScript 的“先打开有问题的文件”。差别在于 Agent Lab 运行前已经告诉学习者问题是什么、怎么改。
- 脚手架说明（“网页沙箱、轨迹和 Adapters 接口已经提供，本课只改动 src/main.ts”）和 Boot.dev 项目课“We've set up X; now let's…”、freeCodeCamp 的可编辑区是同一个思路，可以保留。
- 意图条件就是一组“验收测试”，作用类似 CodeCrafters 的阶段测试；分层提示和 Exercism“提示指向资料、不给答案”一致。

### 课时开头

- 开场句只写目标和现象，不写做法。以 `first-model-request` 为例，现在的 `intro.summary` 写的是解法。可以改成让学习者先在沙箱里发那条华南销售记录，看到助理回的是“尚未接入模型，收到：……”，再问“轨迹里缺了哪一类事件”。答对之后才展开 `src/main.ts` 里 `localReply(input)` 那一行。做法（async、`adapters.model`、`max_output_tokens`）留到提示步和审阅步再出现。
- 只露出与故障相关的代码。Educative 的隐藏代码、freeCodeCamp 的可编辑区都说明“整个工程都在，但只聚焦一处”是成熟做法。Agent Lab 已有 `relatedFiles` 和锚点，开场可以默认只展开锚点所在的几行。
- 反转放在第二次运行。仍以本课为例：中间快照接通了模型但还没判空，学习者用空白输入再跑一次，轨迹里出现一次内容为空的 `model-request`，从而引出 `empty-input-guard`。这对应 CodeCrafters “上一步的局限成为下一步的开场”。需要先确认意图匹配器在只命中部分条件时，能稳定落到这样一个中间快照。
- 这些平台的开场白都很平淡，不需要写成故事。把故障做成学习者自己触发、自己看见的事件，比在文案里描述事故更可靠。

### 观察、提示、审阅、验收

- 观察：在“运行”和“看结果”之间加一个能判定的预测（例如“会出现几次 model-request”），用轨迹判对错。依据见上一轮调研的 Execute Program 和本文 PRIMM 研究（预测、运行、探究、修改、创作；493 名中学生，后测显著优于对照组）。[PRIMM 论文](https://qmro.qmul.ac.uk/xmlui/bitstream/handle/123456789/61000/Waite%20Teachers'%20Experiences%20of%20using%202019%20Published.pdf?sequence=2)
- 提示：学习者写的是开发提示词而不是代码，这是 Agent Lab 和所有平台最大的区别。可以照搬的是 Exercism 的规则：任务只说做什么，提示指向概念而不是给出参考提示词。完成前看参考提示词的次数可以记录下来，参照 Boot.dev，但不扣分。
- 审阅：Total TypeScript 的“和我的解法比较”可以放在验收之后，展示参考提示词和学习者提示词的差异，而不是在审阅前就给。
- 验收：Codecademy 要求用常见错误测每个检查点，Agent Lab 可以为每条意图条件准备几条“看似对、实际漏了一条”的提示词做回归，保证部分命中时的反馈有用。
- 节奏：freeCodeCamp 每步 2 分钟、CodeCrafters 首阶段 5–10 分钟。Agent Lab 每课约 10 分钟，一课包含三条意图条件时，可以考虑拆成两次运行来回，而不是一次写完。

### 路径层面

- 阶段末尾放一个“自己定目标”的课时，参照 Boot.dev 的 Personal Project 和 freeCodeCamp 的实验：给一个业务需求和验收检查，不给逐步引导。
- 课时难度分可以借鉴 Boot.dev 的加权方式（运行次数、看提示次数、看参考的次数），先在本地收集，用来找流失点。
- 持续动力优先靠“工程在变强”的可见感：每阶段结束时，用同一组输入对比阶段开始和结束时助理的回答与轨迹。

### 不建议照搬的

- 宝箱、宝石、联赛、社区 Boss、音效：Boot.dev 自己也承认这些会被刷，而且主要作用是让人回来，不解决“这一课没意思”。面向工程师的严肃课程用这些容易显得幼稚，上一轮调研也记录了有用户写样式表把它们隐藏。
- 生命值和能量限制（Hyperskill、Sololearn、Coddy）：拿付费墙限制练习次数，和“鼓励多跑几次”的目标冲突。
- 速度奖励、选择题刷分：Boot.dev 已证明会扭曲行为。
- 默认接真实模型：Boot.dev AI Agent 课和 CodeCrafters Claude Code 挑战都用真实模型，后者由平台在测试时注入 Key。这可以作为 E0 选修课“接真实供应商”时的参照，但不改变主线默认用模拟模型的决定（ADR 0003、0009）。
- 奇幻 RPG 叙事：和业务助理场景冲突，现有业务数据已经足够提供语境。

## 未核实与局限

- 没有登录 Boot.dev、CodeCrafters、Codecademy、Hyperskill、DataCamp，单课流程来自公开课时页、作者规范和开源仓库，登录后的界面细节可能不同。Boot.dev 课时页未登录时看不到编辑器和按钮。
- Boot.dev 的“salvage”没有找到；“出售道具换宝石”只见于 2024 年 5 月的计划列表。角色称号表来自旧版说明的转载，Archmage 来自用户博客；成就分七类来自 Class Central 评测。
- Boot.dev 的完课率、留存率没有一手数据；13 人、1000 万美元年收入等来自转述，Indie Hackers 原帖抓取超时。播客里的月完成课时数变化是时间相关，不能说明哪项改动起了作用。
- 所有平台都没有公布“叙事包装”或“故障开头”对兴趣的对照数据。productive failure 元分析测的是概念理解和迁移，有后续研究指出对程序性知识没有显著差异；PRIMM 研究对象是 11–14 岁学生，且只读到摘要层面的 p 值。
- Duolingo 不是编程平台，引用其连续天数实验只作为游戏化效果量级的参照。
- Matt Pocock 没有关于练习设计的一手文章；AI Hero 的课程格式没有核实。Scrimba 的挑战机制部分来自帮助中心，完课数据未找到。
- Mimo 只找到应用商店和二手评测；Educative 价格和课程数各来源不一，未写入。
- Frontend Masters、Zero to Mastery、牛客、慕课网实战本次没有调研：前两者以视频为主，与本文关心的交互单课关系不大，判断依据是常识，未核实。
- 本文没有在 Agent Lab 中验证任何建议，例如意图匹配器能否稳定落到“接了模型但没判空”的中间快照。
