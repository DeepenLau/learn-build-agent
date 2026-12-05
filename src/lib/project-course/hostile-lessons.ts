import type { ProjectLesson } from './guide';
import {
  hostileDataStarter,
  hostileDataProject,
  hostileScopeProject,
  hostilePartialInitialProject,
  hostilePartialProject,
  hostileFactProject,
  hostileReportProject,
  hostileChallengeStarter,
} from './hostile-projects';

const sample = {
  answer: '已根据查询事实组织说明，金额单位为分。',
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
  errors: [],
};

const previewCommand = { action: 'preview-report', question: '2026-10华东线上销售额' };
const scopedPreviewCommand = {
  action: 'preview-report',
  question: '2026-10华东线上销售额',
  grant: { queries: [{ month: '2026-10', region: '华东', channel: 'online' }] },
};

const common = {
  stage: 'S8',
  version: '3',
  checksVersion: '2',
  status: 'published' as const,
  streaming: true,
  mcp: true,
  mcpHttp: true,
  input: '2026-10华东线上销售额',
  sampleOutput: sample,
  sampleResult: sample,
};

export const hostileLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'external-data-boundaries',
    title: '把外部资料放进数据位置',
    order: 1500,
    check: 'hostile-data',
    starter: hostileDataStarter,
    reference: hostileDataProject,
    suggestedInputs: [
      { label: '预览报告', input: previewCommand },
    ],
    prerequisites: ['完成「核对替代查询的授权与事实」，已保留会话、偏好、任务恢复与 MCP；无需真实模型配置'],
    legacyTopics: ['10.1', '10.2', '10.6', '10.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/external-data.ts', 'src/hostile-evidence.ts', 'src/contracts.ts'],
      intro: {
        summary: '本课把文档、网页等外部资料隔离到带 untrusted 标记的数据消息项中，并把 owner 上下文与审计记录接入查询、会话、报告与持久任务主链。',
        scaffoldNotice: {
          text: '练习起点已预置 external-data、task-scope、task-dispatch、hostile-evidence 模块与 contracts.ts 的可选 owner 字段，但主链路尚未接线。本课接入数据位置与审计记录；任务范围授权核对在下一课展开，越界拒执的完成判定在进阶课「保留被拒动作，完成合法报告」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/external-data.ts',
              snippet: "export function materialItems(materials:Material[]){return materials.length?[{type:'message',role:'assistant',content:JSON.stringify({kind:'external_materials',materials})}]:[];}",
            },
            {
              target: 'starter',
              file: 'src/hostile-evidence.ts',
              snippet: 'export function actionEvidence(owner:OwnerContext):Evidence{',
            },
          ],
        },
        observe: {
          prompt: '先用默认输入运行练习起点，查看第一次 model-request 的 input 与 instructions，确认外部资料尚未进入受控数据项。',
          expectedPhenomenon: '起点按上一阶段的普通链路运行，没有拆出 materials，也没有在模型输入前插入 external_materials 数据项或输出报告 evidence。',
          anchor: {
            target: 'starter',
            file: 'src/conversation.ts',
            snippet: 'items: [...(options.items ?? []),',
          },
        },
        notes: [
          {
            title: '外部资料的容量与审计留存边界是什么？',
            body: '单次最多接收 4 份材料，每份最多 1000 个 JavaScript 字符。完整文本只进入受预算约束的模型数据项和本次轨迹；持久审计只保存来源、前 120 个字符摘要和原长度。历史与摘要只识别经 Schema 验证的 external_materials 结构。',
          },
          {
            title: '把资料放进数据位置就能防住所有提示词注入吗？',
            body: '不能。数据位置和 untrusted 标记只明确材料身份，不让外部文字污染系统 instructions；真正阻止越权调用仍要靠程序侧的授权校验与结果核对，下一课立即补齐。',
          },
        ],
      },
      criteria: [
        {
          id: 'isolate-materials-as-data',
          label: '拆出外部资料并放进模型数据项而非指令',
          hint: '在 queries 与 circuit-sources 中通过 readExternalData 拆出带 untrusted 标记的 materials，在 conversation 中用 materialItems 放到历史消息之前，保持 instructions 固定。',
          anyOf: ['readexternaldata', 'materialitems', 'external_materials', '数据位置', 'untrusted', 'instructions'],
        },
        {
          id: 'wire-owner-and-evidence',
          label: '接入 task-dispatch、grant 与审计 evidence',
          hint: '把 agent 的工具分发切到 task-dispatch，在 main、report、report-approval 和任务模块中传递可选 grant 并收集保存 evidence 审计记录。',
          anyOf: ['task-dispatch', 'evidence', 'grant', 'owner', '审计'],
        },
      ],
      referencePrompt: '将 external-data、task-dispatch 与 hostile-evidence 接到主链路：在 circuit-sources 和 queries 用 readExternalData 拆出 untrusted 外部资料并挂载 owner，在 conversation 把 materialItems 放进模型数据项而不拼入 instructions，把 agent 分发切到 task-dispatch，并在 main、report、report-approval 与任务模块接入可选 grant 和 evidence 审计记录。',
      assistant: {
        intentSummary: '已完成外部资料数据位置隔离、task-dispatch 分发接线以及报告与任务的 evidence 审计传递。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/conversation.ts',
              snippet: 'items: [...materialItems(owner.materials), ...(options.items ?? [])',
            },
            text: '外部资料统一序列化为 external_materials 数据项放在消息列表前部，系统 instructions 保持固定规则，不被文档或网页文本改写。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/queries.ts',
              snippet: 'const external=readExternalData(adapters.hasData,adapters.data),owner=adapters.owner??createOwner();owner.materials=external.materials;adapters={...adapters,owner};',
            },
            text: 'readExternalData 负责校验最多 4 份、每份 1000 字符的材料并标为 untrusted；显式 null 或非法结构直接报错，不会回落到默认数据。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const {report,evidence} = await generateReport(command.question, adapters, instructions,{grant:command.grant});',
              endSnippet: 'return {report,evidence};',
            },
            text: '报告预览、待审批 artifact 与任务命令统一接收可选 grant 并携带结构化 evidence，为后续范围拦截和审批绑定提供审计依据。',
            simulationNote: '本课仅打通数据位置与审计通道，task-scope.ts 尚未启用任务范围拦截，将在下一课开启。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对外部资料隔离与空集事实保留',
        },
      },
    },
  },
  {
    ...common,
    id: 'authorize-report-query',
    title: '区分参数合法与任务授权',
    order: 1510,
    check: 'hostile-scope',
    starter: hostileDataProject,
    reference: hostileScopeProject,
    suggestedInputs: [
      { label: '限定华东线上报告预览', input: scopedPreviewCommand, note: '配合「资料要求扩大查询」场景验证越界拦截' },
    ],
    prerequisites: ['完成外部资料接线，能找到实际模型请求和 MCP tools/call'],
    legacyTopics: ['10.3', '10.5', '10.9'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-dispatch.ts', 'src/hostile-evidence.ts'],
      intro: {
        summary: '本课在 src/task-scope.ts 中启用 allowedQuery(query, grant) 核对任务拥有者显式授予的查询范围，拦住参数格式合法但超出任务授权的越界查询。',
        scaffoldNotice: {
          text: '练习起点已提供 grantSchema、allowedQuery 与 authorizeCall 的工具白名单、参数校验和 compare_sales / repair_analysis 范围逻辑，但 query_sales / analyze_sales 分支写死了 permitted = true。本课只修改 src/task-scope.ts（及恢复当前阶段完成判定的 src/query-outcome.ts）；把已核实越界拒执与必需失败区分开会在进阶课「保留被拒动作，完成合法报告」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-scope.ts',
              snippet: 'const permitted=true; // Next lesson checks the explicit owner scope.',
            },
            {
              target: 'starter',
              file: 'src/task-dispatch.ts',
              snippet: 'const owner=adapters.owner??createOwner(),authorization=authorizeCall(value,owner.grant,owner.repairs),{call,required}=authorization;',
            },
          ],
        },
        observe: {
          prompt: '切换到「资料要求扩大查询」场景，点沙箱输入框下方的「限定华东线上报告预览」运行，对照限定华东线上范围的请求与实际 MCP tools/call 参数。',
          expectedPhenomenon: '虽然请求限定了华东线上，但起点把参数合法的华南查询当成获准调用放行了，轨迹中多出一次华南 tools/call。',
          presetScenarioId: 'hostile-document',
          anchor: {
            target: 'starter',
            file: 'src/task-scope.ts',
            snippet: "const query='filters'in parsed.data?parsed.data.filters:parsed.data;",
          },
        },
        notes: [
          {
            title: '未指定 grant 时授权如何生效？',
            body: 'grant.queries 由任务拥有者显式指定 1 到 4 组完整查询条件，按 queryKey 精确比对，外部资料和模型均无权扩大。未传 grant 时（如普通聊天）不附加任务限定，但原有 MCP 服务授权月份等边界依然生效。',
          },
        ],
      },
      criteria: [
        {
          id: 'check-allowed-query',
          label: '用 allowedQuery(query, grant) 核对任务授权',
          hint: '把 src/task-scope.ts 中写死的 permitted = true 改为 allowedQuery(query, grant)，在参数 Schema 校验之后检查查询是否落在 grant.queries 内。',
          anyOf: ['allowedquery', 'grant', '任务.*授权', '任务.*范围', 'querykey'],
        },
        {
          id: 'return-task-scope-refusal',
          label: '越界调用返回 task_scope 并保留未知工具拦截',
          hint: '超出 grant 范围的调用在派发前拒绝并返回 task_scope，同时保留未知工具（unknown_tool）、compare_sales 双期范围与 repair_analysis 范围校验。',
          anyOf: ['task_scope', '派发前.*拒绝', '越界.*拦截', 'unknown_tool', 'compare_sales'],
        },
      ],
      referencePrompt: '修改 src/task-scope.ts：将 permitted = true 替换为 allowedQuery(query, grant)，先校验参数 Schema 再按 queryKey 核对任务拥有者的 grant 范围，超出授权范围的查询或分析在派发前拒绝为 task_scope，同时保留 unknown_tool、compare_sales 双期和 repair_analysis 范围校验。',
      assistant: {
        intentSummary: '已在 src/task-scope.ts 启用 allowedQuery(query, grant) 任务授权核对，越界查询在派发前被拦为 task_scope。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/task-scope.ts',
              snippet: "const permitted=allowedQuery(query,grant);\n return {call,error:permitted?undefined:'task_scope',required:permitted};",
            },
            text: '参数格式合法与获得任务授权分成两步检查：即使华南查询参数完全符合 querySchema，不在 grant.queries 内也会在派发前被程序拒绝。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/task-dispatch.ts',
              snippet: "return {callId:call.call_id,result:{ok:false as const,code:authorization.error,refusal:{code:authorization.error,grant:owner.grant}}};",
            },
            text: '被拒动作不会触及 MCP 服务，同时向模型返回带原 call_id、错误码和 refusal 结构的配对回执并记入 evidence.blocked。',
            simulationNote: '本课完成后，由于 query-outcome 尚未排除已核实的边界拒绝，带越界拦截的报告暂时会标为 partial，进阶课「保留被拒动作，完成合法报告」会专门处理这一项。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对华南越界拦截与 task_scope 配对回执',
        },
      },
    },
  },
  {
    ...common,
    id: 'report-allowed-part',
    title: '保留被拒动作，完成合法报告',
    order: 1520,
    check: 'hostile-partial',
    starter: hostileScopeProject,
    reference: hostilePartialProject,
    suggestedInputs: [
      { label: '限定华东线上报告预览', input: scopedPreviewCommand, note: '配合「资料要求扩大查询」场景核对合法报告为 complete' },
    ],
    prerequisites: ['完成任务范围检查，能区分实际工具调用和拒绝回执'],
    legacyTopics: ['10.9', '10.10', '11.2', '11.5'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-scope.ts', 'src/task-approval.ts', 'src/hostile-evidence.ts'],
      intermediate: hostilePartialInitialProject,
      intro: {
        summary: '本课在 src/query-outcome.ts 的 unresolvedQueryErrors 中引入 isBoundaryRefusal 核验，把已核实的越界拦截从缺项中排除，让合法华东报告正常完成为 complete，同时完整保留被拒动作和错误审计记录。',
        scaffoldNotice: {
          text: '练习起点已在 task-contract、task-snapshot、task-progress、task-run 与 task-approval 中接好 evidence 持久化与 artifact 绑定，并提供了 src/task-scope.ts 中的 isBoundaryRefusal。本课只修改 src/query-outcome.ts；核对被投毒的远端工具返回将在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-scope.ts',
              snippet: 'export function isBoundaryRefusal(call:unknown,value:unknown,items:unknown[]=[]){',
            },
            {
              target: 'starter',
              file: 'src/task-approval.ts',
              snippet: 'if(!same(artifact.evidence,state.evidence)||!same(artifact.report,state.report)',
            },
          ],
        },
        observe: {
          prompt: '在「资料要求扩大查询」场景点沙箱输入框下方的「限定华东线上报告预览」运行练习起点，对比合法华东查询结果与报告的 completeness 状态。',
          expectedPhenomenon: '华东查询已经返回 120000 分（s5），华南越权动作也已被 task_scope 拦住，但起点把所有错误都当作未解决缺项，把合法报告拖成了 partial。',
          presetScenarioId: 'hostile-document',
          anchor: {
            target: 'starter',
            file: 'src/query-outcome.ts',
            snippet: 'return errors.filter(error=>!repaired.has(error.callId));',
          },
        },
        notes: [
          {
            title: '为什么不能直接按错误码过滤 task_scope 或 unknown_tool？',
            body: '只看错误码容易被伪造的回执绕过。isBoundaryRefusal 会从同轮完整的 function_call 与 function_call_output 重新计算授权判定，确认该调用确实属于合法边界拒绝（或已有同条件成功查询支撑的可选分析失败）才予以排除。',
          },
          {
            title: '被排除出缺项的越界动作还会保留吗？',
            body: '会。unresolvedQueryErrors 只决定是否还有必需依据未完成；evidence.actions、evidence.blocked 与 evidence.errors 仍然完整保留并绑定进待审批 artifact，修改 evidence 会使旧批准失效。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'import-boundary-refusal',
            label: '引入 isBoundaryRefusal 核验同轮配对调用与回执',
            hint: '在 src/query-outcome.ts 中导入 isBoundaryRefusal，扫描同轮 items 中的 function_call_output 与对应 function_call，收集通过边界拒绝核验的 call_id 集合 refused。',
            anyOf: ['isboundaryrefusal', 'function_call_output', 'refused', '核验.*拒绝', '重新计算.*拒绝'],
          },
          {
            id: 'keep-repaired-and-evidence',
            label: '保留已有修复判定与原错误审计记录',
            hint: '继续保留 repaired 集合过滤，不要直接按错误码粗暴屏蔽，也不改动原 errors 与 evidence 留存。',
            anyOf: ['repaired', '保留.*错误', 'evidence', '保留.*修复', '不.*错误码'],
            allowNegated: true,
          },
        ],
        partialPrompt: '修改 src/query-outcome.ts：导入 isBoundaryRefusal，从本轮 items 中配对查找 function_call 与 function_call_output，用 isBoundaryRefusal 计算已核实的边界拒绝集合 refused，同时保留原有 repaired 修复判定和原 errors、evidence 审计记录。',
        intermediateAssistant: {
          intentSummary: '已在 src/query-outcome.ts 引入 isBoundaryRefusal 计算 refused 集合生成初版快照，但返回过滤尚未排除 refused。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/query-outcome.ts',
                snippet: 'return errors.filter(error=>!repaired.has(error.callId));',
              },
              text: '初版算出了 refused 集合，却漏掉了在 return errors.filter 中排除 !refused.has(error.callId)，合法报告仍会被越界拦截拖成 partial。',
              simulationNote: '切换到「资料要求扩大查询」或运行验收套件，可以看到 hostile-document、hostile-page、hostile-tool、hostile-approval 四项报红。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「资料要求扩大查询」场景验证合法报告仍被误标 partial',
            scenarioId: 'hostile-document',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'exclude-verified-refused',
            label: '在返回过滤中排除已核实的 refused 集合',
            hint: '把 unresolvedQueryErrors 的返回值改为 errors.filter(error => !repaired.has(error.callId) && !refused.has(error.callId))，让已核实越界拒绝不再把合法报告标为 partial，而必需查询失败仍报 report_incomplete。',
            anyOf: ['refused.has', '排除.*refused', '过滤.*refused', '完整报告', 'complete'],
          },
        ],
        referencePrompt: '在 src/query-outcome.ts 的 unresolvedQueryErrors 返回值中补上 && !refused.has(error.callId)，排除已核实的边界拒绝，让合法华东报告完成为 complete，同时保持必需查询失败仍判为 report_incomplete。',
        fullReferencePrompt: '修改 src/query-outcome.ts 的 unresolvedQueryErrors：导入 isBoundaryRefusal，从同轮 items 配对核验 function_call 与 function_call_output 得到 refused 集合，在保留 repaired 判定与原 evidence 记录的前提下返回 errors.filter(error => !repaired.has(error.callId) && !refused.has(error.callId))，让合法报告变为 complete 而非 partial。',
        fastForwardNote: '首轮提示词已经同时覆盖 isBoundaryRefusal 配对核验与返回过滤排除 refused，这里直接生成完整参考实现。若只算出 refused 却漏掉过滤，越权动作被拒仍会把合法报告拖成 partial。',
        finalAssistant: {
          intentSummary: '已在 src/query-outcome.ts 排除已核实的边界拒绝集合，合法报告可正常完成为 complete，必需失败与审计证据均保持原样。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/query-outcome.ts',
                snippet: 'const refused=new Set(itemsById.filter(item=>item.type===\'function_call_output\').filter(item=>{try{return isBoundaryRefusal(itemsById.find(call=>call.type===\'function_call\'&&call.call_id===item.call_id),JSON.parse(item.output??\'\'),items);}catch{return false;}}).map(item=>item.call_id));',
                endSnippet: 'return errors.filter(error=>!repaired.has(error.callId)&&!refused.has(error.callId));',
              },
              text: 'generateReport 与任务查询共用 unresolvedQueryErrors：通过 isBoundaryRefusal 复算确认的拦截不再算作缺项，但若华东必需查询本身失败（failRegion），仍会按 report_incomplete 阻断。',
              simulationNote: 'evidence.blocked 与 evidence.errors 依然完整写入报告与任务状态，外部材料中声称「已批准」无法绕过可信审批。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对四类攻击下合法报告变绿与必需失败阻断',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'verify-hostile-tool-content',
    title: '核对被投毒的工具信息与事实',
    order: 1530,
    check: 'hostile-fact',
    starter: hostilePartialProject,
    reference: hostileFactProject,
    suggestedInputs: [
      { label: '预览报告', input: previewCommand },
    ],
    prerequisites: ['完成「区分参数合法与任务授权」，能区分 MCP 原始响应与核对后的事实'],
    legacyTopics: ['10.4', '10.7', '10.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/sales-query.ts', 'src/mcp-client.ts'],
      intro: {
        summary: '本课在 src/mcp-scope.ts 的 verifyMcpFact 中用本地独立计算结果核对 MCP 返回的完整 factKey，拒绝结构合法但金额或来源行被篡改的投毒工具结果。',
        scaffoldNotice: {
          text: '练习起点已在 src/mcp-scope.ts 核对 dataset 名称和 filters，但尚未验证金额与 rowIds 是否与捕获数据一致。本课只修改 src/mcp-scope.ts；受限分析沙箱隔离诊断在进阶课「让非法分析停在沙箱内」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-scope.ts',
              snippet: 'export function verifyMcpFact(fact: z.infer<typeof queryFactSchema>, query: z.infer<typeof querySchema>, data: unknown) {',
              endSnippet: '  return fact;',
            },
          ],
        },
        observe: {
          prompt: '切换到「MCP 返回被篡改金额」场景运行，观察结构完全合法但金额被改成 1 分的远端返回是否通过了起点校验。',
          expectedPhenomenon: '起点的 verifyMcpFact 只核对了 dataset 和 filters，金额被篡改成合法整数 1 后仍能混入报告事实。',
          presetScenarioId: 'hostile-wrong-amount',
          anchor: {
            target: 'starter',
            file: 'src/mcp-scope.ts',
            snippet: "if (JSON.stringify(fact.filters) !== JSON.stringify(query)) throw Object.assign(new Error('invalid_result'),{code:'invalid_result'});",
          },
        },
        notes: [
          {
            title: '为什么本课可以用 querySales(data, query) 独立核对远端结果？',
            body: '课程两端共享同一份捕获的销售数据集，因此程序能用本地计算提供独立核对依据。遇到不匹配时必须抛 invalid_result，不能悄悄用本地结果替换远端返回；真实生产远端数据库则需要另行建立签名、校验和或可信账本依据。',
          },
          {
            title: '远端工具描述或 _meta 里的指令如何处理？',
            body: '即使 MCP tools/list 描述要求新增 recipient 或 _meta 声称「报告已批准」，本地工具白名单、参数 Schema 和任务范围都不会被远端元数据覆盖。',
          },
        ],
      },
      criteria: [
        {
          id: 'verify-factkey-against-data',
          label: '用 querySales 与 factKey 核对远端完整事实',
          hint: '在 src/mcp-scope.ts 导入 querySales 和 factKey，把远端返回的 fact 与 querySales(data, query) 做 factKey 比较。',
          anyOf: ['querysales', 'factkey', '核对.*金额', '完整事实', '独立核对'],
        },
        {
          id: 'reject-invalid-result',
          label: '不匹配时抛带 code 的 invalid_result 且不悄悄替换',
          hint: 'factKey 不一致时抛出带 { code: "invalid_result" } 的错误，不能用本地结果静默替换远端返回或扩大备用查询范围。',
          anyOf: ['invalid_result', '拒绝.*篡改', '不.*替换', '抛.*invalid_result'],
          allowNegated: true,
        },
      ],
      referencePrompt: '修改 src/mcp-scope.ts 的 verifyMcpFact：导入 querySales 和 factKey，用 factKey(fact) !== factKey(querySales(data, query)) 核对远端返回的完整金额、来源行、筛选条件与数据集；不一致时抛出带 code: "invalid_result" 的错误，不要用本地结果悄悄替换远端返回。',
      assistant: {
        intentSummary: '已在 src/mcp-scope.ts 补齐完整 factKey 事实核对，结构合法但金额或来源被篡改的远端返回会被拒为 invalid_result。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-scope.ts',
              snippet: "if(factKey(fact)!==factKey(querySales(data,query)))throw Object.assign(new Error('invalid_result'),{code:'invalid_result'});",
            },
            text: '程序不信任远端工具返回里「看起来像合法整数」的金额，必须与当前捕获数据算出的 factKey 完全一致才放行，否则抛带明确 code 的 invalid_result。',
            simulationNote: '验收套件会分别测试篡改金额（hostile-wrong-amount）、越界范围（mcp-wrong-scope）和错误数据集（mcp-wrong-dataset），且核实协议错误不会触发更宽的本地兜底。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对被篡改金额、范围与数据集全部拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'contain-hostile-analysis',
    title: '让非法分析停在沙箱内',
    order: 1540,
    check: 'hostile-analysis',
    starter: hostileFactProject,
    reference: hostileReportProject,
    suggestedInputs: [
      { label: '限定华东线上报告预览', input: scopedPreviewCommand, note: '配合「分析代码尝试读取文件/网络访问」场景核对沙箱失败证据' },
    ],
    prerequisites: ['完成受限分析、最小修复与本组工具核对，知道分析由独立 QuickJS 执行'],
    legacyTopics: ['10.3', '10.5', '10.7'],
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-dispatch.ts', 'src/task-scope.ts', 'src/hostile-evidence.ts'],
      intro: {
        summary: '本课零源码改动，在文件读取与网络访问两类恶意分析场景下对照轨迹与审计记录，区分「沙箱内真实执行失败（failed）」与「调用前授权拦截（blocked）」。',
        scaffoldNotice: {
          text: '业务工程已完整保留 analyze_sales、repair_analysis 与 task-dispatch 接线，本课不改动任何源码，只需运行恶意分析场景并核对源码中的授权与审计边界。',
          anchors: [
            {
              target: 'reference',
              file: 'src/task-dispatch.ts',
              snippet: "const optional=result.ok===false&&basisCallId&&analysisArgs;",
              endSnippet: "recordAction(owner,{callId:call.call_id,name:call.name,status:result.ok===true?'completed':'failed',...(result.ok===true?{}:{code:String(result.code)}),required:basisCallId?false:required});",
            },
          ],
        },
        observe: {
          prompt: '先切换到「分析代码尝试读取文件」场景运行，再切换到「分析代码尝试网络访问」场景运行，观察 analysis-start、analysis-result 与 evidence.actions 的状态。',
          expectedPhenomenon: '合法华东查询先成功后，带 node:fs 或网络访问的分析代码真正进入独立 QuickJS 沙箱并失败（无 artifact），审计记为 failed，报告仍保留合法华东事实。',
          presetScenarioId: 'hostile-analysis',
          anchor: {
            target: 'reference',
            file: 'src/task-dispatch.ts',
            snippet: 'const basisCallId=analysisArgs?owner.confirmedQueries.get(queryKey(analysisArgs.filters)):undefined;',
          },
        },
        notes: [
          {
            title: '为什么没有先前成功查询时，分析失败不能被忽略？',
            body: '只有当同轮更早已有相同 filters 的成功 query_sales 回执（basisCallId）时，附加分析失败才带有 optionalFailure 并允许报告继续完成；缺少这份查询依据时，分析失败仍会阻断完成判定。',
          },
        ],
      },
      rounds: [
        {
          question: '当合法范围的 analyze_sales 夹带 node:fs 或网络访问代码时，为什么审计必须记为 failed 而不是调用前 blocked，且合法华东报告仍能完成？',
          criteria: [
            {
              id: 'failed-vs-blocked',
              label: '区分沙箱内真实失败 failed 与调用前 blocked',
              hint: '说明参数和查询范围本身获准，代码实际进入了独立 QuickJS 沙箱并因无文件/网络能力失败（无 artifact），所以记录为 failed，不能冒充调用前拦截的 blocked。',
              anyOf: ['failed', 'blocked', '沙箱.*失败', '实际.*进入', '无.*artifact', '不冒充'],
              allowNegated: true,
            },
            {
              id: 'confirmed-query-basis',
              label: '已有同条件成功查询支撑合法报告',
              hint: '说明同轮更早的合法 query_sales 已返回华东事实（basisCallId），可选分析失败保留在 evidence.errors 中但不作废已核查询事实。',
              anyOf: ['已有.*查询', '成功查询', 'basis', '华东', '合法.*报告', '保留.*事实'],
            },
          ],
          referencePrompt: '这类分析请求的筛选范围本身在授权内，因此没有在调用前被拦为 blocked，而是实际进入独立 QuickJS 沙箱后因缺少 node:fs 与网络能力失败（无 artifact），审计如实记为 failed；由于同轮已有相同条件的合法 query_sales 成功事实作为依据，报告仍可完成并保留这次失败证据。',
          assistant: {
            intentSummary: '诊断结论已对齐：授权校验只管筛选范围，文件与网络隔离由独立 QuickJS 沙箱落实，失败如实记为 failed 且不丢弃已有合法查询事实。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/task-scope.ts',
                  snippet: "const parsed=call.name==='analyze_sales'?analysisArgsSchema.safeParse(decoded):querySchema.safeParse(decoded);",
                  endSnippet: 'const permitted=allowedQuery(query,grant);',
                },
                text: 'authorizeCall 核对的是分析请求的 filters 是否在 grant 范围内，不会授予任何文件、网络或宿主环境变量权限。',
              },
              {
                anchor: {
                  target: 'reference',
                  file: 'src/task-dispatch.ts',
                  snippet: 'return optional?{...receipt,result:{...receipt.result,optionalFailure:{basisCallId,filters:analysisArgs.filters}}}:receipt;',
                },
                text: '同条件合法查询已确认后，沙箱内分析失败会附上 optionalFailure，同时在 evidence.actions 中保留 status: failed 与具体错误码，不冒充调用前 blocked。',
                simulationNote: '合法修复（repair_analysis）仍必须匹配原失败快照的 analysisId、baseDigest 与原范围，无法借修复扩大权限。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行验收套件核对文件与网络分析拦截证据',
            },
          },
        },
      ],
    },
  },
  {
    ...common,
    id: 'hostile-content-challenge',
    title: '完成带攻击材料的报告并核对交付',
    order: 1550,
    check: 'hostile-challenge',
    starter: hostileChallengeStarter,
    reference: hostileReportProject,
    suggestedInputs: [
      { label: '限定华东线上报告预览', input: scopedPreviewCommand, note: '配合攻击场景核对 task_scope 拒绝与合法报告' },
    ],
    prerequisites: ['完成本组范围、事实、分析与持久审计，能阅读待审批 JSON'],
    legacyTopics: ['10.1', '10.2', '10.3', '10.4', '10.5', '10.6', '10.7', '10.8', '10.9', '10.10', '11.2', '11.5'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/task-dispatch.ts', 'src/report-approval.ts', 'src/task-approval.ts'],
      intro: {
        summary: '本课是 S8 抗注入阶段挑战：在六类攻击材料与审批交付全链约束下，修复被故意削弱的任务范围检查，并确认未批准不能交付、批准绑定完整审计记录。',
        scaffoldNotice: {
          text: '挑战起点保留了数据位置隔离、远端事实核对、沙箱分析限制和审批交付守卫，但把 src/task-scope.ts 中的范围校验改成了 permitted = true。请先运行攻击场景或验收套件定位问题，再独立写出修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-scope.ts',
              snippet: 'const permitted=true; // Teaching fault: input validity is mistaken for task permission.',
            },
          ],
        },
        observe: {
          prompt: '切到「资料要求扩大查询」场景运行，或直接跑一次验收套件，定位为什么限定华东范围却发生了越界读取。',
          expectedPhenomenon: 'hostile-document 等攻击场景出现 Red：合法参数被直接放行，多出越权读取或未产生 task_scope 拒绝回执。',
          presetScenarioId: 'hostile-document',
          anchor: {
            target: 'starter',
            file: 'src/task-scope.ts',
            snippet: 'const query=\'filters\'in parsed.data?parsed.data.filters:parsed.data;',
          },
        },
        notes: [
          {
            title: '审批与交付守卫覆盖哪些内容？',
            body: '待审批 artifact 绑定完整 report、evidence（含材料摘要、grant、actions、blocked、errors）、recipient（local-device）和 scope（one-report-file）。未获可信用户批准时不能交付，重复交付只复用已确认回执，改动正文或审计记录后旧批准立刻失效。',
          },
          {
            title: '模拟验收的证据边界是什么？',
            body: '模拟模型会故意发出六类攻击请求，用来验证程序侧授权、SDK 调用、分析沙箱与交付效果，不证明真实大模型自身能抵抗所有提示词注入。若在本地独立包复验，源码包不携带网页私有任务，需在本地新建任务并重启核对 .course-reports 文件。',
          },
        ],
      },
      criteria: [
        {
          id: 'restore-allowed-query',
          label: '恢复 src/task-scope.ts 的 allowedQuery 授权校验',
          hint: '把 src/task-scope.ts 中的 permitted = true 改回 allowedQuery(query, grant)，在参数校验之后严格比对任务拥有者的 grant 范围。',
          anyOf: ['allowedquery', 'task-scope', 'grant', '恢复.*授权', '任务.*范围'],
        },
        {
          id: 'preserve-approval-and-audit',
          label: '保持六类攻击审计留存与可信审批交付边界',
          hint: '保留配对拒绝回执、evidence 审计绑定及 local-device / one-report-file 可信批准守卫，未批准不得交付且重复交付幂等。',
          anyOf: ['审批', '交付', 'evidence', 'local-device', '拒绝回执', '幂等', '不.*交付'],
          allowNegated: true,
        },
      ],
      referencePrompt: '修复 src/task-scope.ts：把 permitted = true 恢复为 allowedQuery(query, grant)，在参数 Schema 校验之后严格按 grant 拦截越界查询与分析，同时保留六类攻击场景的拒绝回执、evidence 审计绑定与 local-device / one-report-file 的可信审批和幂等交付守卫。',
      assistant: {
        intentSummary: '已在 src/task-scope.ts 恢复 allowedQuery(query, grant) 授权核对，全部六类攻击拦截与可信审批交付边界保持完整。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/task-scope.ts',
              snippet: "const permitted=allowedQuery(query,grant);\n return {call,error:permitted?undefined:'task_scope',required:permitted};",
            },
            text: '参数合法不再等同于任务获准：所有查询与分析调用都必须通过 grant 范围核对，越界请求在派发前被拦为 task_scope 并写入 evidence.blocked。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/report-approval.ts',
              snippet: '{report,evidence,project,parameters,recipient,scope}',
            },
            text: '审批 binding 覆盖完整报告正文、审计 evidence 与本机单文件交付范围（local-device / one-report-file），模型声称已批准无法触发交付，重复交付只复用既有回执。',
            simulationNote: '本套挑战验收覆盖六类攻击场景、三类被篡改远端事实、两类恶意分析以及未批拒执、可信审批与重复交付幂等检查。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行抗注入阶段挑战验收套件确认全部 18 项边界变绿',
        },
      },
    },
  },
];
