# 07: 108 课对话化脚本数据模型与内容改造规范

Type: grilling
Status: resolved
Blocked by: 02, 03
Parent: [对话式构建 Agent：UI、交互与课程体验重设计](../map.md)

## Question

依据 [02: 开发提示词交互机制与模拟编码助手对话模型](02-mock-coding-conversation-mechanics.md) 与 [03: 代码演进审阅、沙箱运行与跨课学习状态规则](03-code-review-sandbox-and-progression.md) 确定的对话和状态模型，现有 108 课（S1–S10 主线 + E0 选修）虽已具备每课 `starter` 与 `reference` 多文件源码快照、默认业务输入、模拟场景与行为检查器，但 `ProjectLesson` 数据结构与正文仍围绕「手动打开某文件修改代码」组织。如何定义对话化课程的数据契约与内容改写标准？需要敲定：

1. **课时对话数据契约（Schema）**：在 `ProjectLesson` 中如何结构化声明每课的对话步骤、推荐/候选**开发提示词**、输入匹配或引导规则、**模拟编码助手**回复结构、关联文件 Diff / 重点代码行解读锚点，以及多轮对话中间源码快照（若有）？如何保证所有课时的快照与锚点都能通过静态脚本（类似现有 `pnpm check:projects`）自动校验无断链？
2. **四类课时的教学编排模板与文案规范**：常规能力增量课、阶段挑战课（原需独立综合迁移）、故障排查/抗注入课、E0 真实模型配置选修课，在对话式流程下各自遵循怎样的叙事结构（遵守 `AGENTS.md`「先运行和观察，再拆解和实现」与 `humanizer` 自然表达要求）？

## Answer

已通过两轮访谈（结合仓内 110 条 `ProjectLesson` 实盘核查与 `GLOSSARY.md` 领域建模）敲定对话化课程的数据契约、静态门禁与四类课时改写规范：

### 1. 仓内基线校准与版本兼容边界

- **课时全集口径**：`src/lib/project-course/lessons.ts` 实际包含 **110 条** `ProjectLesson`（`S1–S10` 主线必修 **108 课** + `E0` 选修 **2 课** `configure-openai` / `configure-deepseek`）。其中 **95 课**存在源码推进 Diff，**15 课** `starter.files` 与 `reference.files` 相同（含 2 节 `E0`、`model-failure-evidence`、`S7/S8` 5 节沙箱与抗注入边界课、`S9` 3 节评测回放/评分/对比课、`S10` 4 节毕业契约/故障/独立包交付/演示课）。
- **单一深模块接缝（移除 `GuideBlock[]`）**：从 `ProjectLesson` 中彻底移除手写时代遗留的 `blocks: GuideBlock[]`，统一替换为 `conversation: LessonConversation`（64 节历史归档课使用独立的 `src/lib/course/`，不受影响）。文件 Diff 不在课程数据中重复手写，统一由运行时对 `ProjectSource` 实时执行 `diff@9` 计算；`src/lib/project-course/knowledge-map.ts` 改为从 `conversation` 声明的代码锚点自动派生知识点源码定位。
- **源码摘要冻结与对话版本隔离**：既有的 `starter`、`reference`（含 `id`、`version`、`files` 摘要）与行为检查器 `checksVersion` 默认保持冻结，保障现有 16 个阶段 `accept:*` 脚本与跨刷新恢复兼容；两轮课新增的**初版快照**（已补入 [GLOSSARY.md](../../../GLOSSARY.md)）统一命名为 `<reference.version>-initial` 独立 `ProjectSource`。对话化改写统一递增 `lesson.version`，IndexedDB 持久化的课内对话阶段绑定 `lessonVersion`（版本变更时平滑重置本课对话态，且只要 `checksVersion` 未变，历史 `已通过验收` 徽章保留）。

### 2. `LessonConversation` 核心数据契约（TypeScript Schema）

