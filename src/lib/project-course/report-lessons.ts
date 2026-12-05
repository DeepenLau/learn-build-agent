import type { ProjectLesson } from './guide';
import {
  reportStarter,
  reportContractProject,
  reportPreviewProject,
  approvalStarter,
  approvalRequestInitialProject,
  approvalRequestProject,
  reviewedReportInitialProject,
  reviewedReportProject,
  approvedReportProject,
  reportDeliveryChallenge,
} from './report-projects';

const sample = {
  report: {
    title: '销售事实报告',
    body: '以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',
    facts: [
      {
        status: 'found',
        amountCents: 120000,
        rowIds: ['s5'],
        filters: { month: '2026-10', region: '华东', channel: 'online' },
        dataset: 'course-sales-v1',
        unit: '分',
      },
    ],
  },
};

const previewCommand = { action: 'preview-report', question: '2026-10华东线上销售额' };

const common = {
  stage: 'S4',
  version: '3',
  checksVersion: '2',
  status: 'published' as const,
  streaming: true,
  input: '2026-10华东线上销售额',
  sampleInput: previewCommand,
  suggestedInputs: [
    { label: '预览报告', input: previewCommand },
  ],
  sampleOutput: sample,
  sampleResult: sample,
};

export const reportLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'generate-sales-report',
    title: '让模型依据查询事实写报告',
    order: 600,
    check: 'report-contract',
    starter: reportStarter,
    reference: reportContractProject,
    suggestedInputs: [
      { label: '预览报告', input: previewCommand, note: '运行报告预览命令，观察生成与结构校验' },
      { label: '比较两月报告预览', input: { action: 'preview-report', question: '比较2026-09和2026-10华东线上销售额' }, note: '基于两月比较事实生成报告预览' },
    ],
    prerequisites: ['完成「按关键词召回并筛选记忆」，能查询带来源的销售事实、保留完整会话与滚动摘要，并在新会话读回明确保存的偏好'],
    legacyTopics: ['0.9', '1.11', '3.7', '8.10', '11.1'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/conversation.ts', 'src/report-preference.ts'],
      intro: {
        summary: '本课接通「先查事实、再写报告」的预览链路：在入口分发 preview-report 命令，让模型依据本次查询事实和有效表达偏好生成 JSON 报告，并用 reportSchema 校验返回结构。',
        scaffoldNotice: {
          text: '练习起点已提供 src/conversation.ts（收拢上一阶段的会话与偏好组装）、src/report-preference.ts（报告前仅召回表达偏好并复用预算）和 src/report.ts 中的 generateReport 与 composeReport 骨架。本课修改 src/report.ts、src/main.ts 与 src/agent.ts；下一课再把报告里的事实字段与原工具事实逐项比对。',
          anchors: [
            {
              target: 'starter',
              file: 'src/report.ts',
              snippet: 'export const reportSchema = z.object({',
              endSnippet: 'export type Report = z.infer<typeof reportSchema>;',
            },
          ],
        },
        observe: {
          prompt: '先点沙箱输入框下方的「预览报告」命令运行练习起点，再运行验收套件，观察起点为何无法识别 preview-report 且缺少报告结构校验。',
          expectedPhenomenon: 'src/main.ts 尚未处理 preview-report 命令，src/report.ts 的 parseReport 也只用 as Report 做类型断言，没有调用 reportSchema.safeParse。',
          anchor: {
            target: 'starter',
            file: 'src/report.ts',
            snippet: 'return decoded as Report;',
          },
        },
        notes: [
          {
            title: '报告专用指令、表达偏好和查询事实怎样分工？',
            body: 'src/report.ts 的 reportInstructions 约定输出 { title, body, facts }，与工具查询指令分开管理。写报告前会重新召回有效的表达偏好（过期或冲突项不采用），正文语气受偏好影响，但金额、范围与来源仍由本次查询事实决定。',
          },
          {
            title: '结构校验通过就能直接交付吗？',
            body: 'reportSchema 只确保 title、body 为带长度上限的非空字符串且 facts 符合 factSchema 结构，并不能发现合法整数中的错金额或错范围；事实一致性核对在下一课补齐，审批与交付在后续三课完成。',
          },
        ],
      },
      criteria: [
        {
          id: 'validate-report-schema',
          label: '在 parseReport 接入 reportSchema.safeParse',
          hint: '在 src/report.ts 的 parseReport 中保留 JSON.parse 和 report_json 错误，替换 decoded as Report，改用 reportSchema.safeParse 校验，失败抛 report_schema。',
          anyOf: ['reportschema', 'report_schema', 'safeparse', 'parsereport'],
        },
        {
          id: 'route-preview-report-in-main',
          label: '在 main 接通 preview-report 与 answerQuestion',
          hint: '在 src/main.ts 识别 action === "preview-report"，校验非空 question、注册工具并调用 generateReport 返回 { report }；普通问答复用 answerQuestion，并让 src/agent.ts 的 context 支持可选 tools。',
          anyOf: ['preview-report', 'generatereport', 'answerquestion', 'main.ts.*report'],
        },
      ],
      referencePrompt: '在 src/report.ts 的 parseReport 保留 JSON.parse 和 report_json 错误分支，把 decoded as Report 改为调用 reportSchema.safeParse，字段不符时抛出 report_schema；在 src/agent.ts 的 context 增加可选 tools 参数；并在 src/main.ts 增加 action === "preview-report" 分支校验 question、注册工具后调用 generateReport 返回 { report }，普通字符串问答改用 answerQuestion。',
      assistant: {
        intentSummary: '已在 src/report.ts 补齐 reportSchema 结构校验，并在 src/main.ts 与 src/agent.ts 接通 preview-report 报告预览链路。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/report.ts',
              snippet: 'const parsed = reportSchema.safeParse(decoded);',
              endSnippet: "if (!parsed.success) throw new Error('report_schema：报告标题、正文或事实字段不符合约定');",
            },
            text: '坏 JSON 报 report_json，缺标题、空正文或缺少来源字段的报告在 report_schema 处拦截，避免非法结构进入预览。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "if(input && typeof input === 'object' && 'action' in input && input.action === 'preview-report') {",
              endSnippet: '  return {report};',
            },
            text: 'preview-report 与原有普通聊天、偏好写入和偏好纠正共享同一套工具注册与会话能力，生成报告正文时不会额外新增一轮用户对话。',
            simulationNote: '验收套件会检验模型流式生成的正文、纠正偏好前后报告正文变化以及坏 JSON 与缺来源拦截；模拟正文仅用来核对调用链，不代表真实写作质量。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对报告结构校验与偏好联动',
        },
      },
    },
  },
  {
    ...common,
    id: 'verify-report-facts',
    title: '拦住结构正确但事实错误的报告',
    order: 610,
    check: 'report-facts',
    starter: reportContractProject,
    reference: reportPreviewProject,
    suggestedInputs: [
      { label: '预览报告', input: previewCommand, note: '配合「报告错金额」场景测试事实核对' },
    ],
    prerequisites: ['完成「让模型依据查询事实写报告」，能区分 JSON 解码、字段规则和工具事实'],
    legacyTopics: ['2.11', '3.11', '4.7', '16.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/sales-query-contract.ts', 'src/main.ts'],
      intro: {
        summary: '本课在 src/report.ts 的 parseReport 中用 factKey 把模型输出的 facts 与本次工具查到的 expected 逐项比对，拦住结构合法但金额、范围或来源被篡改的报告。',
        scaffoldNotice: {
          text: '练习起点已将本次 runAgent 核对过的工具事实作为 expected 传入 parseReport，并把 parsed.data.facts 与 expected 分别映射到 actual 与 wanted 排序数组。本课只修改 src/report.ts 一处比对校验；审批对象与交付流程在后三课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/report.ts',
              snippet: 'const actual = parsed.data.facts.map(factKey).sort();',
              endSnippet: 'const wanted = expected.map(factKey).sort();',
            },
          ],
        },
        observe: {
          prompt: '先在「报告错金额」场景点沙箱输入框下方的「预览报告」命令运行练习起点，或直接运行验收套件，观察 report-amount 与 report-scope 检查项为何被放行。',
          expectedPhenomenon: '起点只做了 reportSchema 校验并把 actual 与 wanted 算了出来，但没有比对两者是否相等，导致结构合法的错误金额和错误范围直接通过。',
          presetScenarioId: 'report-wrong-amount',
          anchor: {
            target: 'starter',
            file: 'src/report.ts',
            snippet: '// Next lesson compares actual and wanted before accepting the report.',
          },
        },
        notes: [
          {
            title: '为什么对 factKey 排序后再整体比较？',
            body: 'factKey 涵盖金额分值、筛选条件、单位、数据集、来源 rowIds，以及比较事实的两期、差额、增幅和零基期原因。排序只忽略数组排列顺序差异，任何字段被改动或漏项都会立即报 report_facts。',
          },
          {
            title: '事实比对通过后，为什么仍需要人审读正文？',
            body: '程序校验只能证明结构化 facts 字段与工具回执一致，无法证明自由文本 body 中的因果推断或文字表述完全准确；预览报告仍需人工核对正文。',
          },
        ],
      },
      criteria: [
        {
          id: 'compare-sorted-fact-keys',
          label: '比较排序后的 actual 与 wanted 事实键',
          hint: '在 src/report.ts 的 parseReport 中比较排序后的 actual 与 wanted（均由 factKey 生成），避免只凭模型正文或只查字段类型放行。',
          anyOf: ['actual.*wanted', 'factkey', '排序.*比较', 'expected.*比对'],
        },
        {
          id: 'throw-report-facts-on-mismatch',
          label: '不一致时抛出 report_facts',
          hint: '只要 JSON.stringify(actual) !== JSON.stringify(wanted)，立即抛出 report_facts 错误并中止返回。',
          anyOf: ['report_facts', '金额.*来源.*不一致', '筛选范围.*不一致', '错金额.*错范围'],
        },
      ],
      referencePrompt: '在 src/report.ts 的 parseReport 中补上事实一致性核对：对比由 factKey 生成并排序的 actual 与 wanted，若 JSON.stringify(actual) !== JSON.stringify(wanted) 则抛出以 report_facts 开头的错误，一致时原样返回 parsed.data。',
      assistant: {
        intentSummary: '已在 src/report.ts 补齐排序后 factKey 的全量事实核对，拦截错金额与错范围报告。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/report.ts',
              snippet: "if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');",
            },
            text: 'expected 直接取自本次真实工具回执，不从模型正文反推；金额、月份、地区、渠道、rowIds 或比较增幅出现任何偏差都会在 report_facts 处阻断。',
            simulationNote: '验收套件会分别注入 report-wrong-amount、report-wrong-scope 与缺失比较月份（failMonth），核对错事实与不完整查询都不会生成可交付报告。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对错金额、错范围与缺失期间拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'request-report-approval',
    title: '为一份具体报告提出审批',
    order: 620,
    check: 'report-request',
    starter: approvalStarter,
    reference: approvalRequestProject,
    prerequisites: ['完成「拦住结构正确但事实错误的报告」；能保留已有会话、偏好与查询入口'],
    legacyTopics: ['0.13', '11.2', '11.5', '13.2'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/report-contract.ts', 'src/report.ts'],
      intermediate: approvalRequestInitialProject,
      intro: {
        summary: '本课接入本地报告审批适配器，实现 prepare 命令：生成并核对报告后，将正文、参数、接收范围、有效期与工程源码摘要绑定保存为 pending 待审批对象，并确保同一请求重放不重复生成。',
        scaffoldNotice: {
          text: '练习起点已提供 src/report-contract.ts（ReportAdapter 的 context、load、save、deliver 四个窄接口）和 src/report-approval.ts 的命令解码与 checkStored 校验，但 prepare 分支仍为占位错误。本课修改 src/contracts.ts、src/main.ts 与 src/report-approval.ts；审批流转与交付在后两课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/report-contract.ts',
              snippet: 'export interface ReportAdapter {',
              endSnippet: "  deliver(id:string,revision:number): Promise<{fresh:boolean;receipt:NonNullable<ReportRecord['effect']>}>;",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察 prepare 与 prepare-duplicate 检查项为何在起点直接失败。',
          expectedPhenomenon: 'src/contracts.ts 尚未声明 report 适配器，src/main.ts 没有把审批命令路由给 runReportCommand，且 src/report-approval.ts 的 prepare 分支直接抛出 report_prepare_unimplemented。',
          anchor: {
            target: 'starter',
            file: 'src/report-approval.ts',
            snippet: "if (command.action==='prepare') throw new Error('report_prepare_unimplemented');",
          },
        },
        notes: [
          {
            title: '为什么要把 project.sourceDigest 一起放进 subject？',
            body: '即使工程版本号标签没变，只要源码有一处改动，sourceDigest 就会变化。把项目标识、版本号与源码摘要一起绑定进审批对象，后续源码变动时旧待批或旧授权会自动失效。',
          },
          {
            title: '审批记录保存在哪里，导出工程包会带走吗？',
            body: '网页端保存在独立本地账本中，本地导出包写入 .course-reports 目录，与会话历史、偏好存储和工程源码分离；下载工程源码包不会夹带任何私有审批记录。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'wire-report-adapter-and-commands',
            label: '接入 ReportAdapter 与审批命令路由',
            hint: '在 src/contracts.ts 导入 ReportAdapter 并在 Adapters 增加可选 report?: ReportAdapter；在 src/main.ts 识别 prepare、inspect、request、approve、reject、revoke、cancel、deliver 命令并调用 runReportCommand。',
            anyOf: ['reportadapter', 'runreportcommand', 'adapters.*report', 'prepare.*inspect'],
          },
          {
            id: 'implement-prepare-pending-subject',
            label: '实现 prepare 生成并保存 pending 审批对象',
            hint: '在 src/report-approval.ts 替换 report_prepare_unimplemented：若 id 已存在报 report_exists，否则调用 generateReport 并将报告、project、parameters、local-device 与 one-report-file 序列化为 artifact，以 revision 0 保存为 pending。',
            anyOf: ['local-device', 'one-report-file', 'pending', 'artifact', 'io.save'],
          },
        ],
        partialPrompt: '在 src/contracts.ts 导入 ReportAdapter 并为 Adapters 增加可选 report 字段；在 src/main.ts 识别 prepare、inspect、request、approve、reject、revoke、cancel、deliver 命令，注册销售工具后调用 runReportCommand；在 src/report-approval.ts 实现 prepare 分支：id 已存在时抛 report_exists，否则调用 generateReport，将报告与 project、parameters（format: json）、recipient: local-device、scope: one-report-file 序列化为 artifact，构造带 300000ms 有效期的 subject 并按 revision 0 保存为 pending。',
        intermediateAssistant: {
          intentSummary: '已接通 ReportAdapter、main 审批命令分发与 prepare 建单落盘，但尚未处理同一 requestId 重复提交的幂等返回。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/report-approval.ts',
                snippet: "if (command.action==='prepare') {",
                endSnippet: "  if (record) throw new Error('report_exists：请为新报告使用新的标识');",
              },
              text: '首次 prepare 能正常生成并保存 pending 审批对象，但如果网络超时或客户端用同一个 id 和 requestId 重试，代码会直接抛出 report_exists。',
              simulationNote: '运行验收套件可以看到 prepare 已变绿，prepare-duplicate 因重放未幂等返回而报红。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件查看同一 prepare 重放报冲突的失败项',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'idempotent-same-request-id-replay',
            label: '同 requestId 重放直接返回已存记录',
            hint: '在 prepare 分支开头检查 record?.state.subject.requestId === command.requestId，命中时直接返回 { record }，既不报错也不重复调用模型生成报告。',
            anyOf: ['requestid', '幂等', '重放', '重复.*prepare', '返回.*已有'],
          },
        ],
        referencePrompt: '在 src/report-approval.ts 的 prepare 分支最前面补上同 requestId 重放幂等判断：当 record?.state.subject.requestId === command.requestId 时直接 return { record }，避免重复调用模型或抛出 report_exists；不同 requestId 复用旧 id 仍报 report_exists。',
        fullReferencePrompt: '在 src/contracts.ts 导入 ReportAdapter 并在 Adapters 增加可选 report 字段；在 src/main.ts 路由 prepare、inspect、request、approve、reject、revoke、cancel、deliver 到 runReportCommand；在 src/report-approval.ts 实现 prepare：先判断若 record?.state.subject.requestId === command.requestId 则幂等返回 { record }，若已有不同记录则抛 report_exists，否则调用 generateReport 构造含 local-device、one-report-file、project 与 300000ms 有效期的 artifact 和 subject，按 revision 0 保存为 pending。',
        fastForwardNote: '首轮提示词已经同时覆盖审批适配器接线、pending 报告对象落盘以及同 requestId 重放幂等返回，直接生成完整参考实现。若漏掉同 requestId 判重，重试同一 prepare 命令会被误拦为 report_exists。',
        finalAssistant: {
          intentSummary: '已在 src/report-approval.ts 补齐同 requestId 幂等返回，重复 prepare 命令不再重跑模型或报冲突。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/report-approval.ts',
                snippet: 'if (record?.state.subject.requestId===command.requestId) return {record};',
                endSnippet: "if (record) throw new Error('report_exists：请为新报告使用新的标识');",
              },
              text: '同一 id 搭配同一 requestId 时直接返回原记录且不产生新的模型请求；换新 requestId 撞旧 id 时仍报 report_exists，防止覆盖旧报告。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/report-approval.ts',
                snippet: 'const subject={requestId:command.requestId,reportId:command.id,reportVersion:1,artifact,parameters,recipient,scope,expiresAt:context.now+300000,project};',
                endSnippet: "record=await io.save(command.id,0,{subject,expected,status:'pending'});",
              },
              text: '待审批对象锁定具体报告版本、本机单文件范围、300 秒有效期和当前工程源码摘要，按 revision 0 原子写入，此时不产生任何交付效果。',
              simulationNote: '验收套件会核对 64 位 sourceDigest、local-device、one-report-file、零交付以及同 requestId 重放零模型请求。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对待审批建单与同请求幂等重放',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'review-report-version',
    title: '处理批准、拒绝、撤销和过期',
    order: 630,
    check: 'report-review',
    starter: approvalRequestProject,
    reference: reviewedReportProject,
    prerequisites: ['完成「为一份具体报告提出审批」，能区分核心状态与宿主的可信用户决定'],
    legacyTopics: ['5.8', '11.3', '11.6', '13.4'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/report-contract.ts', 'src/main.ts'],
      intermediate: reviewedReportInitialProject,
      intro: {
        summary: '本课在 src/report-approval.ts 中实现过期判定、合法状态流转表以及宿主可信用户决定与 binding 核对，保证只有用户针对当前预览作出的决定才能推进审批状态。',
        scaffoldNotice: {
          text: '练习起点已完成 prepare、inspect、源码摘要比对与重新发起审批（request），但在状态流转处停在 report_transition_unimplemented。本课只修改 src/report-approval.ts；deliver 分支继续保留占位错误，在下一课接通。',
          anchors: [
            {
              target: 'starter',
              file: 'src/report-approval.ts',
              snippet: "if (command.action==='request') {",
              endSnippet: "throw new Error('report_transition_unimplemented');",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，查看 untrusted-approve、approve、revoke 与 approve-again 等状态转换检查为何全部失败。',
          expectedPhenomenon: '起点在 request 分支之后直接抛出 report_transition_unimplemented，尚未实现过期检查、状态转换表与可信 grant 核对。',
          anchor: {
            target: 'starter',
            file: 'src/report-approval.ts',
            snippet: "throw new Error('report_transition_unimplemented');",
          },
        },
        notes: [
          {
            title: '为什么模型或普通代码说“用户已批准”不算数？',
            body: '用户在界面预览全文并点击操作时，宿主会把决定连同当前记录的 binding 摘要写入只读的 record.grant。核心逻辑必须核对 record.grant.decision 与 record.grant.binding 都匹配当前记录，且过期、拒绝、撤销、取消或源码改动后旧授权不能复活。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'expiry-and-state-transitions',
            label: '实现过期检查与状态流转表',
            hint: '在 src/report-approval.ts 先判断 context.now >= record.state.subject.expiresAt（落盘 expired 并抛 report_expired），保留 deliver 占位错误，再校验 pending→approved/rejected/cancelled、approved→revoked/cancelled 及同态幂等，非法流转抛 report_transition。',
            anyOf: ['report_expired', 'report_transition', 'expiresat', '状态.*流转', '状态.*转换'],
          },
        ],
        partialPrompt: '在 src/report-approval.ts 替换 report_transition_unimplemented：先判断若 context.now >= record.state.subject.expiresAt 则保存 status: expired 并抛 report_expired；对 deliver 暂保留 report_delivery_unimplemented；其余 approve、reject、revoke、cancel 按合法状态转换表校验（pending 允许批准、拒绝或取消，approved 允许撤销或取消，同态幂等），非法转换抛 report_transition，合法则保存新状态返回。',
        intermediateAssistant: {
          intentSummary: '已实现过期落盘与合法状态流转表，但尚未核对宿主记录的 record.grant 决定与 binding 摘要。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/report-approval.ts',
                snippet: "if (!allowed) throw new Error('report_transition：当前状态不允许这个操作');",
                endSnippet: 'record=await io.save(command.id,record.revision,{...record.state,status:target});',
              },
              text: '当前快照只检查状态流转是否合法，只要收到 approve 命令就直接写成 approved，即使宿主中根本没有对应的用户决定。',
              simulationNote: '运行验收套件可以看到 approve、revoke、request-again 均已通过，仅 untrusted-approve 因未拦截无用户决定的伪造批准而报红。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件观察伪造 approve 被误放行的失败项',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'check-trusted-grant-and-binding',
            label: '核对 record.grant.decision 与 binding',
            hint: '在保存新状态前核对 record.grant?.decision === target 且 record.grant.binding === record.binding，否则抛出 report_user_action_required。',
            anyOf: ['record.grant', 'binding', 'report_user_action_required', '可信.*决定', '伪造.*批准'],
          },
        ],
        referencePrompt: '在 src/report-approval.ts 保存目标状态前补上可信用户决定核对：要求 record.grant?.decision === target 且 record.grant.binding === record.binding，不满足时抛出 report_user_action_required，禁止核心代码自行伪造用户批准。',
        fullReferencePrompt: '在 src/report-approval.ts 替换 report_transition_unimplemented：先判断 context.now >= record.state.subject.expiresAt（保存 expired 并抛 report_expired），deliver 暂抛 report_delivery_unimplemented；再校验合法状态流转表（pending 可批准/拒绝/取消，approved 可撤销/取消，同态幂等，否则抛 report_transition），并在保存前核对 record.grant?.decision === target 且 record.grant.binding === record.binding（否则抛 report_user_action_required），通过后按当前 revision 保存状态。',
        fastForwardNote: '首轮提示词已同时覆盖过期判定、合法状态转换表与宿主可信 grant/binding 核对，直接生成完整参考实现。若缺少 grant 与 binding 校验，任意代码都能直接发送 approve 命令绕过人工确认。',
        finalAssistant: {
          intentSummary: '已在 src/report-approval.ts 补齐 record.grant.decision 与 binding 核对，阻止无用户决定的状态推进。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/report-approval.ts',
                snippet: "if (record.grant?.decision!==target || record.grant.binding!==record.binding) throw new Error('report_user_action_required：请先在当前预览中作出决定');",
              },
              text: '核心只认宿主针对当前 binding 记录的可信用户决定；重新请求审批换新 requestId 后 binding 随之改变，旧批准自动失效。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/report-approval.ts',
                snippet: 'if (context.now>=record.state.subject.expiresAt) {',
                endSnippet: "  throw new Error('report_expired：本次审批已过期，请重新请求审批');",
              },
              text: '超时操作会先将记录持久化为 expired 再报错，防止过期审批被继续使用。',
              simulationNote: '验收套件会依次验证无用户决定的 untrusted-approve 被拒、合法 approve、revoke、重新 request 清空旧 grant 以及二次 approve。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对状态流转与可信批准校验',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'deliver-approved-report',
    title: '交付已批准报告并核对实际文件',
    order: 640,
    check: 'report-delivery',
    starter: reportDeliveryChallenge,
    reference: approvedReportProject,
    prerequisites: ['完成「处理批准、拒绝、撤销和过期」，能核对报告 binding 与当前工程'],
    legacyTopics: ['11.7', '11.8', '16.4'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/report-contract.ts', 'src/report.ts'],
      intro: {
        summary: '本课在 src/report-approval.ts 接通 deliver 交付分支：在唯一会触发本机文件的出口前再次复核批准状态、可信 grant 与报告事实，再调用宿主 io.deliver 返回幂等回执。',
        scaffoldNotice: {
          text: '练习起点已具备完整的报告事实校验、源码摘要核对、有效期检查与状态流转，只在 deliver 分支保留着 report_delivery_unimplemented 占位错误。本课只修改 src/report-approval.ts；中断后的完整多步任务恢复将在下一阶段 S5 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/report-approval.ts',
              snippet: "if (command.action==='deliver') throw new Error('report_delivery_unimplemented');",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察 pending-delivery、deliver、deliver-duplicate 与 expired 四个交付边界检查项的失败情况。',
          expectedPhenomenon: '起点在 deliver 分支直接抛出 report_delivery_unimplemented，既未在核心拦截未批准交付，也未调用 io.deliver 生成本机文件回执。',
          anchor: {
            target: 'starter',
            file: 'src/report-approval.ts',
            snippet: "if (command.action==='deliver') throw new Error('report_delivery_unimplemented');",
          },
        },
        notes: [
          {
            title: 'not_started、unknown、requested 和 confirmed 四种回执状态怎么区分？',
            body: 'not_started 表示确定尚未开始，修好写入条件后可重试；unknown 表示文件可能已经产生，既不能当作成功也不能自动重做，须人工先查记录与实际文件；浏览器端 requested 仅表示已发起下载请求，本地服务 confirmed 表示已写入 .course-reports 并读回核对。',
          },
          {
            title: '重复点击交付为什么不会写出两份文件？',
            body: '宿主在写文件或请求下载前会按报告标识、版本、内容、参数、范围与源码摘要登记稳定的去重 key。跨运行重复发送 deliver 时直接返回原回执（fresh: false），不重复执行副作用。',
          },
        ],
      },
      criteria: [
        {
          id: 'guard-approved-and-grant-before-deliver',
          label: '交付前在核心校验 approved 与可信 grant',
          hint: '在 src/report-approval.ts 的 deliver 分支先核对 record.state.status === "approved"、record.grant?.decision === "approved" 且 record.grant.binding === record.binding，不满足则抛 report_not_approved，不触及 io.deliver。',
          anyOf: ['report_not_approved', 'approved.*grant', '未批.*拦截', 'binding.*交付'],
        },
        {
          id: 'recheck-and-call-io-deliver',
          label: '复核报告内容后调用 io.deliver 返回回执',
          hint: '在调用 io.deliver(command.id, record.revision) 前再次执行 checkStored(record) 复核事实与参数，并返回重新加载的 record 与 delivery 回执。',
          anyOf: ['checkstored', 'io.deliver', 'delivery', '回执'],
        },
      ],
      referencePrompt: '在 src/report-approval.ts 替换 report_delivery_unimplemented：在 deliver 分支先检查 record.state.status === "approved"、record.grant?.decision === "approved" 且 record.grant.binding === record.binding（否则抛 report_not_approved），接着调用 checkStored(record) 复核报告事实与审批参数，再调用 await io.deliver(command.id, record.revision) 并返回 { record: await io.load(command.id), delivery }。',
      assistant: {
        intentSummary: '已在 src/report-approval.ts 接通 deliver 交付前复核与 io.deliver 幂等回执返回。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/report-approval.ts',
              snippet: "if (record.state.status!=='approved' || record.grant?.decision!=='approved' || record.grant.binding!==record.binding) throw new Error('report_not_approved：当前报告尚未批准');",
            },
            text: '未批准、已撤销或 grant 绑定不匹配的报告在核心侧就被拦下，不会调用宿主交付接口；过期报告则已在上方有效期守卫中提前拦截。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/report-approval.ts',
              snippet: 'const delivery=await io.deliver(command.id,record.revision);',
              endSnippet: 'return {record:await io.load(command.id),delivery};',
            },
            text: '交付前再次复核存储事实、接收对象（local-device）与单文件范围（one-report-file），随后把控制权交给宿主 io.deliver 并读回带 effect 回执的最新记录。',
            simulationNote: '验收套件使用本地检查夹具模拟 confirmed 回执，核对未批拦截、首次交付（fresh: true）、跨运行重复交付去重（fresh: false）及过期拦截；本课程只交付到本机，不发送外部消息。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对审批守卫、交付去重与过期拦截',
        },
      },
    },
  },
];
