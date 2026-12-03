import type { ProjectLesson } from './guide';
import {
  analysisRepairStarter,
  analysisEvidenceProject,
  analysisPatchInitialProject,
  analysisPatchProject,
  analysisRepairProject,
  analysisRepairChallengeStarter,
} from './analysis-repair-projects';

const fact = {
  kind: 'regions',
  status: 'found',
  amountCents: 120000,
  rowCount: 1,
  quantity: 12,
  rowIds: ['s5'],
  groups: [{ region: '华东', amountCents: 120000, rowCount: 1, quantity: 12, rowIds: ['s5'] }],
  filters: { month: '2026-10', region: '华东', channel: 'online' },
  dataset: 'course-sales-v1',
  unit: '分',
};
const repaired = {
  answer: '修复片段已实际运行，当前数据与既定回归样例通过独立核对；首次错误仍保留。',
  facts: [fact],
  errors: [{ callId: 'initial-analysis', code: 'analysis_validation' }],
};
const unfinished = {
  answer: '修复未通过，保留失败证据与未完成目标。',
  facts: [],
  errors: [
    { callId: 'initial-analysis', code: 'analysis_validation' },
    { callId: 'repair-analysis', code: 'repair_not_ready' },
  ],
};
const common = {
  stage: 'S8',
  version: '3',
  checksVersion: '2',
  status: 'published' as const,
  mcp: true,
  mcpHttp: true,
  streaming: true,
  input: '分析2026-10华东线上销售额并修复错误',
  sampleOutput: repaired,
  sampleResult: repaired,
};