```ts
export type SnapshotTarget = 'starter' | 'intermediate' | 'reference';

/** 唯一代码片段寻址：禁止手写绝对行号，加载与审计时在目标快照中强制精确唯一匹配并解析起止行 */
export interface CodeAnchor {
  target: SnapshotTarget;
  file: string;
  snippet: string;
  endSnippet?: string;
}

/** 控制台联动快捷动作：供模拟编码助手回复末尾按钮一键触发右舱操作 */
export type VerificationAction =
  | { kind: 'run-sandbox'; label: string; input?: string; scenarioId?: string }
  | { kind: 'switch-scenario'; label: string; scenarioId: string }
  | { kind: 'run-checks'; label: string }
  | { kind: 'open-ledger'; label: string; tab: 'reports' | 'tasks' | 'sessions' | 'preferences' }
  | { kind: 'run-eval'; label: string; baseline?: 'evaluation-baseline' | 'starter' | 'stage-reference' };

/** 首屏导学与前置观察卡 */
export interface LessonIntro {
  /** 1～2 句点明本课要打通的业务助理能力或边界 */
  summary: string;
  /** 明确交代哪些脚手架/契约已提供、本课只改何处、后续哪一课展开（落实 AGENTS.md 规则） */
  scaffoldNotice: {
    text: string;
    anchors?: CodeAnchor[];
  };
  /** 首步软引导观察卡（不硬锁底部输入框） */
  observe: {
    prompt: string;
    expectedPhenomenon: string;
    presetScenarioId?: string;
    anchor?: CodeAnchor;
  };
  /** 最多 1～2 条可折叠原理辨析或模拟边界问答（承接原 details 块） */
  notes?: { title: string; body: string }[];
}

/** 纯数据意图要素：归一化匹配 + 统一否定词守卫（紧邻“不/不用/无需/跳过/别”不计命中，allowNegated 除外） */
export interface IntentCriterion {
  id: string;
  /** 输入坞状态胶囊短标签（如“空输入前置拦截”） */
  label: string;
  /** 缺项时结对工程师口吻的补充提示 */
  hint: string;
  /** 小写与标点归一化后的同义词或轻量顺序共现模式（如 "input.*trim"） */
  anyOf: string[];
  /** 当要素本身表达拦截/禁止语义（如“非法参数不执行工具”）时设为 true */
  allowNegated?: boolean;
}

/** 模拟编码助手四段式紧凑回复（变更文件徽章由快照对比自动派生） */
export interface AssistantTurn {
  /** 第一段：一句话确认本次落地的工程接缝或诊断结论 */
  intentSummary: string;
  /** 第三段：1～3 条行级点拨（区分程序校验与模型职责，可选附模拟边界说明） */
  callouts: {
    anchor: CodeAnchor;
    text: string;
    simulationNote?: string;
  }[];
  /** 第四段：下一步验证动作引导 */
  nextAction: VerificationAction;
}

interface ConversationBase {
  intro: LessonIntro;
  /** 右舱文件树“本课关联”只读文件（1～3 个）；“本课变更”由快照 Diff 自动派生，其余归入“累计工程模块” */
  relatedFiles?: string[];
  /** guided 默认常显要素胶囊；challenge（阶段挑战/S10）初始折叠要素名，首轮缺项或点开提示后再展开 */
  promptScaffold: 'guided' | 'challenge';
}

/** 拓扑 1：单轮能力增量课（约 70～77 课，starter !== reference） */
export interface SingleRoundConversation extends ConversationBase {
  mode: 'single-round';
  criteria: [IntentCriterion, IntentCriterion, ...IntentCriterion[]];
  referencePrompt: string;
  assistant: AssistantTurn;
}

/** 拓扑 2：两轮边界踩坑加固课（精选约 18～25 课，starter !== intermediate !== reference） */
export interface TwoRoundConversation extends ConversationBase {
  mode: 'two-round';
  /** 初版快照：通过 TS 严格类型检查、正常输入可跑，但在故障场景或验收下必现 Red */
  intermediate: ProjectSource;
  round1: {
    baseCriteria: [IntentCriterion, ...IntentCriterion[]];
    /** 仅满足基础目标、遗漏边界约束的直觉提示词样例（供静态自测断言命中初版分支） */
    partialPrompt: string;
    intermediateAssistant: AssistantTurn;
  };
  round2: {
    boundaryCriteria: [IntentCriterion, ...IntentCriterion[]];
    /** 第二轮补齐边界约束的推荐开发提示词 */
    referencePrompt: string;
    /** 首轮一步写全全部基础+边界要素的标准提示词（直达 reference，不强塞初版快照） */
    fullReferencePrompt: string;
    /** 经初版踩坑后第二轮生成的回复 */
    finalAssistant: AssistantTurn;
    /** 首轮一步写全时的补充说明（点明若漏掉该边界原本会触发何种故障） */
    fastForwardNote: string;
  };
}

/** 拓扑 3：无源码变更的实验观察与工程诊断课（固定覆盖 15 节 starter === reference 课时） */
export interface DiagnosticConversation extends ConversationBase {
  mode: 'diagnostic';
  rounds: [DiagnosticRound, ...(DiagnosticRound)[]];
  /** 仅 S10 独立包本地启停恢复课使用：收纳本地终端复验步骤，不在只读网页端伪造改码任务 */
  localDeliveryChecklist?: string[];
}

export interface DiagnosticRound {
  question: string;
  criteria: [IntentCriterion, IntentCriterion, ...IntentCriterion[]];
  referencePrompt: string;
  assistant: AssistantTurn;
}

export type LessonConversation =
  | SingleRoundConversation
  | TwoRoundConversation
  | DiagnosticConversation;
```

