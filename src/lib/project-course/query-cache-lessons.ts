import type { ProjectLesson } from './guide';
import {
  queryCacheProvided,
  queryCacheProject,
  queryTtlProject,
  queryVersionProject,
  queryPoolStarter,
  queryPoolProject,
  querySingleflightInitialProject,
  querySingleflightProject,
  queryCancelProject,
  queryCacheChallenge,
} from './query-cache-projects';

const sample = {
  answer: '已根据查询事实组织说明，金额单位为分。',
  facts: [
    {
      status: 'found',
      amountCents: 180000,
      rowIds: ['s5', 's6'],
      filters: { month: '2026-10', region: '华东' },
      dataset: 'course-sales-v1',
      unit: '分',
    },
  ],
  errors: [],
};
const common = {
  stage: 'S8',
  version: '3',
  checksVersion: '3',
  mcp: true,
  mcpHttp: true,
  streaming: true,
  status: 'published' as const,
  queryCache: true,
  input: '2026-10 华东销售额',
  sampleOutput: sample,
  sampleResult: sample,
};
const repeatLab = '实验 {"queries":[{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华东"}]}';
const ttlLab = '实验 {"steps":[{"query":{"month":"2026-10","region":"华东"}},{"query":{"month":"2026-10","region":"华东"}},{"waitMs":1200},{"query":{"month":"2026-10","region":"华东"}}]}';
const versionLab = '实验 {"steps":[{"query":{"month":"2026-10","region":"华东"}},{"query":{"month":"2026-10","region":"华东"}},{"source":{"version":"2"}},{"query":{"month":"2026-10","region":"华东"}},{"source":{"scope":{"regions":["华南"]}}},{"query":{"month":"2026-10","region":"华东"}}]}';
const poolLab = '实验 {"parallel":[{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华南"},{"month":"2026-10"},{"month":"2026-09"}]}';
const singleflightLab = '实验 {"parallel":[{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华东"}]}';
const cancelLab = '实验 {"steps":[{"query":{"month":"2026-10","region":"华东","channel":"online"}},{"parallel":[{"month":"2026-10","region":"华南"},{"month":"2026-09"},{"month":"2026-10"},{"month":"2026-09","region":"华东"}],"cancelAfterMs":20},{"query":{"month":"2026-10","region":"华东","channel":"online"}}]}';