export const analysisRepairLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'analysis-repair-evidence',
    title: '从真实错误建立修复目标',
    order: 1100,
    check: 'repair-evidence',
    starter: analysisRepairStarter,
    reference: analysisEvidenceProject,
    sampleOutput: unfinished,
    sampleResult: unfinished,
    prerequisites: ['完成「完成受限销售分析挑战」，能独立核对当前产物并定位 analysis.ts 的不可变片段'],
    legacyTopics: ['4.1', '4.7', '4.10', '12.1', '12.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-repair-tool.ts', 'src/analysis-repair-contract.ts', 'src/query-outcome.ts'],
      intro: {
        summary: '本课把受限分析的失败证据接进原有工具循环，让程序回传安全错误分类、源码摘要和独立期望值，并在报告与任务入口识别已核实的修复结果。',
        scaffoldNotice: {
          text: '练习起点已提供 analysis-repair-contract、analysis-repair-tool、analysis-run、analysis-regressions 与 query-outcome 五个模块，以及尚未实现的 analysis-patch（暂抛 repair_not_ready）和仅核对当前数据的 analysis-review。本课只修改 src/queries.ts、src/agent.ts、src/prompt.ts、src/report.ts 与 src/task-progress.ts；补丁应用和回归样例核对在后两课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/analysis-repair-tool.ts',
              snippet: 'pending.set(captured.execution.snapshot.id,{captured,filters:parsed.filters});',
            },
            {
              target: 'starter',
              file: 'src/query-outcome.ts',
              snippet: 'export function querySucceeded(value:unknown,items:unknown[]):value is Answer {',
              endSnippet: 'return unresolvedQueryErrors(parsed.data.errors,items).length===0;',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，观察 analyze_sales 仍走旧的 analysis-tool，失败回执尚未携带 repair 修复目标，也未注册 repair_analysis。',
          expectedPhenomenon: '默认模拟故意把记录条数当成商品件数，起点只返回 analysis_validation，不会生成带 analysisId、baseDigest 与 goal 的修复上下文，也无法推进 repair_analysis。',
          anchor: {
            target: 'starter',
            file: 'src/queries.ts',
            snippet: "import { registerAnalysis } from './analysis-tool';",
          },
        },
        notes: [
          {
            title: 'pending Map 和历史记忆、任务检查点有什么区别？',
            body: 'pending Map 只存活于单次运行内存，保存本次真实分析代码、原数据请求与摘要。发给模型的错误只包含类型、字段、原片段位置和允许的目标事实，原始异常正文留在本地轨迹，不会写入长期记忆或任务检查点。',
          },
          {
            title: '为什么修复成功后仍要把首次错误留在 errors 里？',
            body: '首次分析失败是真实发生过的执行事实，留在 errors 供审计追溯。querySucceeded 会核对同一轮中是否存在经过验证的修复来源，只放行已修复目标，避免靠清空 errors 或只看 facts 非空放行。',
          },
        ],
      },
      criteria: [
        {
          id: 'wire-repair-tool-and-dispatch',
          label: '接入修复工具注册与分发',
          hint: '在 src/queries.ts 改用 analysis-repair-tool 的 registerAnalysis 并在 local 与 MCP 两个分支加入 repairTool；在 src/agent.ts 改用 repairTools 与 analysis-repair-tool 的 dispatch。',
          anyOf: ['repairtool', 'analysis-repair-tool', 'repair_analysis', 'queries.ts.*agent.ts', 'dispatch'],
        },
        {
          id: 'update-prompt-repair-rules',
          label: '在提示词中约定修复与首错保留',
          hint: '更新 src/prompt.ts，要求收到可修复分析错误后按原 analysisId 与 baseDigest 调用 repair_analysis，保留首错在 errors 中，只把新工具回执确认的事实写入 facts。',
          anyOf: ['prompt.ts', 'analysisid', 'basedigest', '保留.*错误', '原错误'],
        },
        {
          id: 'wire-query-succeeded',
          label: '报告与任务入口改用 querySucceeded',
          hint: '在 src/report.ts 和 src/task-progress.ts 通过 onTurn 收集本轮记录，改用 querySucceeded 判定查询是否完成，同时保留报告入口原有的 options.onTurn 回调。',
          anyOf: ['querysucceeded', 'onturn', 'report.ts.*task-progress.ts', '报告.*任务'],
        },
      ],
      referencePrompt: '把 src/queries.ts 的 registerAnalysis 切到 analysis-repair-tool，并在 local 和 MCP 两个分支加入 repairTool；把 src/agent.ts 切到 analysis-repair-contract 的 repairTools 与 analysis-repair-tool 的 dispatch；在 src/prompt.ts 补充用原 analysisId 和 baseDigest 调用 repair_analysis 且保留原错误在 errors 的规则；在 src/report.ts 和 src/task-progress.ts 用 onTurn 捕获完整轮并改用 querySucceeded 判定完成。',
      assistant: {
        intentSummary: '已将修复工具注册、分发、提示词约束和基于 querySucceeded 的完成判定全部接通，首次错误保留在 errors 供追溯。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/queries.ts',
              snippet: 'return run(adapters, [...salesTools, analysisTool, repairTool]);',
            },
            text: 'local 与 MCP 两个分支同时暴露 repairTool，并复用 analysis-repair-tool 的 registerAnalysis，保持既有查询描述与输入守卫不变。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/agent.ts',
              snippet: "import { repairTools as salesTools } from './analysis-repair-contract';",
              endSnippet: "import { dispatch } from './analysis-repair-tool';",
            },
            text: 'Agent 主循环无需改写，只需把工具声明和 dispatch 切到修复版本，即可按原 call_id 配对回传修复结果。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/report.ts',
              snippet: 'const result = await answerQuestion(question, adapters, instructions, {...options,onTurn:items=>{completed=items;options?.onTurn?.(items);}});',
              endSnippet: 'if (!querySucceeded(result,completed)) {',
            },
            text: '报告和任务入口通过 onTurn 获取同轮轨迹再交给 querySucceeded 核对，只有经程序验证的修复才能继续生成报告或推进任务。',
            simulationNote: '本课中 applyAnalysisPatch 暂抛 repair_not_ready，验证未实现补丁时不会把模型口头建议当作已修复。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对首错证据与未就绪补丁拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'analysis-repair-patch',
    title: '只应用绑定原片段的一处补丁',
    order: 1110,
    check: 'repair-patch',
    starter: analysisEvidenceProject,
    reference: analysisPatchProject,
    prerequisites: ['完成「从真实错误建立修复目标」，能找到首错、analysisId、baseDigest 与修复工具请求'],
    legacyTopics: ['12.2', '12.3', '12.4', '12.11'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-repair-contract.ts', 'src/analysis-repair-tool.ts'],
      intermediate: analysisPatchInitialProject,
      intro: {
        summary: '本课在 src/analysis-patch.ts 实现 applyAnalysisPatch，把修复范围严格限制在绑定原代码摘要的单行唯一匹配替换，拒绝越权或歧义补丁。',
        scaffoldNotice: {
          text: '练习起点已在 src/analysis-repair-contract.ts 定义 patchSchema（限制 target 为 analysis.ts，find 与 replace 各不超过 200 字符且禁用 LF、CR、U+2028、U+2029 行终止符），宿主也会按 analysisId 核对原代码摘要、数据与产物名。本课只修改 src/analysis-patch.ts；历史回归样例校验在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/analysis-repair-contract.ts',
              snippet: 'export const patchSchema = z.object({',
              endSnippet: '}).strict();',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，确认 applyAnalysisPatch 目前直接抛出 repair_not_ready，没有启动第二次受限分析。',
          expectedPhenomenon: '首次分析因件数错误失败后，repair_analysis 返回 repair_not_ready，轨迹中只出现 1 次 analysis-start。',
          anchor: {
            target: 'starter',
            file: 'src/analysis-patch.ts',
            snippet: "throw new Error('repair_not_ready');",
          },
        },
        notes: [
          {
            title: '限制单行且唯一匹配能保证修改绝对正确吗？',
            body: '单行和唯一匹配只限制了文本改动边界，确保补丁绑定到原片段的确定位置，不能证明逻辑语义正确。模型提出的一行改动依然可能算错其他输入，下一课会用回归样例继续拦截。',
          },
          {
            title: '修复后的代码会写回业务工程吗？',
            body: '不会。补丁只作用于本次分析的临时片段，原有工程文件保持不变；下一次任务仍从当前工程状态重新请求模型。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'validate-patch-digest-change',
            label: '解码补丁并核对摘要与非空改动',
            hint: '用 patchSchema.parse 解码参数，核对 patch.baseDigest === original.sourceDigest（否则抛 repair_stale_base），并拒绝 find === replace（抛 repair_no_change）。',
            anyOf: ['patchschema', 'basedigest', 'sourcedigest', 'repair_stale_base', 'repair_no_change', '无改动'],
          },
          {
            id: 'apply-single-slice-patch',
            label: '替换匹配片段并返回变更定位',
            hint: '在 original.code 中定位 patch.find，拼接替换后的 code 并返回行号、before 与 after。',
            anyOf: ['indexof', 'slice', '替换', '拼接', '行号', 'change'],
          },
        ],
        partialPrompt: '在 src/analysis-patch.ts 实现 applyAnalysisPatch：先用 patchSchema.parse 解码，检查 baseDigest 与 original.sourceDigest 一致（否则抛 repair_stale_base），拒绝 find 与 replace 相同的无改动补丁（抛 repair_no_change），再查找 patch.find 位置替换拼接新代码并返回行号、before 与 after。',
        intermediateAssistant: {
          intentSummary: '已在 src/analysis-patch.ts 落地补丁解码、摘要比对和片段替换，生成初版快照，但目前只检查了首次出现位置，未拦截多处匹配。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/analysis-patch.ts',
                snippet: "if (offset < 0) throw new Error('repair_ambiguous_target');",
              },
              text: '初版会在找不到片段时报错，但如果 patch.find 在原代码中出现两次及以上，仍会静默改掉第一处并启动第二次分析。',
              simulationNote: '请切到「目标不唯一」场景（repair-ambiguous）运行，观察歧义补丁如何绕过检查并触发多余的第二次分析。',
            },
            {
              anchor: {
                target: 'intermediate',
                file: 'src/analysis-patch.ts',
                snippet: "if (patch.baseDigest !== original.sourceDigest) throw new Error('repair_stale_base');",
                endSnippet: "if (patch.find === patch.replace) throw new Error('repair_no_change');",
              },
              text: '旧摘要与空修改已由程序在执行前直接拦截，不会把非法字段传给宿主分析器。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「目标不唯一」场景复现歧义补丁误应用',
            scenarioId: 'repair-ambiguous',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'enforce-unique-match',
            label: '校验目标片段仅出现一次',
            hint: '补充检查 original.code.indexOf(patch.find, offset + 1) >= 0，一旦存在第二次匹配即抛出 repair_ambiguous_target 拒绝应用。',
            anyOf: ['唯一', '出现一次', '多次匹配', '歧义', 'offset + 1', 'repair_ambiguous_target', '第二次'],
          },
        ],
        referencePrompt: '在 src/analysis-patch.ts 补上目标片段唯一性检查：用 original.code.indexOf(patch.find, offset + 1) >= 0 检测第二次出现，只要匹配不唯一就抛出 repair_ambiguous_target 拒绝应用。',
        fullReferencePrompt: '在 src/analysis-patch.ts 实现 applyAnalysisPatch：用 patchSchema.parse 解码，校验 baseDigest 等于 original.sourceDigest（否则抛 repair_stale_base），拒绝 find 等于 replace（抛 repair_no_change），确认 patch.find 在 original.code 中恰好只出现一次（不存在或出现多次均抛 repair_ambiguous_target），再只拼接该区间并返回行号与前后文本。',
        fastForwardNote: '首轮提示词已经同时写齐摘要绑定、非空改动和目标片段唯一性检查，这里直接生成完整参考实现。若漏掉第二次出现检测，repair-ambiguous 场景会误改首处匹配并启动不必要的第二次分析。',
        finalAssistant: {
          intentSummary: '已在 src/analysis-patch.ts 补齐目标片段唯一性校验，旧摘要、无改动与歧义补丁均在分析启动前被拦截。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/analysis-patch.ts',
                snippet: "if (offset < 0 || original.code.indexOf(patch.find, offset + 1) >= 0) throw new Error('repair_ambiguous_target');",
              },
              text: '程序显式确认目标文本在原代码中有且只有一处匹配，避免模型用过于宽泛的短片段误改其他表达式。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/analysis-patch.ts',
                snippet: 'const code = original.code.slice(0, offset) + patch.replace + original.code.slice(offset + patch.find.length);',
                endSnippet: "return { code, change: { line: original.code.slice(0, offset).split('\\n').length, before: patch.find, after: patch.replace } };",
              },
              text: '只替换这一段精确区间并记录真实行号与修改前后文本，不把文件路径、命令、权限或预算传给执行器。',
              simulationNote: '验收套件会依次验证旧摘要、越界路径、改预算、改数据、无改动、歧义匹配和空口声称已修复等场景，确保它们都不会触发第二次分析。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对合法修复与全部非法补丁拦截',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'analysis-repair-review',
    title: '让原本正确的样例也实际重跑',
    order: 1120,
    check: 'repair-review',
    starter: analysisPatchProject,
    reference: analysisRepairProject,
    prerequisites: ['完成「只应用绑定原片段的一处补丁」，能对照真实前后代码和本次分析产物'],
    legacyTopics: ['9.4', '12.3', '12.4', '12.5', '12.6'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-regressions.ts', 'src/analysis-run.ts', 'src/analysis-repair-tool.ts'],
      intro: {
        summary: '本课在 src/analysis-review.ts 补齐回归样例的独立核对，拦下只把当前数据写死却破坏已有正确行为的坏补丁。',
        scaffoldNotice: {
          text: '练习起点已在 src/analysis-regressions.ts 给出两个已标注数据集的回归样例（空集 analysis-regression-empty-v1 与 0 金额 1 件记录 analysis-regression-zero-v1），并由 src/analysis-run.ts 把 {current, regressions} 传入 reviewAnalysis。本课只修改 src/analysis-review.ts；权限与额度边界在下一课诊断。',
          anchors: [
            {
              target: 'starter',
              file: 'src/analysis-regressions.ts',
              snippet: 'export const analysisRegressions: AnalysisData[] = [',
              endSnippet: '];',
            },
          ],
        },
        observe: {
          prompt: '先切到「只修当前数据」场景（repair-current-only）运行起点，观察写死当前件数的坏补丁是否被误放行。',
          expectedPhenomenon: '起点只校验了 current 字段，忽略 regressions 数组，导致把件数写死成常量的补丁破坏零金额回归样例后仍被判为成功。',
          presetScenarioId: 'repair-current-only',
          anchor: {
            target: 'starter',
            file: 'src/analysis-review.ts',
            snippet: "if(factKey(parsed.data)!==factKey(expected))return{ok:false as const,fields:['current.fact']};",
          },
        },
        notes: [
          {
            title: '回归样例会被混进最终业务回答的 facts 吗？',
            body: '不会。两个回归样例是带有专用 dataset 标识的教学测试输入，仅留在分析产物中供审查，最终回答只接收 current 对应的真实业务事实。',
          },
          {
            title: '为什么由独立程序规则核对，而不让另一个模型打分？',
            body: '模型负责提出代码补丁，确定性数据核对由程序通过 salesByRegion 独立重算并比对 factKey 完成。程序规则通过能排除当前与已知回归偏差，但仍不代表覆盖所有未知输入。',
          },
        ],
      },
      criteria: [
        {
          id: 'check-regressions-shape',
          label: '校验包裹键名与回归数组长度',
          hint: '当传入 regressions 时，拒绝除 current、regressions 外的多余键，并确认 envelope.regressions 是数组且长度与输入 regressions 一致，否则返回 fields: [\'regressions\']。',
          anyOf: ['长度', 'length', 'envelope.regressions', 'regressions.*键', '多余键'],
        },
        {
          id: 'independent-regression-verify',
          label: '逐项解码并用 salesByRegion 独立重算',
          hint: '遍历 regressions，对每个输出调用 regionFactSchema.safeParse，并用 salesByRegion 从对应固定输入独立计算期望后比较 factKey。',
          anyOf: ['salesbyregion', 'regionfactschema', 'factkey', '独立计算', '独立核对'],
        },
        {
          id: 'return-failed-regression-index',
          label: '失败时返回具体回归下标',
          hint: '任一回归项解码失败或 factKey 不一致时，返回 { ok: false, fields: [\'regressions.\' + index] }，不采纳产物自报状态。',
          anyOf: ['regressions.', '下标', 'index', '具体.*下标', '拒绝.*当前'],
        },
      ],
      referencePrompt: '在 src/analysis-review.ts 的 reviewAnalysis 中补齐 regressions 分支：拒绝除 current 和 regressions 外的多余键，校验 envelope.regressions 为数组且长度与 regressions 输入相等（否则返回 regressions），再逐项用 regionFactSchema.safeParse 解码并用 salesByRegion 从各自固定输入独立计算期望、比对 factKey，失败时返回具体下标 regressions.<index>。',
      assistant: {
        intentSummary: '已在 src/analysis-review.ts 补齐 regressions 结构校验与逐项独立重算核对，写死当前数据的坏补丁会被拦截。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/analysis-review.ts',
              snippet: "if(Object.keys(envelope).some(key=>!['current','regressions'].includes(key))||!Array.isArray(envelope.regressions)||envelope.regressions.length!==regressions.length)return{ok:false as const,fields:['regressions']};",
            },
            text: '先锁定输出包裹只含 current 与 regressions 且条数一致，防止片段省略回归项或夹带自报 passed 标志混过检查。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/analysis-review.ts',
              snippet: 'const actual=regionFactSchema.safeParse(envelope.regressions[index]);',
              endSnippet: "if(!actual.success||factKey(actual.data)!==factKey(known))return{ok:false as const,fields:['regressions.'+index]};",
            },
            text: '对空集与零金额样例逐项用 salesByRegion 独立计算期望并按 factKey 比对，不通过时记录到具体失败下标，不篡改原产物。',
            simulationNote: '再次运行 repair-current-only 与 repair-repeat-error 可看到修复被拒绝且保留首错，不会触发第三次分析。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对当前事实与两个回归样例',
        },
      },
    },
  },
  {
    ...common,
    id: 'analysis-repair-boundaries',
    title: '修复继续使用原权限和总额度',
    order: 1130,
    check: 'repair-boundaries',
    starter: analysisRepairProject,
    reference: analysisRepairProject,
    prerequisites: ['完成「让原本正确的样例也实际重跑」，能分别核对 current 与 regressions'],
    legacyTopics: ['4.1', '4.7', '4.10', '12.2', '12.5', '12.11'],
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-repair-tool.ts', 'src/analysis-run.ts', 'src/analysis-repair-contract.ts'],
      intro: {
        summary: '本课零源码改动，通过编译、运行、越权和死循环四类修复故障场景与停止操作，核对初始分析与修复共享的次数上限、资源总额度与原冻结数据边界。',
        scaffoldNotice: {
          text: '本课继续使用上一课完成的全部源码，不做代码修改。请结合运行栏的 repair-compile、repair-runtime、repair-capability、repair-resource 故障场景与停止按钮，对照 src/analysis-repair-tool.ts 的重跑接线提交边界诊断。',
          anchors: [
            {
              target: 'reference',
              file: 'src/analysis-repair-tool.ts',
              snippet: 'executed=await context.analyze({...request,data:saved.captured.request.data,regressions:saved.captured.request.regressions,repairOf:{id:patch.analysisId,baseDigest:patch.baseDigest}});return executed;',
            },
          ],
        },
        observe: {
          prompt: '先依次切到 repair-compile、repair-runtime、repair-capability 与 repair-resource 运行，再在 repair-resource 第二次分析开始时点击停止，观察各场景的终止状态与产物。',
          expectedPhenomenon: '编译和运行异常可在原片段位置修复并重跑；读取宿主凭据因无权限失败；死循环耗尽父运行总额度后以 limited 停止；手动停止不会产生迟到产物或最终回答，随后正常重跑可恢复。',
          presetScenarioId: 'repair-resource',
          anchor: {
            target: 'reference',
            file: 'src/analysis-repair-tool.ts',
            snippet: 'const patch=patchSchema.parse(args), saved=pending.get(patch.analysisId);',
            endSnippet: 'pending.delete(patch.analysisId);',
          },
        },
        notes: [
          {
            title: '为什么回归样例不单独再分配 1 秒和 8 MiB？',
            body: '初始分析与修复共享宿主固定的 2 次分析上限及父运行总时间、内存和输出额度；每次分析里的当前数据与两个回归样例也共用同一个 runtime 和 deadline，记录合计仍限 64 行与 8000 UTF-8 字节，防止靠拆分回归输入绕过资源限制。',
          },
          {
            title: '敏感异常信息会随修复提示发给模型吗？',
            body: '不会。analysis-repair-tool 只向模型回传安全错误类别、字段、片段位置和独立目标事实，不透传任意异常正文，也不增加仓库扫描、系统命令或文件写入能力。',
          },
        ],
      },
      rounds: [
        {
          question: '结合四类修复故障场景与停止操作，说明初始分析与修复在次数上限、资源总额度、原冻结数据和权限取消上必须遵守哪些边界？',
          criteria: [
            {
              id: 'shared-quota-and-cap',
              label: '共享 2 次上限与父运行总额度',
              hint: '指出初始分析加修复共享宿主 2 次分析上限，且共用父运行的总时间、内存与输出额度（含 64 行与 8000 字节上限，不为每个回归单独新配额度）。',
              anyOf: ['2 次', '两次', '总额度', '共享.*额度', '父运行', '8000', '64'],
            },
            {
              id: 'frozen-data-same-permissions',
              label: '沿用原冻结数据、回归输入与原权限',
              hint: '说明修复重跑直接复用 pending 里保存的原冻结 request.data、regressions 与 repairOf，不扩大权限或放开宿主凭据，模型补丁无法替换数据或配额。',
              anyOf: ['request.data', '原数据', '冻结', '原权限', '不扩大权限', 'pending', 'repairof'],
            },
            {
              id: 'halt-on-limit-or-stop',
              label: '超限或停止后不再派发且无迟到产物',
              hint: '说明达到资源上限或用户点击停止后立即终止，不再发起新模型请求、工具或分析，也不生成迟到产物或伪造成功回答。',
              anyOf: ['停止', 'limited', '不再派发', '迟到', '耗尽', '取消'],
            },
          ],
          referencePrompt: '初始分析与修复共享宿主 2 次分析上限以及父运行的总时间、内存和输出额度（当前与回归合计仍限 64 行、8000 字节，不为回归另配额度）；修复重跑必须从 pending 沿用原冻结 request.data、regressions、repairOf 和原有权限边界；一旦耗尽额度进入 limited 或用户主动停止，立即终止且不再派发新请求，不产生迟到产物。',
          assistant: {
            intentSummary: '已核对修复边界：次数上限、资源总额度、冻结数据源与取消清理均严格继承自首次分析与父运行。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/analysis-repair-tool.ts',
                  snippet: 'executed=await context.analyze({...request,data:saved.captured.request.data,regressions:saved.captured.request.regressions,repairOf:{id:patch.analysisId,baseDigest:patch.baseDigest}});return executed;',
                },
                text: '重跑时由程序直接把 pending 中冻结的原 data、regressions 与 repairOf 绑定到宿主调用，模型补丁只能修改代码片段文本，无法替换输入数据或权限。',
              },
              {
                anchor: {
                  target: 'reference',
                  file: 'src/analysis-repair-tool.ts',
                  snippet: 'const safe={kind,code:result.code,fields:Array.isArray(failure.fields)?failure.fields:[],...(failure.source?{source:failure.source}:{})};',
                },
                text: '传回模型的失败信息经过字段白名单过滤，不泄露任意异常正文；宿主权限与取消信号保持与受限分析阶段一致。',
                simulationNote: '本课覆盖的隔离边界为 QuickJS 沙箱教学范围，不包含生产级操作系统容器隔离。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行验收套件核对资源耗尽与停止清理边界',
            },
          },
        },
      ],
    },
  },
  {
    ...common,
    id: 'analysis-repair-challenge',
    title: '修复分析并证明已有行为未回归',
    order: 1140,
    check: 'repair-challenge',
    starter: analysisRepairChallengeStarter,
    reference: analysisRepairProject,
    prerequisites: ['完成前四课，能提出有限补丁、核对宿主绑定和独立回归输出'],
    legacyTopics: ['12.1', '12.3', '12.4', '12.5', '12.6', '12.11', '16.11'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/analysis-regressions.ts', 'src/analysis-patch.ts', 'src/analysis-repair-tool.ts'],
      intro: {
        summary: '本课是分析修复阶段挑战：在更换月份、渠道、金额与来源的检验条件下，定位挑战起点缺失的回归防线并补回回归样例核对。',
        scaffoldNotice: {
          text: '挑战起点已保留修复工具接线、单行唯一补丁应用与原权限资源边界，但在 src/analysis-review.ts 故意移除了回归样例核对。请先运行验收套件定位失败用例，再独立拟定修复提示词，不要改动其他已通过模块。',
          anchors: [
            {
              target: 'starter',
              file: 'src/analysis-review.ts',
              snippet: 'export function reviewAnalysis(value:unknown,expected:RegionFact,regressions?:readonly AnalysisData[]) {',
              endSnippet: 'return{ok:true as const,fact:parsed.data};',
            },
          ],
        },
        observe: {
          prompt: '先对挑战起点运行验收套件或切换 repair-current-only 场景，找出哪类坏补丁被错误放行。',
          expectedPhenomenon: '正常修复可通过，但只修当前数据的补丁（repair-current-only）在未核对 regressions 时被误判通过，导致挑战验收失败。',
          presetScenarioId: 'repair-current-only',
          anchor: {
            target: 'starter',
            file: 'src/analysis-review.ts',
            snippet: "if(factKey(parsed.data)!==factKey(expected))return{ok:false as const,fields:['current.fact']};",
          },
        },
        notes: [
          {
            title: '下载成品工程到本机后可以怎么复验？',
            body: '下载并运行本地独立包后，可检查两次分析各自生成的 JSON 产物、SHA-256 与 regressions 内容，再复测错误补丁、修复超限和停止后重跑，确认既有 MCP 查询、比较、偏好与任务恢复均未回归。',
          },
          {
            title: '模拟验收与真实调用的边界是什么？',
            body: '默认模拟固定提供初始错误与补丁，用来确定性验证普通 TypeScript 核心和受限执行链路。切到真实调用后会使用模型当次生成的片段，失败不回退成模拟成功，修复成功率需另行评测。',
          },
        ],
      },
      criteria: [
        {
          id: 'validate-regressions-envelope',
          label: '校验回归包裹结构与条数',
          hint: '在 src/analysis-review.ts 中检查包裹不含多余键、envelope.regressions 为数组且长度与 regressions 相等，否则返回 regressions 失败字段。',
          anyOf: ['regressions', '长度', 'length', '多余键', 'envelope'],
        },
        {
          id: 'recompute-regressions-independently',
          label: '独立重算并核对每个回归事实',
          hint: '逐项用 regionFactSchema.safeParse 解码，并调用 salesByRegion 从固定回归输入独立计算期望，按 factKey 核对，不采纳产物自报通过。',
          anyOf: ['salesbyregion', 'factkey', 'regionfactschema', '独立.*计算', '独立.*核对'],
        },
        {
          id: 'keep-failed-index-and-evidence',
          label: '不通过时返回下标并保留证据',
          hint: '任一回归不匹配时返回 regressions.<index> 失败字段，保留前后分析片段、首错与未完成目标，不把坏补丁写入 facts。',
          anyOf: ['下标', 'index', 'regressions.', '保留.*错误', '保留.*证据', '拒绝'],
        },
      ],
      referencePrompt: '只修改 src/analysis-review.ts 的 reviewAnalysis：传入 regressions 时检查包裹不含多余键且 envelope.regressions 数组长度匹配，再逐项用 regionFactSchema.safeParse 解码并用 salesByRegion 独立计算期望、按 factKey 核对，任一项不符立即返回 regressions.<index> 拒绝放行，保留前后证据与原错误。',
      assistant: {
        intentSummary: '已在 src/analysis-review.ts 补齐回归包裹校验与逐项独立核对，使首错捕获、唯一补丁和回归核对重新接通。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/analysis-review.ts',
              snippet: 'if(regressions){',
              endSnippet: "if(!actual.success||factKey(actual.data)!==factKey(known))return{ok:false as const,fields:['regressions.'+index]};",
            },
            text: '当前数据与两个回归样例均由程序通过 salesByRegion 独立核对，只修当前数据或虚构通过的补丁会被定位到具体失败下标并拦截。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/analysis-patch.ts',
              snippet: "if (offset < 0 || original.code.indexOf(patch.find, offset + 1) >= 0) throw new Error('repair_ambiguous_target');",
            },
            text: '配合已就绪的摘要绑定、唯一匹配补丁检查与共享额度守卫，换月份、渠道、来源和金额后整个修复链路仍按规则工作。',
            simulationNote: '本课仅修单次受限分析片段，不含完整仓库级 coding agent 或生产级操作系统隔离。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行分析修复阶段挑战验收套件',
        },
      },
    },
  },
];