### 3. 静态无断链校验与自动化审计门禁

在 `pnpm check:projects`（`scripts/check-project-types.ts`）与课程审计测试中建立六项硬门禁，任一违例直接阻断测试与构建：

1. **全快照编译与版本唯一性**：遍历全部 110 课的 `starter`、`intermediate`（`two-round` 课）与 `reference` 执行 TypeScript 严格类型检查与 QuickJS 打包解析，校验 `(project.id, project.version)` 全局零冲突。
2. **代码锚点与关联文件零断链**：所有 `CodeAnchor` 目标文件及 `relatedFiles` 必须存在于对应 `ProjectSource.files`；`snippet`（及 `endSnippet`）在目标文件内必须**精确命中唯一一处**，重复或缺失立即报错。
3. **拓扑与源码 Diff 极性一致**：`single-round` 与 `two-round` 强制 `starter`、`intermediate`、`reference` 两两 `sourceDigest` 不同且变更文件 Diff 非空；`diagnostic` 强制 `starter` 与 `reference` 的 `sourceDigest` 完全一致。原要求“在浏览器临时手改样本或无镜像数据源再恢复”的 `diagnostic` 课时（如 `evaluation-replay`、`graduate-under-failure`），改由宿主模拟场景胶囊或评测面板只读对照开关提供实验条件。
4. **`Red → Green` 验收极性核验**：除 2 节 `E0` 选修课（沿用上一课已通过的工程底座）外，其余课时的 `starter` 与 `intermediate` 在 `runGuideChecks` 下必须至少有一项检查为 `Red`，`reference` 必须 100% 全绿（`Green`）。
5. **意图匹配规则自测**：对每课自动执行确定性匹配断言——空白输入与无关短句命中数为 0；`referencePrompt` 与 `fullReferencePrompt` 100% 命中对应轮次全部要素；`two-round` 的 `partialPrompt` 100% 命中 `baseCriteria` 且 0 命中 `boundaryCriteria`；带否定前缀的反例（`allowNegated` 除外）不误判命中。
6. **历史残留词与 AI 套话静态扫描**：扫描全部 110 课文本字段，硬性拦截两类禁用模式：① 旧双工作区与手动改码指令（`工程检查点`、`代码检查点`、`个人工程`、`我的工程`、`本课示例`、`草稿保存`、`补入本课提供的文件`、`不用参考 main 覆盖`、`阅读标记由你自己决定`）；② 破折号连接符（`——`、` -- `）与典型 Chatbot 寒暄套话（`好问题`、`太棒了`、`你完全正确`、`希望这对你有帮助`、`接下来让我们`）。