export const queryCacheLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'cache-read-queries',
    title: '复用已经完成的只读查询',
    order: 1300,
    check: 'cache-key',
    starter: queryCacheProvided,
    reference: queryCacheProject,
    suggestedInputs: [
      { label: '重复查询缓存实验', input: repeatLab, note: '连查两次同一范围，观察 1 次读取与 1 次复用' },
    ],
    prerequisites: ['完成「重建环境后不重开失败链」，能保留任务账本并找到 withQueries 的实际查询接线'],
    legacyTopics: ['14.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/contracts.ts', 'src/query-read.ts', 'src/cache-lab.ts'],
      intro: {
        summary: '本课在 src/query-cache.ts 建立单次运行内的已完成只读查询缓存，并将底层读取、错误白名单和观察脚本入口接通到工程主链路。',
        scaffoldNotice: {
          text: '练习起点已提供更新后的 src/contracts.ts（含 toolReceipt 与 reuseToolResult）、src/query-cache-contract.ts、src/query-read.ts、src/cache-lab.ts 以及直通版本的 src/query-cache.ts。本课只修改 src/query-cache.ts、src/tools.ts、src/queries.ts、src/main.ts 与 src/mcp-errors.ts；有效期、数据版本冲突与并发队列在后续课时展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/query-read.ts',
              snippet: "adapters.registerTool('query_sales_read', async (input: { query: Query; source: ReadSource },context) => {",
              endSnippet: 'return queryFactSchema.parse(read ? await read(query,context.callId) : querySales(snapshot, query));',
            },
            {
              target: 'starter',
              file: 'src/contracts.ts',
              snippet: 'toolReceipt(name: string, args: unknown, callId: string): Promise<{ operationId: string; value: unknown }>;',
              endSnippet: 'reuseToolResult(operationId: string, callId: string): Promise<unknown>;',
            },
          ],
        },
        observe: {
          prompt: '先用默认问题运行起点，核对 2026-10 华东 180000 分与 s5/s6 来源，再查看 src/query-cache.ts 尚未保存任何已完成条目。',
          expectedPhenomenon: '起点中 createQueryCache 每次都直接调用 query_sales_read，且 src/queries.ts 与 src/main.ts 尚未接入缓存读取与「实验 」观察入口。',
          anchor: {
            target: 'starter',
            file: 'src/query-cache.ts',
            snippet: "const receipt = await adapters.toolReceipt('query_sales_read', { query, source }, callId);",
          },
        },
        notes: [
          {
            title: '为什么必须先做参数和授权检查，再查缓存？',
            body: '缓存键同时绑定月份、地区、渠道（省略保持 null）、dataset、source.version 以及授权 id/version 和排序后的允许范围。先校验 querySchema 和 authorizeRead，才能防止撤权后仍从旧条目返回数据。',
          },
          {
            title: '缓存生命周期和「实验 」脚本分别起什么作用？',
            body: '缓存只存活于单次 run 内存，新运行自动重新建立。带「实验 」前缀的输入绕过模型、直接调用同一 query_sales 分发入口，便于用确定步骤观察实际读取与复用次数；普通问题仍走原 Agent 循环。',
          },
        ],
      },
      criteria: [
        {
          id: 'cache-full-key-and-reuse',
          label: '在 query-cache.ts 用完整键保存并复用成功回执',
          hint: '在 src/query-cache.ts 建立 completed Map，用月份、地区、渠道、dataset、source.version 与授权范围构造完整键；命中时调用 adapters.reuseToolResult(hit.operationId, callId)，未命中执行 toolReceipt 并在成功后写入。',
          anyOf: ['completed', 'reusetoolresult', 'toolreceipt', '完整键', 'query-cache.ts'],
        },
        {
          id: 'wire-queries-tools-and-errors',
          label: '接通 queries、tools 的 callId 与错误白名单',
          hint: '在 src/tools.ts 透传 callId 给 queryExecutor；在 src/queries.ts 初始化 ReadSource、注册 query_sales_read 并将 registerSales 接到缓存函数；在 src/mcp-errors.ts 白名单补入 query_permission、cache_version_conflict、cache_source_changed、query_cancelled。',
          anyOf: ['registerqueryread', 'queries.ts', 'callid', 'mcp-errors', 'query_permission'],
        },
        {
          id: 'wire-main-cache-lab',
          label: '在 main.ts 接入「实验 」观察入口',
          hint: '在 src/main.ts 识别以「实验 」开头的字符串，通过 withQueries 调用 runCacheLab，保留原有普通问答、任务、报告和偏好分支。',
          anyOf: ['runcachelab', '实验', 'main.ts', '观察脚本'],
        },
      ],
      referencePrompt: '在 src/query-cache.ts 中建立 completed Map，先做 querySchema 和 authorizeRead 校验，再按月份、地区、渠道、dataset、source.version 和排序后的授权范围生成完整键，命中时调用 adapters.reuseToolResult(hit.operationId, callId)，未命中调 toolReceipt 并在成功后写入；同时在 src/tools.ts 透传 callId，在 src/queries.ts 注册 query_sales_read 并接入缓存与 cache 上下文，在 src/mcp-errors.ts 补入缓存与权限错误白名单，并在 src/main.ts 接入「实验 」入口调用 runCacheLab。',
      assistant: {
        intentSummary: '已建立单次运行内的完整键只读缓存，并接通底层读取注册、callId 透传、错误白名单和「实验 」观察入口。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'const key = JSON.stringify([query.month, query.region ?? null, query.channel ?? null, dataset, source.version, source.scope.id, source.scope.version, sorted(source.scope.months), sorted(source.scope.regions), sorted(source.scope.channels)]);',
              endSnippet: 'completed.set(key, receipt);',
            },
            text: '完整键保留省略地区/渠道为 null 的语义，并把授权身份、版本和排序后的范围一并纳入；只有已完成的成功回执才写入 completed，命中后由可信适配器记录来源 operationId 与新 callId。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/queries.ts',
              snippet: "registerQueryRead(adapters,source.data,queryTransport==='local'?undefined:args=>queryMcp(adapters,args));",
              endSnippet: 'return run(adapters, [...salesTools, analysisTool, repairTool],cache);',
            },
            text: '无论本地模式还是 MCP 模式，query_sales 都统一经过同一缓存入口，未命中时再调用已注册的 query_sales_read 执行实际读取。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "if(typeof input==='string'&&input.startsWith('实验 ')){const text=input.slice(3);return withQueries(adapters,(active,_tools,cache)=>runCacheLab(text,active,cache));}",
            },
            text: '带「实验 」前缀的计划复用同一 withQueries 接线，不影响普通问答、任务、报告和偏好命令。',
            simulationNote: '观察读取前的 80ms 短延迟用于让读取和并发可观察，未命中后仍真实调用所选 MCP 课程服务。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '用重复查询实验脚本核对 1 次读取与 1 次复用',
          input: repeatLab,
        },
      },
    },
  },
  {
    ...common,
    id: 'expire-read-cache',
    title: '让缓存按完成时间过期',
    order: 1310,
    check: 'cache-ttl',
    starter: queryCacheProject,
    reference: queryTtlProject,
    suggestedInputs: [
      { label: '1200ms 过期重读实验', input: ttlLab, note: '先命中复用，等待 1200ms 过期后重新读取' },
    ],
    prerequisites: ['完成「复用已经完成的只读查询」，能区分实际读取与复用'],
    legacyTopics: ['14.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/query-read.ts', 'src/cache-lab.ts'],
      intro: {
        summary: '本课在 src/query-cache.ts 为已完成条目记录 1000ms 过期时间戳，让命中检查在到期后清理旧条目并重新触发真实读取。',
        scaffoldNotice: {
          text: '练习起点已具备完整缓存键、可信 adapters.wait 真实计时器与「实验 」驱动。本课只修改 src/query-cache.ts；数据版本冲突检查在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/query-cache.ts',
              snippet: 'const completed = new Map<string, ReadReceipt>();',
              endSnippet: 'if (hit) return adapters.reuseToolResult(hit.operationId, callId);',
            },
          ],
        },
        observe: {
          prompt: '先点下方「1200ms 过期重读实验」填入并运行起点，观察等待过期后的第三次查询是否重新读取。',
          expectedPhenomenon: '起点条目没有 expires 过期时间，等待 1200ms 后第三次查询仍直接命中旧缓存，实际读取数保持为 1。',
          anchor: {
            target: 'starter',
            file: 'src/query-cache.ts',
            snippet: 'completed.set(key, receipt);',
          },
        },
        notes: [
          {
            title: '1000ms 有效期和 1200ms 等待是生产配置建议吗？',
            body: '不是。这两个时长只用于覆盖单次课程 MCP 读取并清晰观察过期重读，实际业务 TTL 需要结合数据时效和下游负载单独确定。',
          },
          {
            title: 'adapters.wait 在过期实验里受什么边界限制？',
            body: 'wait 由可信适配器执行真实定时等待，继续沿用本次运行总截止时间和停止信号；超出剩余预算会直接失败。',
          },
        ],
      },
      criteria: [
        {
          id: 'store-expires-on-completion',
          label: '按读取完成时刻写入 1000ms 过期时间',
          hint: '扩展 completed Map 的条目类型，在读取成功后用 Date.now() + 1000 保存 expires，失败不写入缓存。',
          anyOf: ['expires', 'date.now', '1000', '有效期', 'ttl'],
        },
        {
          id: 'evict-expired-before-reread',
          label: '命中前校验未过期，到期删除并重读',
          hint: '查到 hit 后判断 hit.expires > Date.now() 才调用 reuseToolResult；已到期则调用 completed.delete(key) 并继续执行真实读取。',
          anyOf: ['completed.delete', '到期.*删', '过期.*删', '重新读取', 'hit.expires'],
        },
      ],
      referencePrompt: '修改 src/query-cache.ts：给 completed Map 的条目增加 expires 字段，读取完成后按 Date.now() + 1000 写入；查询命中时先检查 hit.expires > Date.now() 才调用 reuseToolResult，已过期则执行 completed.delete(key) 并重新调用 query_sales_read。',
      assistant: {
        intentSummary: '已在 src/query-cache.ts 为成功缓存条目补上 1000ms 完成时间有效期与过期清理重读逻辑。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'if (hit && hit.expires > Date.now()) return adapters.reuseToolResult(hit.operationId, callId);',
              endSnippet: 'if (hit) completed.delete(key);',
            },
            text: '只有仍在有效期内的条目才会复用；过期条目立即从 completed 删除并落入真实读取，避免陈旧结果被长期返回。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'completed.set(key, { ...receipt, expires: Date.now() + 1000 });',
            },
            text: '到期时刻按读取完成后的当前时间计算，且只在读取成功返回后写入，失败不会污染缓存。',
            simulationNote: '请用下方 1200ms 等待脚本对照先命中复用、再超时重读的实际事件。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '运行 1200ms 等待脚本观察命中与过期重读',
          input: ttlLab,
        },
      },
    },
  },
  {
    ...common,
    id: 'bind-cache-data-version',
    title: '把缓存绑定到数据与授权版本',
    order: 1320,
    check: 'cache-version',
    starter: queryTtlProject,
    reference: queryVersionProject,
    suggestedInputs: [
      { label: '版本与授权切换实验', input: versionLab, note: '升级数据版本触发重读，收窄授权拦截旧范围' },
    ],
    prerequisites: ['完成「让缓存按完成时间过期」，能在同一 run 中观察命中与重新读取'],
    legacyTopics: ['14.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/query-read.ts', 'src/cache-lab.ts', 'src/mcp-errors.ts'],
      intro: {
        summary: '本课在 src/query-cache.ts 中把数据集与版本号绑定到规范化记录快照，一旦同版本下数据记录发生变动立即抛出 cache_version_conflict。',
        scaffoldNotice: {
          text: '练习起点已把 source.version 与授权范围纳入缓存键，且 src/query-read.ts 会在底层读取时核对冻结数据快照（抛 cache_source_changed）。本课只修改 src/query-cache.ts；并发队列上限在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/query-read.ts',
              snippet: "if(readDataKey(input.source.data)!==readDataKey(snapshot))throw new Error('cache_source_changed');",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件或观察脚本，查看当 source.data 的记录改变但 source.version 未升级时，起点是否继续返回旧缓存金额。',
          expectedPhenomenon: '起点只把 source.version 放进缓存键而未核对版本对应的记录快照，导致同版本数据变动后依然命中旧缓存。',
          anchor: {
            target: 'starter',
            file: 'src/query-cache.ts',
            snippet: 'const dataset = (source.data as { dataset: string }).dataset;',
          },
        },
        notes: [
          {
            title: 'cache_version_conflict 和 cache_source_changed 有什么分工？',
            body: '同一运行中如果数据记录改了却没升版本号，缓存层在命中前先抛出 cache_version_conflict；如果升了版本号，未命中后进入 query-read.ts 底层核对冻结快照，会抛出 cache_source_changed。要读取真正变更的数据需要以新记录开始新运行。',
          },
          {
            title: 'observations 与 facts 在版本或授权变化后如何区分？',
            body: 'observations 保留每次请求的原始版本、授权和回执便于核查；facts 只列出当前版本和当前授权范围内的事实，撤权或版本冲突后绝不拿旧金额充当当前结论。',
          },
        ],
      },
      criteria: [
        {
          id: 'canonical-snapshot-helper',
          label: '规范化序列化数据集与记录快照',
          hint: '在 src/query-cache.ts 编写 canonical 函数，按键名排序递归序列化对象和数组，计算 { dataset, rows } 的稳定快照字符串。',
          anyOf: ['canonical', '规范化', 'snapshot', 'dataset.*rows', '键名排序'],
        },
        {
          id: 'detect-version-conflict-before-hit',
          label: '查缓存前核对版本快照并抛 cache_version_conflict',
          hint: '维护 versions Map，以 JSON.stringify([dataset, source.version]) 为键记录快照；在查缓存和排队前发现同版本快照不同即抛 cache_version_conflict。',
          anyOf: ['versions', 'versionkey', 'cache_version_conflict', '版本冲突', '同版本'],
        },
      ],
      referencePrompt: '修改 src/query-cache.ts：新增按键名递归排序的 canonical 序列化函数，并在 createQueryCache 内维护 versions Map；在查缓存前用 JSON.stringify([dataset, source.version]) 计算 versionKey，用 canonical({ dataset, rows }) 生成快照，若同一 versionKey 已有不同快照立即抛出 cache_version_conflict，否则记录并继续查询。',
      assistant: {
        intentSummary: '已在 src/query-cache.ts 建立版本到规范化记录快照的绑定检查，同版本内容漂移会在命中缓存前被拦截。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'function canonical(value: unknown): string {',
              endSnippet: "return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical((value as Record<string, unknown>)[key])).join(',') + '}';",
            },
            text: '通过键名排序生成稳定的快照表达，消除对象属性顺序差异造成的误报。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'const versionKey = JSON.stringify([dataset, source.version]);',
              endSnippet: 'versions.set(versionKey, snapshot);',
            },
            text: '版本一致性检查放在缓存查表之前执行：记录改变却未升级版本号直接抛 cache_version_conflict，不返回旧金额。',
            simulationNote: '观察脚本里的 source.version 与 scope 用于在单次运行内演练键隔离与撤权，不替代生产账户或权限系统。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '运行版本与授权切换脚本核对重读与撤权拦截',
          input: versionLab,
        },
      },
    },
  },
  {
    ...common,
    id: 'bound-query-concurrency',
    title: '给独立查询设置并发上限',
    order: 1330,
    check: 'cache-pool',
    starter: queryPoolStarter,
    reference: queryPoolProject,
    suggestedInputs: [
      { label: '四路并发上限实验', input: poolLab, note: '并发 4 路查询，核对最大在途不超过 2' },
    ],
    prerequisites: ['完成「把缓存绑定到数据与授权版本」，能识别哪些查询彼此独立'],
    legacyTopics: ['14.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/cache-lab.ts', 'src/query-read.ts'],
      intro: {
        summary: '本课实现有界并发池 src/query-pool.ts，把缓存未命中的底层读取接入上限为 2 的队列，并让 src/agent.ts 对同批独立 query_sales 并发派发。',
        scaffoldNotice: {
          text: '练习起点已提供直通版 src/query-pool.ts 占位文件，以及支持串行保存队列的任务账本。本课只修改 src/query-pool.ts、src/query-cache.ts 与 src/agent.ts；同键单飞合并与排队取消在后两课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/query-pool.ts',
              snippet: 'export function createQueryPool(limit: number) {',
              endSnippet: 'return { run<T>(work: () => Promise<T>): Promise<T> { return work(); } };',
            },
            {
              target: 'starter',
              file: 'src/agent.ts',
              snippet: 'for (const call of decision.calls) {',
              endSnippet: "history.push({ type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) });",
            },
          ],
        },
        observe: {
          prompt: '先点下方「四路并发上限实验」填入并运行起点，观察实际读取的最大并发峰值。',
          expectedPhenomenon: '起点中 createQueryPool 直接放行 work()，四路查询同时进入底层读取（峰值达 4）；而普通问答中 agent.ts 仍逐项串行 await。',
          anchor: {
            target: 'starter',
            file: 'src/query-cache.ts',
            snippet: "const receipt = await adapters.toolReceipt('query_sales_read', { query, source }, callId);",
          },
        },
        notes: [
          {
            title: '为什么 agent.ts 只对全为 query_sales 的批次并发，含比较工具仍串行？',
            body: '多个 query_sales 彼此只读独立，可以预先扣减 toolCalls 预算后用 Promise.all 并发执行，再按原调用顺序把回执写回 history；而 compare_sales 依赖前序查询事实，必须保持原串行顺序。',
          },
          {
            title: '并发池上限为 2 时，单次读取失败会卡死队列吗？',
            body: '不会。每个工作项都在 finally 里递减 active 并调用 pump() 拉起下一项，即使其中某个地区读取失败，其余事实仍可保留，排队的后续查询照常获取名额。',
          },
        ],
      },
      criteria: [
        {
          id: 'implement-bounded-pool',
          label: '在 query-pool.ts 实现队列、active 计数与 finally 释放',
          hint: '校验 limit 为 1～4 的安全整数（否则抛 query_concurrency），用 active 与 queue 配合 pump 限制同时在途数，成功或失败都在 finally 递减 active 并继续派发。',
          anyOf: ['query-pool', 'active', 'queue', 'pump', 'finally', 'query_concurrency'],
        },
        {
          id: 'wrap-cache-miss-in-pool',
          label: '在 query-cache.ts 用上限为 2 的 pool 包装未命中读取',
          hint: '在 src/query-cache.ts 创建 createQueryPool(2)，把缓存未命中的 adapters.toolReceipt 放入 pool.run 中，缓存命中不占并发名额。',
          anyOf: ['createquerypool', 'pool.run', '上限.*2', '最多.*2', '名额'],
        },
        {
          id: 'parallel-independent-sales-in-agent',
          label: '在 agent.ts 对全为 query_sales 的批次并发执行并保序回写',
          hint: '当 decision.calls 全部是 query_sales 时先逐项 reserve(\'toolCalls\') 再 Promise.all(dispatch)，其余批次保持串行，并按原顺序将回执写入 receipts 与 history。',
          anyOf: ['promise.all', 'agent.ts', 'every', '原顺序', 'reserve'],
        },
      ],
      referencePrompt: '实现 src/query-pool.ts 的 createQueryPool：校验 limit 为 1 到 4 的安全整数（否则抛 query_concurrency），用 active 计数、queue 队列和 pump 调度控制并发，并在 finally 中释放名额继续派发；在 src/query-cache.ts 用 createQueryPool(2) 通过 pool.run 包装缓存未命中的 toolReceipt（命中不占名额）；在 src/agent.ts 中当本批调用全部为 query_sales 时先 reserve toolCalls 再用 Promise.all 并发 dispatch 并按原顺序写回 history，其他批次保持串行。',
      assistant: {
        intentSummary: '已实现上限为 2 的并发读取池并接入缓存未命中分支，同时让 Agent 对独立 query_sales 批次并发派发且保序写回。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-pool.ts',
              snippet: 'while (active < limit && queue.length) { active++; queue.shift()!(); }',
              endSnippet: 'queue.push(() => { void Promise.resolve().then(work).then(resolve, reject).finally(() => { active--; pump(); }); });',
            },
            text: '并发池严格校验上限范围（1～4），每个任务无论成功或抛错都在 finally 释放名额并唤醒队列下一项。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'const pool = createQueryPool(2);',
            },
            text: '只有缓存未命中需要真实读取时才进入 pool.run，已命中条目直接复用，不占用在途名额。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/agent.ts',
              snippet: "if (decision.calls.every(call => call.name === 'query_sales')) {",
              endSnippet: 'batch.push(...await Promise.all(decision.calls.map(call => dispatch(call, adapters))));',
            },
            text: '独立只读查询批次先逐项预留 toolCalls 预算再并发执行，最后按原始顺序写入 history，含比较或分析的批次仍维持串行。',
            simulationNote: '最大并发由真实工具开始与结束事件配对计算得出，每次工具请求照常消耗调用预算。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '运行四路并发脚本核对最大在途不超过 2',
          input: poolLab,
        },
      },
    },
  },
  {
    ...common,
    id: 'share-inflight-queries',
    title: '合并同一个键的在途查询',
    order: 1340,
    check: 'cache-singleflight',
    starter: queryPoolProject,
    reference: querySingleflightProject,
    suggestedInputs: [
      { label: '三路同键单飞实验', input: singleflightLab, note: '并发 3 路同键查询，合并为 1 次读取与 2 次复用' },
    ],
    prerequisites: ['完成「给独立查询设置并发上限」，能区分排队与正在执行'],
    legacyTopics: ['14.2'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/query-pool.ts', 'src/cache-lab.ts'],
      intermediate: querySingleflightInitialProject,
      intro: {
        summary: '本课在 src/query-cache.ts 实现 single-flight 在途去重，把同键并发请求合并为一次真实读取，并确保失败后及时清理在途记录。',
        scaffoldNotice: {
          text: '练习起点已有 completed 缓存表和上限为 2 的并发池，但只合并已完成的查询。本课只修改 src/query-cache.ts；排队取消逻辑在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/query-cache.ts',
              snippet: "const receipt = await pool.run(() => adapters.toolReceipt('query_sales_read', { query, source }, callId));",
              endSnippet: 'return receipt.value;',
            },
          ],
        },
        observe: {
          prompt: '先点下方「三路同键单飞实验」填入并运行起点，观察实际读取次数与复用次数。',
          expectedPhenomenon: '三个相同查询同时到达时 completed 尚无结果，起点会连续发起 3 次实际读取，复用次数为 0。',
          anchor: {
            target: 'starter',
            file: 'src/query-cache.ts',
            snippet: 'const completed = new Map<string, ReadReceipt & { expires: number }>();',
          },
        },
        notes: [
          {
            title: 'single-flight 会合并不同授权、版本或写操作吗？',
            body: '不会。pending 按完整缓存键索引，不同范围、数据版本或授权身份的请求键不同，不会共享结果；报告交付等写操作也不走只读查询缓存。',
          },
          {
            title: '同键三个请求共享一次读取时，callId 会被合并成一个吗？',
            body: '不会。首个请求执行底层读取，其余两个请求等待同一个 Promise 完成后，仍各自带着自己的 callId 调用 adapters.reuseToolResult，轨迹保留三个独立回执。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'pending-map-dedup',
            label: '建立 pending Map 合并同键在途 Promise',
            hint: '在 src/query-cache.ts 新增 pending Map，先查 pending.get(key)，有在途 Promise 时 await 并用当前 callId 调用 reuseToolResult；没有则先把 pool.run(...) 的 Promise 放入 pending 再 await。',
            anyOf: ['pending', 'single-flight', '单飞', '在途', '合并.*并发', '共享.*promise'],
          },
          {
            id: 'keep-separate-callid-and-completed',
            label: '完成值与在途表分开并在完成后清理',
            hint: '保留 completed 仅存成功结果与 1000ms 有效期，在途 Promise 读取完成后从 pending 移除，让后续请求走已完成缓存或新读取。',
            anyOf: ['reusetoolresult', 'pending.delete', 'completed', 'callid', '各自.*回执'],
          },
        ],
        partialPrompt: '修改 src/query-cache.ts：新增按完整键索引的 pending Map 合并同键在途查询；查到 pending.get(key) 时等待该 Promise 并以自己的 callId 调用 adapters.reuseToolResult；未查到时先把 pool.run 启动的 Promise 放进 pending 再 await，拿到 receipt 后删除 pending 项并写入 completed。',
        intermediateAssistant: {
          intentSummary: '已在 src/query-cache.ts 接通 pending Map 在途合并，生成初版快照，但目前仅在 await 成功返回后才执行 pending.delete(key)。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/query-cache.ts',
                snippet: 'const receipt = await loading;',
                endSnippet: 'pending.delete(key);',
              },
              text: '正常并发下三次同键请求已收敛为 1 次读取与 2 次复用，但如果 loading 抛错，程序会跳过 pending.delete(key)，把已拒绝的死 Promise 留在 pending 表里，导致后续重试永远复用旧失败。',
              simulationNote: '请运行验收套件查看 failed-promise 检查项（三路并发失败后再发一次同键查询），观察实际读取停在 1 次，没有发起第 2 次读取。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件复现失败后死 Promise 残留（failed-promise）',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'delete-pending-in-finally',
            label: '用 try/finally 保证失败时也移除 pending',
            hint: '把 await loading 与写入 completed 包进 try，在 finally 中无条件执行 pending.delete(key)，确保并发读取失败后不残留死 Promise，后续请求可重新触发真实读取。',
            anyOf: ['finally', 'try.*finally', '死 promise', '失败.*清理', '失败.*移除', '无论成功.*失败'],
          },
        ],
        referencePrompt: '把 src/query-cache.ts 中等待 loading 与写入 completed 的逻辑放进 try 块，并在 finally { pending.delete(key); } 中清理在途记录，确保读取失败后不会残留已拒绝的 Promise 阻塞后续重试。',
        fullReferencePrompt: '修改 src/query-cache.ts 实现 single-flight：新增按完整键索引的 pending Map，遇到同键在途请求时 await 该 Promise 并用自己的 callId 调用 reuseToolResult；未命中时先把 pool.run(...) 返回的 Promise 放进 pending，再用 try / finally 等待并在 finally 中执行 pending.delete(key)，保证成功写入 completed、失败不缓存且不残留死 Promise。',
        fastForwardNote: '首轮提示词已经同时写齐 pending Map 在途合并与 try/finally 失败清理，这里直接生成完整参考实现。若把 pending.delete(key) 写在 await 之后、不放进 finally，并发读取一旦抛错就会残留死 Promise，导致后续同键请求无法重新读取。',
        finalAssistant: {
          intentSummary: '已将 pending.delete(key) 移入 finally 块，同键并发既共享一次在途读取，也在失败后立即移出 pending 表供后续重试。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/query-cache.ts',
                snippet: 'try {',
                endSnippet: '} finally { pending.delete(key); }',
              },
              text: '无论在途读取成功还是抛错，finally 都会清除 pending[key]；失败绝不写入 completed，后续请求能发起新的真实读取。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/query-cache.ts',
                snippet: 'const running = pending.get(key);',
                endSnippet: 'if (running) { const receipt = await running; return adapters.reuseToolResult(receipt.operationId, callId); }',
              },
              text: '后续同键请求等待同一 Promise，成功后按各自 callId 记录可信复用；普通模型路径触发重复调用（query-duplicate-requests）同样生效。',
              simulationNote: '若测试来源一直报错，后续新请求仍会失败，但事件轨迹会出现新的真实读取，证明死 Promise 已被清除。',
            },
          ],
          nextAction: {
            kind: 'run-sandbox',
            label: '运行三路同键并发脚本核对 1 次读取与 2 次复用',
            input: singleflightLab,
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'cancel-queued-queries',
    title: '取消等待中的查询并保留成果',
    order: 1350,
    check: 'cache-cancel',
    starter: querySingleflightProject,
    reference: queryCancelProject,
    suggestedInputs: [
      { label: '取消排队保留成果实验', input: cancelLab, note: '20ms 后取消排队项，保留预热缓存与在途读取' },
    ],
    prerequisites: ['完成「合并同一个键的在途查询」，能清理成功与失败的 Promise'],
    legacyTopics: ['14.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/cache-lab.ts', 'src/mcp-errors.ts', 'src/tools.ts'],
      intro: {
        summary: '本课在并发池与缓存出口增加 cancelQueued，只拒绝尚未开始排队的查询并保留已完成的缓存与正在执行的读取。',
        scaffoldNotice: {
          text: '练习起点已在 src/mcp-errors.ts 保留 query_cancelled 白名单、在 src/cache-lab.ts 预置 cancelAfterMs 调用入口，并已支持单飞表 finally 清理。本课只修改 src/query-pool.ts、src/query-cache.ts 与 src/queries.ts；跨渠道键修复挑战在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/cache-lab.ts',
              snippet: 'if (action.cancelAfterMs !== undefined) { await adapters.wait(action.cancelAfterMs); current.cancelQueued?.(); }',
            },
            {
              target: 'starter',
              file: 'src/query-pool.ts',
              snippet: 'const queue: (() => void)[] = [];',
            },
          ],
        },
        observe: {
          prompt: '先点下方「取消排队保留成果实验」填入并运行起点，观察排队项是否被及时拒绝。',
          expectedPhenomenon: '起点尚未在 query-pool.ts 和 queries.ts 暴露 cancelQueued，排队的查询不会被取消，全部 4 个并发项都会依次启动读取。',
          anchor: {
            target: 'starter',
            file: 'src/queries.ts',
            snippet: 'const cache:QueryCacheContext={get:()=>source,set:next=>{source=next;}};',
          },
        },
        notes: [
          {
            title: '「取消排队」和点击「停止运行」有什么区别？',
            body: 'cancelQueued 只作用于队列里尚未开始的任务，正在读取的活动项照常完成并释放名额，已完成缓存保持不变；点击「停止运行」则由宿主总取消信号终止整个任务，包括正在进行的等待与读取，不产生迟到最终回答。',
          },
          {
            title: '为什么取消排队时不能只做 queue.length = 0？',
            body: '仅清空数组会让外层 await 永远挂起。队列项必须保存 reject 回调，用 queue.splice(0) 取出全部待排项后逐一 reject(new Error("query_cancelled"))，单飞表再由 finally 清理以便后续重新排队。',
          },
        ],
      },
      criteria: [
        {
          id: 'pool-cancel-queued-rejects',
          label: '在 query-pool.ts 队列项保存 reject 并实现 cancelQueued',
          hint: '将队列元素改为 { start, reject }，新增 cancelQueued() 用 queue.splice(0) 取出全部排队项并逐一 reject(new Error(\'query_cancelled\'))，不影响正在运行的任务。',
          anyOf: ['cancelqueued', 'query_cancelled', 'reject', 'splice', 'query-pool.ts'],
        },
        {
          id: 'expose-cancel-on-cache-and-queries',
          label: '从 query-cache.ts 导出 cancelQueued 并接入 queries.ts 上下文',
          hint: '在 src/query-cache.ts 用 Object.assign 挂载 cancelQueued: () => pool.cancelQueued()，在 src/queries.ts 的 cache 上下文暴露 cancelQueued。',
          anyOf: ['object.assign', 'queries.ts', 'cache.*上下文', '暴露.*cancelqueued', 'query.cancelqueued'],
        },
      ],
      referencePrompt: '修改 src/query-pool.ts：让 queue 保存 { start, reject }，新增 cancelQueued() 用 queue.splice(0) 取出所有尚未开始的排队项并逐一以 new Error("query_cancelled") 拒绝，正在运行的任务照常完成并释放名额；在 src/query-cache.ts 通过 Object.assign 暴露 cancelQueued: () => pool.cancelQueued()，并在 src/queries.ts 的 cache 上下文接入 cancelQueued。',
      assistant: {
        intentSummary: '已在并发池实现排队项显式拒绝，并将 cancelQueued 经缓存函数接入 queries 观察上下文，已完成缓存与在途读取均不受影响。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-pool.ts',
              snippet: "cancelQueued() { for (const job of queue.splice(0)) job.reject(new Error('query_cancelled')); },",
            },
            text: 'cancelQueued 只清理尚未启动的排队任务并显式 reject query_cancelled，避免调用方永久挂起，同时不打断已经在途的两项读取。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'return Object.assign(query, { cancelQueued: () => pool.cancelQueued() });',
            },
            text: '缓存函数对外挂出 cancelQueued，配合单飞表的 finally 清理，被取消的查询键随后仍可重新入队执行。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/queries.ts',
              snippet: 'const cache:QueryCacheContext={get:()=>source,set:next=>{source=next;},cancelQueued:()=>query.cancelQueued()};',
            },
            text: '观察上下文接通 cancelQueued 后，先预热的华东线上缓存保持可命中，被取消项不会产生底层读取事件。',
            simulationNote: '点击停止按钮终止整次运行后，只保留已核事实与轨迹证据，不会跨运行恢复 Promise。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '运行取消排队脚本核对预热命中与排队拒绝',
          input: cancelLab,
        },
      },
    },
  },
  {
    ...common,
    id: 'query-cache-challenge',
    title: '修复跨渠道复用并验证取消',
    order: 1360,
    check: 'cache-challenge',
    starter: queryCacheChallenge,
    reference: queryCancelProject,
    suggestedInputs: [
      { label: '重复查询缓存实验', input: repeatLab },
      { label: '四路并发上限实验', input: poolLab },
      { label: '取消排队保留成果实验', input: cancelLab },
    ],
    prerequisites: ['完成「取消等待中的查询并保留成果」，能用实际事件核对缓存和队列'],
    legacyTopics: ['14.8', '14.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/query-pool.ts', 'src/queries.ts', 'src/query-read.ts'],
      intro: {
        summary: '本课是查询缓存与并发阶段挑战：定位挑战起点里缓存键漏掉的筛选条件，修复跨渠道错误复用，并保证有效期、版本绑定、单飞和排队取消继续通过。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的 TTL、版本冲突检测、并发池、单飞清理与排队取消逻辑，但故意在 src/query-cache.ts 的缓存键构造中删去了一项查询条件。请先运行验收套件或对照同月同地区的线上与线下查询定位故障，再独立拟定修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/query-cache.ts',
              snippet: 'const key = JSON.stringify([query.month, query.region ?? null, dataset, source.version, source.scope.id, source.scope.version, sorted(source.scope.months), sorted(source.scope.regions), sorted(source.scope.channels)]);',
            },
          ],
        },
        observe: {
          prompt: '先对挑战起点运行验收套件，重点查看 range-channel 与 pool 用例返回金额为何与线下记录不符。',
          expectedPhenomenon: '由于缓存键漏掉了 query.channel ?? null，查询完 2026-10 华东线上（7100 分）后再查同月同地区线下（2900 分），会错误复用线上缓存并少读一次。',
          anchor: {
            target: 'starter',
            file: 'src/query-cache.ts',
            snippet: 'const key = JSON.stringify([query.month, query.region ?? null, dataset, source.version, source.scope.id, source.scope.version, sorted(source.scope.months), sorted(source.scope.regions), sorted(source.scope.channels)]);',
          },
        },
        notes: [
          {
            title: '下载成品工程到本地后如何做端到端复验？',
            body: '在独立目录安装启动后，可用同一组数据和观察计划核对实际读取数、复用来源、最大在途并发与停止后无迟到结果；修改本地 src/sales-query.ts 的查询逻辑应立即反映到执行结果中，确认未依赖静态写死答案。',
          },
          {
            title: '本阶段的验证范围边界是什么？',
            body: '网页沙箱与独立导出包共享同一套缓存与并发池代码及可信等待边界，但仅针对课程数据上的只读查询和课程 MCP 服务，不涉及生产数据库或分布式缓存，也不要求配置真实模型 Key。',
          },
        ],
      },
      criteria: [
        {
          id: 'restore-channel-in-cache-key',
          label: '在缓存键补回 query.channel ?? null',
          hint: '在 src/query-cache.ts 的 key 数组中补回 query.channel ?? null，使线上、线下和未指定渠道彼此隔离、不再跨渠道误复用。',
          anyOf: ['channel', '渠道', 'query.channel', '跨渠道'],
        },
        {
          id: 'keep-cache-and-concurrency-guards',
          label: '保留授权、版本、TTL、并发池与失败取消守卫',
          hint: '保留 authorizeRead、versions 版本冲突检查、1000ms TTL、上限为 2 的并发池、single-flight finally 清理与 cancelQueued 不回归。',
          anyOf: ['授权', '版本', 'ttl', '并发', '取消', '不回归', '保留'],
        },
      ],
      referencePrompt: '只修改 src/query-cache.ts 的缓存键构造：把漏掉的 query.channel ?? null 补回 key 数组，避免同月同地区的线上与线下查询发生跨渠道误复用，同时保留授权校验、版本冲突检测、1000ms 有效期、上限为 2 的并发池、single-flight 失败清理与排队取消逻辑不变。',
      assistant: {
        intentSummary: '已在 src/query-cache.ts 的缓存键中补回 query.channel ?? null，修复跨渠道错误复用并保持全部并发与取消守卫完整。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-cache.ts',
              snippet: 'const key = JSON.stringify([query.month, query.region ?? null, query.channel ?? null, dataset, source.version, source.scope.id, source.scope.version, sorted(source.scope.months), sorted(source.scope.regions), sorted(source.scope.channels)]);',
            },
            text: '补齐 query.channel ?? null 后，线上、线下与全渠道查询各自对应独立的缓存键，不再因为总读取数下降而掩盖错误复用。',
            simulationNote: '挑战验收会同时检查换数据集后的线上/线下、零金额与空集、版本冲突、撤权、并发池、单飞失败清理和排队取消。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行查询缓存与并发阶段挑战验收套件',
        },
      },
    },
  },
];
