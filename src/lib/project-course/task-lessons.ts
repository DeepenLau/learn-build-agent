import type { ProjectLesson } from './guide';
import {
  taskSequenceStarter,
  taskSequenceProject,
  taskSerializableStarter,
  taskSerializableProject,
  taskCheckpointStarter,
  taskCheckpointProject,
  taskRecoveryStarter,
  taskRecoveryInitialProject,
  taskRecoveryProject,
  taskApprovalStarter,
  taskApprovalProject,
  taskRecoveryChallenge,
  durableTaskProject,
} from './task-projects';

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
  stage: 'S5',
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

export const taskLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'sequence-report-task',
    title: '按执行位置推进查询与报告',
    order: 700,
    check: 'task-order',
    starter: taskSequenceStarter,
    reference: taskSequenceProject,
    prerequisites: ['完成报告生成与审批；能找到 answerQuestion、composeReport 与 runReportCommand'],
    legacyTopics: ['1.2', '3.1', '5.1', '5.2', '5.3'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-run.ts', 'src/task-context.ts', 'src/report.ts'],
      intro: {
        summary: '本课在入口接入 task- 命令分发，并把 runProgress 的推进上限调整为最多两步，让程序按 query → report → approval 的明确顺序推进并在查询失败时转入 blocked。',
        scaffoldNotice: {
          text: '练习起点已提供 src/task-context.ts（捕获当前会话的来源摘要供任务沿用）、src/task-run.ts（内存任务入口）和 src/task-progress.ts 中的 advanceProgress，上一阶段的 src/report.ts 也已导出 composeReport。本课只修改 src/main.ts 与 src/task-progress.ts；持久任务检查点将在下一课展开，任务状态 JSON 序列化与校验在进阶课「只把可恢复的数据写进 JSON」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-progress.ts',
              snippet: 'export async function advanceProgress(state:TaskProgress,question:string,adapters:Adapters,instructions:string):Promise<TaskProgress>{',
              endSnippet: "  const {report}=await composeReport(question,state.facts,adapters);return {...state,report,position:'approval'};",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察 ordered 与 failed-query 检查项在起点中的失败现象。',
          expectedPhenomenon: 'src/main.ts 尚未拦截以 task- 开头的命令，且 src/task-progress.ts 的 runProgress 只循环一轮（step < 1），查完事实后停在 report 而未推进到 approval。',
          anchor: {
            target: 'starter',
            file: 'src/task-progress.ts',
            snippet: 'for(let step=0;step<1;step++){',
          },
        },
        notes: [
          {
            title: '为什么任务阶段顺序由程序规定，而不是交给模型循环决定？',
            body: '工具循环由模型在单次查询内决定调用哪些销售工具；多阶段业务任务（query → report → approval）由程序确定性推进，查询失败或比较缺一期时直接进入 blocked，防止用缺失事实继续撰写报告。',
          },
          {
            title: '本课停在 approval 代表已经持久化或登记审批了吗？',
            body: '还没有。本课只返回内存结果（persisted: false），先理清执行位置与前置依赖；任务检查点落盘和接入审批账本在后续课时逐步完成。',
          },
        ],
      },
      criteria: [
        {
          id: 'route-task-commands-in-main',
          label: '在 main 拦截 task- 命令并分发给 runTaskCommand',
          hint: '在 src/main.ts 导入 runTaskCommand，在原报告命令之前识别 action 以 "task-" 开头的对象，注册销售工具后调用 runTaskCommand，保留原有聊天、偏好与报告命令。',
          anyOf: ['runtaskcommand', 'task-', 'main.ts.*task', 'task-run'],
        },
        {
          id: 'advance-two-step-progress-loop',
          label: '在 runProgress 允许最多两轮推进到 approval',
          hint: '修改 src/task-progress.ts 的 runProgress，将有限循环上限从 step < 1 调整为 step < 2，仅在位置为 query 或 report 时推进，失败停在 blocked、报告完成停在 approval。',
          anyOf: ['step.*2', 'runprogress', '两轮', '两步', 'approval.*blocked'],
        },
      ],
      referencePrompt: '在 src/main.ts 导入 ./task-run 的 runTaskCommand，在原报告命令之前拦截 action 以 "task-" 开头的对象，调用一次 registerSales 后交给 runTaskCommand 处理；并把 src/task-progress.ts 中 runProgress 的有限循环上限从 step < 1 改为 step < 2，让正常任务按 query → report 推进并停在 approval，查询失败时在 blocked 停止。',
      assistant: {
        intentSummary: '已在 src/main.ts 接通 task- 命令入口，并在 src/task-progress.ts 将有限推进循环调整为最多两步。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "if(input && typeof input==='object' && 'action' in input && typeof input.action==='string' && input.action.startsWith('task-')) {",
              endSnippet: '  return runTaskCommand(input,adapters,instructions);',
            },
            text: 'task- 命令独立进入任务编排入口，普通聊天、偏好命令、preview-report 与单步审批命令继续沿用原有分支。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/task-progress.ts',
              snippet: 'for(let step=0;step<2;step++){',
              endSnippet: "  if(!['query','report'].includes(state.position))break;",
            },
            text: '每轮先核对当前执行位置：query 成功进入 report，report 复用已查事实调用 composeReport 进入 approval；查询失败时切到 blocked 并立即跳出，不会拿空事实请求写报告。',
            simulationNote: '验收套件会分别运行正常查询与华东失败场景，核对工具调用与 compose-report 顺序，以及失败转入 blocked 时零报告请求。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对两阶段顺序与 blocked 拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'serialize-task-state',
    title: '只把可恢复的数据写进 JSON',
    order: 710,
    check: 'task-json',
    starter: taskSerializableStarter,
    reference: taskSerializableProject,
    prerequisites: ['能按 query、report、approval、blocked 说明任务的下一步'],
    legacyTopics: ['5.4', '5.7', '13.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-contract.ts', 'src/task-context.ts', 'src/task-progress.ts'],
      intro: {
        summary: '本课接入 TaskAdapter 捕获非秘密运行身份，用严格的 taskSchema 校验任务检查点 JSON，拒绝未知版本、矛盾位置、密钥字段与事实篡改。',
        scaffoldNotice: {
          text: '练习起点已提供 src/task-contract.ts（定义 TaskAdapter 与包含 superRefine 位置一致性及 parseReport 复核的 taskSchema）和 src/task-snapshot.ts 骨架，但 readTaskState 目前仅用 as TaskState 断言，src/contracts.ts 和 src/task-run.ts 也尚未接入。本课修改 src/contracts.ts、src/task-snapshot.ts 与 src/task-run.ts；实际读写存储将在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-contract.ts',
              snippet: 'export const taskSchema=z.object({schema:z.literal(1),id:taskId,project:taskIdentity,runtime:taskRuntime,',
              endSnippet: ' if(state.report){try{parseReport(JSON.stringify(state.report),state.facts);}catch{invalid();}}',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，查看 json-snapshot 与多组坏 JSON 检查项为何全部失败。',
          expectedPhenomenon: 'src/contracts.ts 缺少 task 适配器字段，src/task-run.ts 尚未序列化结构化快照也不识别 task-validate，src/task-snapshot.ts 的 readTaskState 直接把任意输入强转成 TaskState。',
          anchor: {
            target: 'starter',
            file: 'src/task-snapshot.ts',
            snippet: 'return value as TaskState;',
          },
        },
        notes: [
          {
            title: '为什么任务检查点不能包含 API Key、Worker 或 AbortSignal？',
            body: 'AbortSignal、Worker、连接和计时器都是随进程消失的临时运行资源，恢复时会由新环境重建；模型密钥保存在宿主内存或环境变量中，任务 JSON 只记录非秘密的 runtime.mode 与 provider/model 身份，并用 .strict() 拦下额外 apiKey 字段。',
          },
          {
            title: '为什么 task-validate 要同时调用 parseReport？',
            body: '只靠 JSON.parse 或检查字段类型无法发现报告里的金额与已保存 facts 互相矛盾；taskSchema.superRefine 复用 parseReport 逐项比对报告事实与 state.facts，拦截被篡改的快照。',
          },
        ],
      },
      criteria: [
        {
          id: 'add-task-adapter-contract',
          label: '在 Adapters 增加可选 task 适配器',
          hint: '在 src/contracts.ts 导入 TaskAdapter 并为 Adapters 增加可选 task?: TaskAdapter 字段。',
          anyOf: ['taskadapter', 'contracts.ts.*task', 'adapters.*task'],
        },
        {
          id: 'strict-read-task-state',
          label: '用 taskSchema.safeParse 替换类型断言',
          hint: '在 src/task-snapshot.ts 的 readTaskState 中用 taskSchema.safeParse 校验结构、位置一致性与可选 id 匹配，失败抛出 task_invalid。',
          anyOf: ['taskschema', 'readtaskstate', 'task_invalid', 'safeparse'],
        },
        {
          id: 'serialize-and-validate-in-task-run',
          label: '在 task-run 构造校验快照并支持 task-validate',
          hint: '更新 src/task-run.ts：task-start 调用 createTaskState 与 runProgress 后经 readTaskState 校验并返回 json 字符串（persisted: false）；新增 task-validate 解码 JSON（坏 JSON 报 task_json）并经 readTaskState 校验。',
          anyOf: ['task-validate', 'createtaskstate', 'task_json', 'json.stringify'],
        },
      ],
      referencePrompt: '在 src/contracts.ts 导入 TaskAdapter 并为 Adapters 增加可选 task 字段；在 src/task-snapshot.ts 的 readTaskState 中用 taskSchema.safeParse 替换类型断言，同时校验可选 id 一致，失败抛出 task_invalid；更新 src/task-run.ts，让 task-start 使用 createTaskState、runProgress 与 readTaskState 生成校验后的 task 与 json 字符串（persisted: false），并新增 task-validate 分支先做 JSON.parse（失败抛 task_json）再经 readTaskState 校验。',
      assistant: {
        intentSummary: '已在 src/contracts.ts、src/task-snapshot.ts 与 src/task-run.ts 接通任务检查点序列化与严格 JSON 校验。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/task-snapshot.ts',
              snippet: 'const parsed=taskSchema.safeParse(value);',
              endSnippet: "if(!parsed.success||id!==undefined&&parsed.data.id!==id)throw new Error('task_invalid：检查点字段或执行位置无效，原记录未覆盖');",
            },
            text: '未知 schema 版本、缺失字段、额外密钥字段、执行位置与事实矛盾以及报告金额篡改都会在 readTaskState 处统一报 task_invalid。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/task-run.ts',
              snippet: "if(command.action==='task-validate'){let decoded:unknown;try{decoded=JSON.parse(command.json);}catch{throw new Error('task_json：检查点不是合法 JSON');}return {task:readTaskState(decoded),persisted:false};}",
            },
            text: '解码错误（task_json）与结构/语义校验错误（task_invalid）分层报错，且本课继续返回 persisted: false，诚实标明尚未写入持久存储。',
            simulationNote: '验收套件会依次送入合法快照、坏 JSON、schema 2、矛盾位置、额外 apiKey 与改金额报告六种样本核对拦截。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对任务快照序列化与非法 JSON 拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'save-task-checkpoint',
    title: '保存下一步并从新运行读回',
    order: 720,
    check: 'task-checkpoint',
    starter: taskCheckpointStarter,
    reference: taskCheckpointProject,
    prerequisites: ['完成「按执行位置推进查询与报告」，能按 query 与 report 阶段顺序推进任务并核对任务状态'],
    legacyTopics: ['5.5', '5.6', '5.12', '16.4'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-contract.ts', 'src/task-snapshot.ts', 'src/task-progress.ts'],
      intro: {
        summary: '本课在 src/task-run.ts 的阶段推进循环中接入真实 io.save 持久化，确保查到的事实和生成的报告按 revision 落盘后才返回 persisted: true，后续新运行恢复时不再重复查询。',
        scaffoldNotice: {
          text: '练习起点已在 src/task-run.ts 准备好 task-start、task-inspect、task-resume 命令、io.lock 与 io.load 读写以及源码与模式守卫，只在推进循环末尾用本地递增 revision 假装保存。本课只修改 src/task-run.ts 一处写入调用；源码与模式复核在进阶课「核对源码与配置后再恢复」拆解验证。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-run.ts',
              snippet: 'await io.lock(command.id);const context=await io.context();',
              endSnippet: 'envelope=await io.save(command.id,0,taskSchema.parse(state));return {task:state,revision:envelope.revision,persisted:true};',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察 query、fresh-read 与 compose-only 检查项在起点为何失败。',
          expectedPhenomenon: '起点在 task-resume 循环中只把局部变量 envelope.revision 加一，没有真正调用 io.save，新运行再次读取时任务仍停在旧的 query 位置。',
          anchor: {
            target: 'starter',
            file: 'src/task-run.ts',
            snippet: 'state=taskSchema.parse({...state,updatedAt:context.now});envelope={revision:envelope.revision+1,state};',
          },
        },
        notes: [
          {
            title: '任务检查点保存在哪里，运行锁和检查点有什么区别？',
            body: '网页端使用独立的任务存储键，本地导出包写入 .course-tasks/records.json。io.lock 只在当次运行内防止并发写乱同一任务，运行结束后释放，不保存模型连接；下次运行会重新获取锁并读回最新检查点。',
          },
          {
            title: '为什么恢复时数据变了仍保留旧事实，且冻结原会话摘要？',
            body: 'task-start 时会通过 captureTaskContext 冻结原会话的来源摘要，换到新会话后恢复任务仍按原范围查询且不污染新会话；一旦 query 阶段落盘为 report，后续恢复只生成缺失报告，不会重查工具覆盖已保存的事实。',
          },
        ],
      },
      criteria: [
        {
          id: 'persist-stage-via-io-save',
          label: '每完成一个阶段调用 io.save 落盘',
          hint: '在 src/task-run.ts 的推进循环内，将局部递增 envelope={revision:envelope.revision+1,state} 替换为 await io.save(command.id, envelope.revision, state)，并使用返回的最新 revision。',
          anyOf: ['io.save', 'await.*save', '真实.*保存', '持久化.*revision'],
        },
        {
          id: 'save-before-persisted-true',
          label: '保存成功后再推进下一步或返回 persisted',
          hint: '先用 taskSchema.parse 校验含最新 updatedAt 的状态，待 io.save 成功后才更新 envelope 并返回 persisted: true，不靠本地假递增冒充落盘。',
          anyOf: ['taskschema.parse', 'persisted', 'envelope.revision', '不.*假.*递增', '落盘'],
          allowNegated: true,
        },
      ],
      referencePrompt: '修改 src/task-run.ts 的 task-resume 推进循环：把本地假递增 envelope = { revision: envelope.revision + 1, state } 替换为 envelope = await io.save(command.id, envelope.revision, state)，确保每次经 taskSchema.parse 校验的状态真正持久化并拿到最新 revision 后再继续或返回 persisted: true。',
      assistant: {
        intentSummary: '已在 src/task-run.ts 的阶段推进循环中接入真实 io.save 与最新 revision 更新。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/task-run.ts',
              snippet: 'state=taskSchema.parse({...state,updatedAt:context.now});envelope=await io.save(command.id,envelope.revision,state);',
            },
            text: 'query 阶段完成后立即保存事实与 report 位置，report 阶段完成后保存正文与 approval 位置；若 io.save 失败则直接报错并保留旧检查点，不误报 persisted: true。',
            simulationNote: '验收套件会在 query 落盘后篡改数据源金额，验证 compose-only 恢复时零工具调用并沿用已保存的 1000 分与 a/b 来源，同时验证跨会话冻结上下文不串话。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对检查点落盘与跨运行恢复',
        },
      },
    },
  },
  {
    ...common,
    id: 'validate-task-resume',
    title: '核对源码与配置后再恢复',
    order: 730,
    check: 'task-resume',
    starter: taskRecoveryStarter,
    reference: taskRecoveryProject,
    prerequisites: ['能刷新后读回 query/report 检查点，并解释 revision 的作用'],
    legacyTopics: ['4.14', '5.7', '12.8', '16.4'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-contract.ts', 'src/task-snapshot.ts'],
      intermediate: taskRecoveryInitialProject,
      intro: {
        summary: '本课在 src/task-run.ts 恢复任务前补齐两道前置校验：比对工程源码摘要防止在改动后的代码上错跑旧任务检查点，并校验模型运行模式与真实模式配置防止缺 Key 时静默降级为模拟。',
        scaffoldNotice: {
          text: '练习起点已保留任务加锁、读写与 taskSchema 校验，但故意移除了 state.project 源码摘要比对，并把 requireModel 置为空函数。本课只修改 src/task-run.ts；把已生成报告接入审批账本与交付将在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-run.ts',
              snippet: 'let state=readTaskState(envelope.state,command.id);',
              endSnippet: 'const requireModel=()=>{};',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察 changed-source 与 real-block 两项恢复前守卫为何全部失败。',
          expectedPhenomenon: '起点跳过了 state.project 源码摘要核对和 requireModel 配置校验，源码变动或真实任务缺少模型配置时仍继续推进。',
          anchor: {
            target: 'starter',
            file: 'src/task-run.ts',
            snippet: 'const requireModel=()=>{};',
          },
        },
        notes: [
          {
            title: '为什么 task-inspect 允许查看缺配置的真实任务，而 task-resume 必须拦截？',
            body: '读取已有状态和继续调用模型是两件事。真实任务刷新后页面内存里的临时 API Key 已清空，用户仍应能通过 task-inspect 查看之前查到的事实；但执行 query 或 report 继续调用模型时，必须先重新配置对应供应商和模型，不能悄悄切回模拟模式冒充完成。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'verify-project-source-digest',
            label: '恢复前核对 state.project 源码摘要一致',
            hint: '在 src/task-run.ts 执行 readTaskState 之后立即比较 state.project 与当前宿主 project（含 projectId、version、sourceDigest），不一致时抛出 task_source_changed，不自动回滚代码也不修改原记录。',
            anyOf: ['task_source_changed', 'state.project', 'sourcedigest', '源码摘要'],
          },
        ],
        partialPrompt: '在 src/task-run.ts 的 readTaskState 之后立即补上工程身份与源码摘要校验：比较 JSON.stringify(state.project) 与 JSON.stringify(project)（包含 projectId、version 与 sourceDigest），不一致时立即抛出 task_source_changed 拒绝恢复，原记录保持不变。',
        intermediateAssistant: {
          intentSummary: '已在 src/task-run.ts 补齐 state.project 源码摘要一致性拦截，但 requireModel 仍是空函数，尚未拦截缺配置的真实任务静默切回模拟运行。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/task-run.ts',
                snippet: 'const requireModel=()=>{};',
              },
              text: '源码变动现已能在模型请求前报 task_source_changed 拦下，但当保存的任务检查点记录的是 real 模式而当前环境处于模拟模式或未配置有效模型时，resume 仍会继续执行。',
              simulationNote: '运行验收套件可以看到 changed-source 已变绿，real-block（真实任务不能静默改用模拟继续）仍为红。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件观察缺配置真实任务未被阻断的失败项',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'enforce-require-model-runtime-config',
            label: '在 requireModel 校验模式与真实配置',
            hint: '完善 src/task-run.ts 的 requireModel：核对 state.runtime.mode、state.runtime.model 与当前宿主一致，且真实模式下 context.runtime.configured 必须为 true，否则抛出 task_configuration（同时保持 task-inspect 仍可只读查看）。',
            anyOf: ['requiremodel', 'task_configuration', 'runtime.mode', 'configured', '静默.*模拟'],
          },
        ],
        referencePrompt: '完善 src/task-run.ts 的 requireModel：在进入需要模型的 query 或 report 阶段前核对 state.runtime.mode === context.runtime.mode、state.runtime.model 与 context.runtime.model 一致，且当 state.runtime.mode === "real" 时要求 context.runtime.configured 为 true，不满足时抛出 task_configuration；保留 task-inspect 在其前直接返回只读旧事实。',
        fullReferencePrompt: '在 src/task-run.ts 补齐两道恢复前校验：readTaskState 后立即核对 JSON.stringify(state.project) === JSON.stringify(project)，源码摘要或版本不一致时抛 task_source_changed；再完善 requireModel，在执行 query 或 report 前校验 state.runtime.mode、state.runtime.model 与当前宿主一致且真实模式下 context.runtime.configured 为 true，否则抛 task_configuration，同时让 task-inspect 继续支持只读查看。',
        fastForwardNote: '首轮提示词已经同时覆盖 state.project 源码摘要校验与 requireModel 的模式及真实配置校验，直接生成完整参考实现。若漏掉 requireModel 守卫，真实模式创建的任务检查点在刷新丢 Key 后会被静默切回模拟继续执行。',
        finalAssistant: {
          intentSummary: '已在 src/task-run.ts 补齐源码摘要与 requireModel 运行模式配置校验，两类失配都在零模型请求前拦截。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/task-run.ts',
                snippet: 'if(JSON.stringify(state.project)!==JSON.stringify(project))',
              },
              text: '版本号标签未变但任意源文件有改动时 sourceDigest 也会变化，程序立即抛出 task_source_changed 要求切回对应源码版本或开始新任务。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/task-run.ts',
                snippet: "const requireModel=()=>{if(state.runtime.mode!==context.runtime.mode||JSON.stringify(state.runtime.model)!==JSON.stringify(context.runtime.model)||state.runtime.mode==='real'&&!context.runtime.configured)throw new Error('task_configuration：需恢复任务原来的模式与有效模型配置；已有事实仍可读取');};",
              },
              text: 'requireModel 只在需要模型的 query/report 阶段调用，既保证 task-inspect 随时可读回旧事实，又杜绝真实任务在缺 Key 时静默降级为模拟。',
              simulationNote: '验收套件会分别注入损坏 schema、不匹配 ID、篡改 sourceDigest、真实模式只读查看、真实模式阻断恢复以及写盘失败场景。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对源码摘要与配置守卫全部变绿',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'resume-report-approval',
    title: '恢复待审批报告并复核当前决定',
    order: 740,
    check: 'task-approval',
    starter: taskApprovalStarter,
    reference: taskApprovalProject,
    prerequisites: ['完成「保存下一步并从新运行读回」和「交付已批准报告并核对实际文件」，能从检查点恢复任务并核对批准、撤销与幂等交付'],
    legacyTopics: ['11.3', '11.4', '11.5', '11.6', '11.7', '13.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/report-approval.ts', 'src/task-contract.ts'],
      intro: {
        summary: '本课打通持久任务检查点与报告审批账本：把已生成的报告登记为固定审批对象，在恢复时始终以报告账本中的可信决定与有效期为准推进审批、续期与交付。',
        scaffoldNotice: {
          text: '练习起点已在 src/report-approval.ts 导出 checkStored，并在 src/task-approval.ts 提供了 approvalSnapshot 与 readTaskReport，但 ensureTaskReport 仍是占位错误，src/task-run.ts 也尚未接入审批与交付分支。本课修改 src/task-approval.ts 与 src/task-run.ts；重建环境后核对未知交付回执在进阶课「重建运行环境并核对未知交付」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-approval.ts',
              snippet: 'export async function readTaskReport(state:TaskState,adapters:Adapters){',
              endSnippet: "export async function ensureTaskReport(_state:TaskState,_adapters:Adapters):Promise<ReportRecord>{throw new Error('task_approval_unimplemented');}",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察 pending、reject、approve、revoke、expire 与 deliver 等审批恢复检查项为何全部失败。',
          expectedPhenomenon: 'src/task-approval.ts 的 ensureTaskReport 尚未实现，src/task-run.ts 也缺少 task-request 命令以及 approval/delivery 推进分支，推进到 approval 后便停止。',
          anchor: {
            target: 'starter',
            file: 'src/task-approval.ts',
            snippet: "export async function ensureTaskReport(_state:TaskState,_adapters:Adapters):Promise<ReportRecord>{throw new Error('task_approval_unimplemented');}",
          },
        },
        notes: [
          {
            title: '为什么审批元数据写回任务检查点后，恢复时仍要重读报告账本？',
            body: '任务 JSON 中的 approval 字段只是方便查看的快照；真正的可信用户决定（grant）和交付效果记录保存在报告账本中。恢复时必须重新调用 readTaskReport 和 runReportCommand 同步最新批准、拒绝、撤销或过期状态，绝不轻信任务 JSON 里旧的 approved 字样。',
          },
        ],
      },
      criteria: [
        {
          id: 'implement-ensure-task-report',
          label: '实现 ensureTaskReport 登记已生成报告',
          hint: '在 src/task-approval.ts 实现 ensureTaskReport：先调 readTaskReport 复用已有记录，若 state.approval 存在却缺记录抛 task_report_missing，否则用已保存的 state.report 与 state.facts 按 revision 0 写入 pending 报告审批对象（不重调模型）。',
          anyOf: ['ensuretaskreport', 'task-approval', 'state.report', 'task_report_missing'],
        },
        {
          id: 'add-task-request-and-inspect-check',
          label: '在 task-run 支持 task-request 续期与完成态复核',
          hint: '在 src/task-run.ts 增加 task-request 命令（已有非 not_started 交付记录时报 task_effect_recorded，换新 requestId 调用 runReportCommand request 重回 pending），并在 task-inspect 复核完成态与交付账本一致。',
          anyOf: ['task-request', 'task_effect_recorded', 'task_effect_mismatch', '重新请求'],
        },
        {
          id: 'advance-approval-and-delivery-in-task-run',
          label: '在推进循环同步可信决定与交付回执',
          hint: '在 src/task-run.ts 的推进循环处理 approval/delivery/complete/needs-review：优先采纳已有 confirmed/requested/unknown 效果记录，否则校验有效期、通过 runReportCommand 同步可信 grant 决定，批准后进入 delivery 再调 deliver 并同步回执状态。',
          anyOf: ['runreportcommand', 'approvalsnapshot', 'report_expired', 'delivery'],
        },
      ],
      referencePrompt: '在 src/task-approval.ts 实现 ensureTaskReport：先调 readTaskReport 复用已有审批记录，若 state.approval 已存在却找不到记录则抛 task_report_missing，否则用任务检查点已保存的 report、facts、project 与 300000ms 有效期按 revision 0 登记 pending 审批对象（不重调模型）；在 src/task-run.ts 接入 approvalSnapshot、ensureTaskReport、readTaskReport 与 runReportCommand，新增 task-request 续期命令（已有非 not_started 效果时报 task_effect_recorded），在 task-inspect 核对完成态与交付回执一致，并在推进循环中处理 approval 与 delivery 分支：复用已有 confirmed/requested/unknown 效果、检查过期（report_expired）、同步可信 grant 决定并在合法批准后调用 deliver 更新任务状态。',
      assistant: {
        intentSummary: '已在 src/task-approval.ts 与 src/task-run.ts 打通任务检查点与报告审批账本的登记、复核、续期与幂等交付。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/task-approval.ts',
              snippet: 'export async function ensureTaskReport(state:TaskState,adapters:Adapters){',
              endSnippet: "return io.save(subject.reportId,0,{subject,expected:state.facts,status:'pending'});",
            },
            text: '审批对象直接复用任务检查点中已保存的 report 和 facts，即使审批登记失败重试也不会重新查询或重写正文。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/task-run.ts',
              snippet: "if(command.action==='task-request'){",
              endSnippet: "state={...state,approval:approvalSnapshot(record),position:'approval',updatedAt:context.now};envelope=await io.save(command.id,envelope.revision,taskSchema.parse(state));return {task:state,revision:envelope.revision,persisted:true};",
            },
            text: '拒绝、撤销、取消或过期后必须通过 task-request 使用新 requestId 重新发起审批，且已有交付记录时禁止重新请求。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/task-run.ts',
              snippet: "if(record.effect&&['confirmed','requested','unknown'].includes(record.effect.status)){",
              endSnippet: "state={...state,approval:approvalSnapshot(record),position:record.effect.status==='confirmed'?'complete':'needs-review'};",
            },
            text: '恢复时先核对报告账本中的已有效果与可信 grant，批准才推进至 delivery 并执行 deliver，已确认的交付在新运行恢复时直接复用原回执。',
            simulationNote: '验收套件会完整串联 pending、reject、renew、approve、revoke、cancel、expire、deliver 与 repeat 全部流转，核对零模型重跑与单次实际交付。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对审批恢复与交付流转全部变绿',
        },
      },
    },
  },
  {
    ...common,
    id: 'recover-task-without-replay',
    title: '重建运行环境并核对未知交付',
    order: 750,
    check: 'task-challenge',
    starter: taskRecoveryChallenge,
    reference: durableTaskProject,
    prerequisites: ['能从待审批任务恢复到交付，且会核对实际文件与稳定回执'],
    legacyTopics: ['5.8', '5.9', '5.12', '11.6', '11.7', '16.13'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/task-approval.ts', 'src/report-approval.ts', 'src/task-contract.ts'],
      intro: {
        summary: '本课是持久任务阶段挑战：先运行验收定位确认已交付或确认丢失（unknown）后恢复仍重复进入交付分支的回归缺陷，再独立拟定最小修复指令恢复副作用短路保护。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的检查点校验、审批续期与运行锁逻辑，只在 src/task-run.ts 中削弱了对已有效果状态的短路判定。请先运行验收套件对比 repeat 与 unknown-repeat 的交付调用次数（deliveries）与目标执行位置，再拟定最小修复提示词，不要靠删除记录或重批来绕过未知状态。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-run.ts',
              snippet: 'let record=state.approval?await readTaskReport(state,adapters):await ensureTaskReport(state,adapters);',
              endSnippet: "state={...state,approval:approvalSnapshot(record),position:record.effect.status==='confirmed'?'complete':'needs-review'};",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，查看 repeat 与 unknown-repeat 检查项为何在已有效果记录时仍失败。',
          expectedPhenomenon: '起点把已有效果状态白名单替换成了空数组 ([] as string[])，导致 confirmed、requested 与 unknown 三种状态没有短路复用记录，反而继续往下检查授权或尝试再次调用交付端。',
          anchor: {
            target: 'starter',
            file: 'src/task-run.ts',
            snippet: 'if(record.effect&&([] as string[]).includes(record.effect.status)){',
          },
        },
        notes: [
          {
            title: '本地独立运行遇到进程硬退出残留锁怎么办？',
            body: '本地锁记录 PID 与随机 token。确认旧进程已退出时，宿主复核 owner 后会自动回收；活进程锁不会被删除。若锁文件损坏无法确认所有者，宿主会保留锁并报出路径，需先停止该目录所有服务并备份锁文件后再清理。',
          },
          {
            title: '四种交付回执在恢复时各自怎么处理？',
            body: 'confirmed 直接标为 complete 并复用原回执；浏览器 requested 与确认丢失的 unknown 都停在 needs-review 等待人工打开文件核对，不再次调用交付端，也不能通过 task-request 重新审批清除不确定性；只有明确的 not_started 才允许在原授权仍有效时重试。',
          },
        ],
      },
      criteria: [
        {
          id: 'short-circuit-recorded-effects',
          label: '恢复 confirmed、requested、unknown 时短路复用记录',
          hint: '修改 src/task-run.ts，将空数组替换为 ["confirmed", "requested", "unknown"]，使已确认交付直接归为 complete，requested 与 unknown 停在 needs-review 且不再调用交付端。',
          anyOf: ['confirmed.*requested.*unknown', 'needs-review', '已知.*回执', '不.*调用.*交付', '复用.*回执'],
          allowNegated: true,
        },
        {
          id: 'only-retry-not-started-no-reapprove',
          label: '仅允许 not_started 在有效授权下重试',
          hint: '保持 unknown 和 requested 不被重新审批覆盖，仅在明确未开始（not_started）且原批准未过期未撤销时继续进入交付流程。',
          anyOf: ['not_started', '人工核对', 'task-run', '空数组', '未知交付'],
        },
      ],
      referencePrompt: '只修复 src/task-run.ts 中已有交付效果的判断条件：把 ([] as string[]).includes(record.effect.status) 恢复为 ["confirmed", "requested", "unknown"].includes(record.effect.status)，使 confirmed 直接同步为 complete、requested 与 unknown 停在 needs-review 等待人工核对且不再次调用交付端，仅明确 not_started 在有效授权下才可重试。',
      assistant: {
        intentSummary: '已恢复 src/task-run.ts 对 confirmed、requested 与 unknown 效果记录的短路复用，消除重复进入交付分支的风险。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/task-run.ts',
              snippet: "if(record.effect&&['confirmed','requested','unknown'].includes(record.effect.status)){",
              endSnippet: "state={...state,approval:approvalSnapshot(record),position:record.effect.status==='confirmed'?'complete':'needs-review'};",
            },
            text: '核心先依据报告账本中的持久效果记录决定恢复位置，confirmed 复用原回执进入 complete，requested 和 unknown 停在 needs-review 提醒人工核对实际文件，deliveries 保持为 0。',
            simulationNote: '验收套件覆盖已确认复用（repeat）、确认丢失后停在 needs-review（unknown-deliver / unknown-repeat）以及禁止重新审批覆盖（unknown-request）；可下载工程到本地重启服务单独复验跨进程恢复。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行持久任务挑战验收套件确认全部边界变绿',
        },
      },
    },
  },
];