### 4. 四类课时的教学编排模板与 `humanizer` 声线规范

所有课时统一遵守 `AGENTS.md`「先运行和观察，再拆解和实现」，按题型执行分级编排：

| 课时题型 | 覆盖规模与模式 | 叙事编排与提示支架规则 |
| --- | --- | --- |
| **常规能力增量课** | 约 70～77 课，`single-round` + `promptScaffold: 'guided'` | ① `intro.observe` 引导运行起点观察缺口 → ② `scaffoldNotice` 标明已就绪契约/适配器与本课唯一修改面 → ③ 输入坞常显 2～3 个要素胶囊，发送**开发提示词**生成 Diff → ④ 助手给出行级点拨与模拟边界说明，引导运行验收套件变绿。 |
| **故障排查 / 抗注入与关键边界课** | 有源码改动的边界课（约 10～14 课）用 `two-round`；无源码改动的 8 节边界证据课用 `diagnostic` | **`two-round`**：首轮基础提示词生成**初版快照**跑通正常输入 → 助手引导切换故障/攻击场景胶囊跑出真实越界轨迹或红灯证据 → 二轮追问收紧程序校验（首轮写全则诚实直达 `reference` 并在 `fastForwardNote` 点明风险）。**`diagnostic`**：引导切换多组故障场景对比错误码、调用次数与拒绝回执 → 学习者提交处置判断 → 助手锚定只读源码收束「程序校验 vs 模型职责」。 |
| **阶段挑战课与 S10 毕业综合课** | 有源码变更的挑战课（约 8～11 课）用 `two-round` 或 `single-round`；S10 无源码变更的 4 课用 `diagnostic`；统一设 `promptScaffold: 'challenge'` | 输入坞初始折叠具体要素名称（仅提示需独立拟定的工程约束项数），要求学习者先从挑战起点的故意回归、攻击材料或新数据集中定位问题并独立撰写提示词；首轮提交缺项、主动点开「提示思路」或连续 2 次缺项触发保底时再展开要素胶囊与推荐提示词，兼顾迁移挑战张力与防卡死保底。S10 本地重启恢复实操统一收进 `localDeliveryChecklist`。 |
| **E0 真实模型配置选修课** | 2 课（`configure-openai`、`configure-deepseek`），`diagnostic` + `optional: true` | 首屏标明「选修可跳过 · 不阻塞后续主线 · 验收固定走模拟零扣费」；先在模拟模式下核对 `src/model.ts` 适配边界，有 Key 学习者可在顶栏环境弹窗填入会话级临时 Key 观察真实流式回执与用量字段，无 Key 学习者基于模拟轨迹完成供应商适配与错误回退边界问答即可通过。 |

**三角色 `humanizer` 文案声线准则**：
- **导学与观察文案**：采用平实克制的技术说明语体，删去铺垫式开场白、伪对比句式（“不是 X，而是 Y”）、凑数三联排比与段尾拔高口号；金额单位（分）、记录标识（如 `row-01`、`s5`）、上限数值与模拟边界必须精准保留。
- **参考开发提示词（`referencePrompt` / `partialPrompt`）**：采用工程师对编码助手下达任务的自然第一人称指令（1～2 句点明目标模块、输入输出契约与异常守卫），不写客套寒暄，也不把测试样例字面量写成硬编码常量。
- **模拟编码助手回复**：采用结对工程师交接语体，首句直陈已落地的工程边界或待补齐的故障风险，零寒暄夸奖；行级点拨紧扣代码片段说明「哪一步由程序确定性拦截，哪一步交由模型生成」。
