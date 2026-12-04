import type { ProjectLesson } from './guide';
import {
  channelQueryStarter,
  channelQueryProject,
  regionSummaryProject,
  salesComparisonInitialProject,
  salesComparisonProject,
  salesRegionChallengeStarter,
  salesQueryDebugStarter,
  salesQueryDebugInitialProject,
} from './sales-query-projects';

const fact = (amountCents: number, rowIds: string[], filters: Record<string, string>) => ({
  status: 'found',
  amountCents,
  rowIds,
  filters,
  dataset: 'course-sales-v1',
  unit: '分',
});
const answer = (value: unknown) => ({ answer: '已根据查询事实组织说明，金额单位为分。', facts: [value], errors: [] });
const online = answer(fact(120000, ['s5'], { month: '2026-10', region: '华东', channel: 'online' }));
const allOnline = answer(fact(280000, ['s5', 's7', 's9'], { month: '2026-10', channel: 'online' }));
const common = { stage: 'S2', version: '2', checksVersion: '1', status: 'published' as const, streaming: true };

export const salesQueryLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'filter-sales-channel',
    title: '按月份、地区和渠道取交集',
    order: 300,
    check: 'sales-filter',
    prerequisites: ['完成「修复多发一次的循环并核对中断」，能在完整工程中找到查询函数与真实工具结果'],
    legacyTopics: ['2.6', '2.8', '2.11', '2.13'],
    starter: channelQueryStarter,
    reference: channelQueryProject,
    input: '2026-10 华东线上销售额是多少？',
    suggestedInputs: [
      { label: '华东线下销售额', input: '2026-10华东线下销售额', note: '核对仅命中线下记录 s6' },
      { label: '全部地区线上销售额', input: '2026-10全部地区线上销售额', note: '省略地区，只按线上渠道过滤' },
      { label: '华东全渠道销售额', input: '2026-10华东销售额', note: '省略渠道，合并线上与线下' },
    ],
    sampleOutput: online,
    sampleResult: online,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/sales-query-contract.ts', 'src/sales-data.ts', 'src/main.ts'],
      intro: {
        summary: '本课把查询模块切换到可扩展的 sales-query 契约与实现，并在筛选逻辑中补齐可选 channel 交集条件，确保省略地区或渠道时不额外收窄范围。',
        scaffoldNotice: {
          text: '练习起点已提供 src/sales-query-contract.ts（声明 online/offline 渠道枚举、querySchema、salesTools、统一 factKey 与 validateCall）以及只筛选月份与地区的 src/sales-query.ts。本课把 tool-contract.ts、query-sales.ts、tools.ts、agent.ts、grounded-answer.ts 和 prompt.ts 切到新契约并在 sales-query.ts 补上渠道交集；地区排名与两月比较在随后两课接入。',
          anchors: [
            {
              target: 'starter',
              file: 'src/sales-query-contract.ts',
              snippet: "export const channels = ['online', 'offline'] as const;",
              endSnippet: 'export type Query = z.infer<typeof querySchema>;',
            },
          ],
        },
        observe: {
          prompt: '先用默认问题运行练习起点，看返回的金额与 rowIds：线上应只有 s5 的 120000 分，起点却仍按全渠道返回 s5、s6 共 180000 分。',
          expectedPhenomenon: '起点入口仍指向旧 tool-contract 和 query-sales，且 src/sales-query.ts 的 selectedRows 尚未按 channel 过滤，无法把线上记录单独收窄为 s5 的 120000 分。',
          anchor: {
            target: 'starter',
            file: 'src/sales-query.ts',
            snippet: 'const selected = rows.filter(row => row.month === query.month && (query.region === undefined || row.region === query.region));',
          },
        },
        notes: [
          {
            title: '为什么可选字段为 undefined 时不能补默认地区或默认线上？',
            body: '省略 region 代表查全部地区，省略 channel 代表查全渠道；只有字段明确传入时才施加过滤。同时 querySchema 与 JSON Schema 已限定渠道为 online 或 offline，未知渠道在工具执行前就会被 validateCall 拒掉。',
          },
        ],
      },
      criteria: [
        {
          id: 'add-channel-intersection',
          label: '在 selectedRows 补齐渠道交集条件',
          hint: '在 src/sales-query.ts 的 selectedRows 中用逻辑与追加 (query.channel === undefined || row.channel === query.channel)，省略渠道时不过滤。',
          anyOf: ['selectedrows', 'row.channel', '渠道.*交集', 'query.channel', 'sales-query.ts'],
        },
        {
          id: 'reexport-and-wire-sales-query',
          label: '桥接旧模块并接入 salesTools 与新 factKey',
          hint: '让 tool-contract.ts 重导出 sales-query-contract、query-sales.ts 重导出 querySales；tools.ts 改导 sales-query，agent.ts 改用 salesTools，grounded-answer.ts 改导契约的 factKey 并更新 prompt.ts。',
          anyOf: ['salestools', 'factkey', '重导出', 'sales-query-contract', 'agent.ts.*salestools'],
        },
      ],
      referencePrompt: '在 src/sales-query.ts 的 selectedRows 中用逻辑与补上可选渠道交集条件（query.channel === undefined || row.channel === query.channel），省略地区或渠道时不额外收窄；将 src/tool-contract.ts 和 src/query-sales.ts 改为重导出新模块，更新 src/tools.ts 导入 sales-query，src/agent.ts 改用 salesTools，src/grounded-answer.ts 复用契约的 factKey，并在 src/prompt.ts 补充省略地区或渠道时不额外收窄的要求。',
      assistant: {
        intentSummary: '已补齐 src/sales-query.ts 的渠道交集筛选，并将工具注册、循环与终答核对全部切到 sales-query 新契约。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/sales-query.ts',
              snippet: 'const selected = rows.filter(row => row.month === query.month && (query.region === undefined || row.region === query.region) && (query.channel === undefined || row.channel === query.channel));',
            },
            text: '月份、已填地区与已填渠道三者取逻辑与交集；未填的可选字段返回 true 保持全量范围，避免把 AND 写成 OR 或补默认值。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/tools.ts',
              snippet: "import { querySales } from './sales-query';",
            },
            text: '通过 tool-contract.ts 与 query-sales.ts 重导出保持模块兼容，agent.ts 改为向 buildRequest 传入 salesTools，便于后续按课公开更多工具。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/grounded-answer.ts',
              snippet: "import { factSchema, factKey, type Receipt } from './tool-contract';",
            },
            text: '终答核对改用契约模块导出的 factKey，把 channel、后续地区分组与比较字段统一纳入一致性比对。',
            simulationNote: '可点下方推荐输入对照华东线下、全部地区线上与华东全渠道的返回结果，再运行验收套件核对多组干扰记录下的 rowIds 与未知渠道拦截。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对渠道交集、可选条件与未知渠道拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'aggregate-sales-regions',
    title: '分别汇总金额、条数与商品件数',
    order: 310,
    check: 'sales-regions',
    prerequisites: ['完成「按月份、地区和渠道取交集」，能按来源 ID 核对 selectedRows 的范围'],
    legacyTopics: ['2.7', '2.11', '2.12'],
    starter: channelQueryProject,
    reference: regionSummaryProject,
    input: '2026-10全部地区线上销售额',
    suggestedInputs: [
      { label: '全部地区线上排名', input: '2026-10全部地区线上排名', note: '调用 sales_by_region 输出地区分组' },
      { label: '按地区汇总线下销售', input: '2026-10按地区汇总线下销售额' },
    ],
    sampleOutput: allOnline,
    sampleResult: allOnline,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/agent.ts', 'src/grounded-answer.ts', 'src/sales-data.ts'],
      intro: {
        summary: '本课实现并注册 sales_by_region 地区汇总工具，按地区分别累计整数金额（分）、记录条数（rowCount）与商品件数（quantity），并按金额降序返回来源。',
        scaffoldNotice: {
          text: 'src/sales-query-contract.ts 已预置 regionTool、regionFactSchema 与 RegionFact，src/tools.ts 的 dispatch 也已支持校验地区汇总结果。本课修改 src/sales-query.ts、src/sales-query-contract.ts、src/tools.ts 和 src/prompt.ts；两月比较工具在下一课加入。',
          anchors: [
            {
              target: 'starter',
              file: 'src/sales-query-contract.ts',
              snippet: "export const regionTool = { type: 'function', name: 'sales_by_region',",
            },
          ],
        },
        observe: {
          prompt: '先用默认输入查看全部地区线上总额，再点下方「全部地区线上排名」填入并运行，观察起点是否公开了地区分组工具。',
          expectedPhenomenon: '起点 salesTools 里只有 queryTool，尚未公开和注册 sales_by_region，无法输出按地区排序的 groups（默认数据应为华东 120000 分、华南 90000 分、华北 70000 分）。',
          anchor: {
            target: 'starter',
            file: 'src/sales-query-contract.ts',
            snippet: 'export const salesTools = [queryTool];',
          },
        },
        notes: [
          {
            title: '为什么 rowCount 与 quantity 必须分开累计？',
            body: '一条销售记录可能包含多件商品。rowCount 统计匹配的记录条数，quantity 用安全整数 sum 累加每条记录的 row.quantity，amountCents 累加每条记录的整数分。没有记录的地区不出现在 groups 中，空集时 groups 与 rowIds 均为空且 amountCents 为 null。',
          },
        ],
      },
      criteria: [
        {
          id: 'implement-sales-by-region',
          label: '实现 salesByRegion 分组汇总与降序排序',
          hint: '在 src/sales-query.ts 复用 selectedRows 与 sum，按地区用 Map 分别累计 amountCents、rowCount、quantity 和 rowIds，按金额降序（同金额按地区名确定次序）返回 RegionFact，空集不补零地区。',
          anyOf: ['salesbyregion', 'rowcount.*quantity', '按地区.*汇总', '金额.*降序', '分组.*累计'],
        },
        {
          id: 'expose-and-register-region-tool',
          label: '公开 regionTool、注册工具并更新指令',
          hint: '在 src/sales-query-contract.ts 将 regionTool 加入 salesTools，在 src/tools.ts 导入并注册 sales_by_region，并在 src/prompt.ts 补充地区排名使用 sales_by_region。',
          anyOf: ['regiontool', 'sales_by_region', 'salestools', 'registertool.*region'],
        },
      ],
      referencePrompt: '在 src/sales-query.ts 实现 salesByRegion：复用 selectedRows 和安全整数 sum，用 Map 按地区分别累计 amountCents、rowCount、quantity 与 rowIds，按金额降序排列（同金额按地区名排序），空集不补造零销售地区；在 src/sales-query-contract.ts 把 regionTool 加入 salesTools，在 src/tools.ts 导入并注册 sales_by_region，同时在 src/prompt.ts 补充地区排名使用 sales_by_region。',
      assistant: {
        intentSummary: '已在 src/sales-query.ts 实现 salesByRegion，并在契约、工具注册与指令中公开 sales_by_region。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/sales-query.ts',
              snippet: 'export function salesByRegion(input: unknown, query: Query): RegionFact {',
              endSnippet: "    rowCount: selected.length, quantity: sum(groups.map(group => group.quantity)), rowIds: selected.map(row => row.id), groups, filters: query, dataset, unit: '分' };\n}",
            },
            text: '分组与总计共用同一批 selectedRows 记录，金额与商品件数都经过安全整数 sum 校验，同金额时按地区名稳定排序，无记录地区不会伪造为 0。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/sales-query-contract.ts',
              snippet: 'export const salesTools = [queryTool, regionTool];',
            },
            text: 'salesTools 公开 regionTool 后，agent.ts 自动将其随请求发送给模型，validateCall 也随之放行 sales_by_region 调用。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/tools.ts',
              snippet: 'if (salesTools.some(tool => tool.name === regionTool.name)) adapters.registerTool(regionTool.name, args => salesByRegion(data, querySchema.parse(args)));',
            },
            text: '在 registerSales 中按同名注册 salesByRegion，执行前再次经过 querySchema.parse，返回结果由 dispatch 用 regionFactSchema 核对。',
            simulationNote: '可用「2026-10全部地区线上排名」观察华东 120000 分、华南 90000 分、华北 70000 分，再运行验收套件核对换数据排名变化、不同件数与空集行为。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '运行「2026-10全部地区线上排名」核对地区分组结果',
          input: '2026-10全部地区线上排名',
        },
      },
    },
  },
  {
    ...common,
    id: 'compare-sales-months',
    title: '用两期事实计算差额与增幅',
    order: 320,
    check: 'sales-comparison',
    prerequisites: ['完成「分别汇总金额、条数与商品件数」，能按查询范围找到一份事实'],
    legacyTopics: ['1.11', '2.8', '2.9', '2.11', '4.14', '16.2'],
    starter: regionSummaryProject,
    reference: salesComparisonProject,
    input: '2026-10华东线上销售额',
    suggestedInputs: [
      { label: '比较两月华东线上', input: '比较2026-09和2026-10华东线上销售额', note: '先查两月再由 compare_sales 算差额和增幅' },
      { label: '比较两月全部地区线上', input: '比较2026-09和2026-10全部地区线上销售额' },
      { label: '比较空基期月份', input: '比较2026-08和2026-10华东线上销售额', note: '观察无记录基期返回 incomplete' },
    ],
    sampleOutput: online,
    sampleResult: online,
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/agent.ts', 'src/grounded-answer.ts', 'src/sales-data.ts'],
      intermediate: salesComparisonInitialProject,
      intro: {
        summary: '本课实现并接入 compare_sales 两月比较工具：只从本次运行已核实的 query_sales 事实 Map 取数计算差额与增长比值，同时区分缺事实、空期与零基期三类边界。',
        scaffoldNotice: {
          text: 'src/sales-query-contract.ts 已预置 comparisonTool、comparisonQuerySchema、comparisonFactSchema 与 queryKey，dispatch 也已支持按工具名校验 ComparisonFact。本课修改 src/sales-query.ts、src/sales-query-contract.ts、src/tools.ts、src/limits.ts 和 src/prompt.ts。',
          anchors: [
            {
              target: 'starter',
              file: 'src/sales-query-contract.ts',
              snippet: "export const comparisonTool = { type: 'function', name: 'compare_sales',",
            },
          ],
        },
        observe: {
          prompt: '先运行默认单月查询，再点下方「比较两月华东线上」填入并运行，观察起点能否完成两期程序比较。',
          expectedPhenomenon: '起点尚未公开和注册 compare_sales，且 src/limits.ts 上限仍为 3 次模型请求、4 次工具尝试，无法容纳两期拆批查询、程序比较和终答。',
          anchor: {
            target: 'starter',
            file: 'src/limits.ts',
            snippet: 'export const limits = { modelRequests: 3, toolCalls: 4, steps: 7 };',
          },
        },
        notes: [
          {
            title: '为什么增长比值保存为 0.2 而不是 20%？',
            body: '0.2 表示 20%（默认数据 s1 100000 分与 s5 120000 分，差额 20000 分，增长比值 0.2）。核心事实保存未格式化的数值比值，展示层再按需转成百分数。beforeMonth 与 afterMonth 显式区分先后，即使模型先查 2026-10 再查 2026-09，基期仍然由月份决定。',
          },
          {
            title: '为什么 compare_sales 绝不接收模型传入的金额？',
            body: 'registerSales 在本次运行内维护 facts Map，只在 query_sales 真实返回并通过 queryFactSchema 后写入；compare_sales 只读这份 Map，防止模型编造或改写期初/期末金额。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'implement-compare-sales',
            label: '实现 compareSales 匹配两期事实并算差额增幅',
            hint: '在 src/sales-query.ts 实现 compareSales：按 beforeMonth、afterMonth 与同地区/渠道匹配事实，缺事实返 missing_fact、空期返 empty_period，两期都存在时计算 deltaCents 与 growthRate。',
            anyOf: ['comparesales', 'compare_sales', 'deltacents', 'growthrate', '差额.*增幅', '两期.*比较'],
          },
          {
            id: 'register-facts-map',
            label: '用 facts Map 缓存已核实查询并公开注册 compare_sales',
            hint: '在 src/tools.ts 的 registerSales 建立 facts Map 记录 query_sales 结果，将 comparisonTool 加入 salesTools 并注册 compare_sales。',
            anyOf: ['facts.*map', 'comparisontool', 'salestools', '注册.*compare_sales', 'facts.*set'],
          },
          {
            id: 'expand-limits-and-prompt',
            label: '扩容 limits（4/6/10）并更新两月比较指令',
            hint: '把 src/limits.ts 调整为 modelRequests: 4、toolCalls: 6、steps: 10，并在 src/prompt.ts 说明先查两期同范围事实再调用 compare_sales。',
            anyOf: ['limits', 'modelrequests.*4', 'toolcalls.*6', 'steps.*10', 'prompt.ts.*比较'],
          },
        ],
        partialPrompt: '在 src/sales-query.ts 实现 compareSales，按 beforeMonth 和 afterMonth 匹配同范围事实，缺事实或空期返回 incomplete，两期都有记录时计算 deltaCents 与 growthRate；在 src/sales-query-contract.ts 把 comparisonTool 加入 salesTools，在 src/tools.ts 用 facts Map 保存 query_sales 已校验事实并注册 compare_sales；把 src/limits.ts 调整为 modelRequests 4、toolCalls 6、steps 10，并更新 src/prompt.ts 说明两月比较先查两期再调用 compare_sales。',
        intermediateAssistant: {
          intentSummary: '已接通 compareSales、facts Map 注册与 4/6/10 循环上限生成初版快照，但目前直接用 deltaCents / before.amountCents 计算增幅，漏掉了零基期守卫。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/sales-query.ts',
                snippet: 'return { ...base, status: \'ready\', deltaCents, growthRate: deltaCents / before.amountCents, reason: null };',
              },
              text: '常规两月比较（100000 分到 120000 分，差额 20000 分，比值 0.2）能跑通，但当基期有记录且金额为 0 分时，除以 0 会产生 Infinity 或 NaN，被 comparisonFactSchema 拒为 invalid_result。',
              simulationNote: '运行验收套件查看 zero-base 检查行失败证据：基期为 0 时仍应保留 deltaCents，同时把 growthRate 设为 null 并标出 zero_base。',
            },
            {
              anchor: {
                target: 'intermediate',
                file: 'src/tools.ts',
                snippet: 'const facts = new Map<string, QueryFact>();',
                endSnippet: '  if (salesTools.some(tool => tool.name === comparisonTool.name)) adapters.registerTool(comparisonTool.name, args => compareSales([...facts.values()], comparisonQuerySchema.parse(args)));',
              },
              text: 'facts Map 已按 queryKey 绑定本次运行实际查得的事实，compare_sales 不接受模型传入的金额。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件观察 zero-base 零基期检查变红',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'guard-zero-base',
            label: '补齐零基期守卫（zero_base 且 growthRate 为 null）',
            hint: '在 src/sales-query.ts 的 compareSales 中判断 before.amountCents === 0：返回 status: "zero_base"、reason: "zero_base"，保留 deltaCents，并将 growthRate 设为 null。',
            anyOf: ['zero_base', '零基期', '基期.*0', 'before.amountcents', '基期为零'],
          },
        ],
        referencePrompt: '在 src/sales-query.ts 的 compareSales 中补上零基期守卫：当 before.amountCents 为 0 时返回 status 和 reason 均为 zero_base、保留 deltaCents 且 growthRate 设为 null，不除以 0 编造增幅。',
        fullReferencePrompt: '在 src/sales-query.ts 实现 compareSales：按 beforeMonth 和 afterMonth 匹配同范围事实，缺事实或空期返回 incomplete；两期都有记录时若 before.amountCents 为 0 则返回 zero_base（保留 deltaCents、growthRate 为 null），否则计算 deltaCents 与 growthRate；把 comparisonTool 加入 salesTools，在 src/tools.ts 用 facts Map 记录 query_sales 事实并注册 compare_sales；把 src/limits.ts 调整为 modelRequests 4、toolCalls 6、steps 10 并更新 src/prompt.ts。',
        fastForwardNote: '首轮提示词已经同时覆盖了 compareSales 主流程、facts Map 注册、limits 扩容和 before.amountCents 为 0 的 zero_base 守卫，直接生成完整参考实现。若漏掉零基期守卫，基期为 0 的记录会触发除零产生 Infinity 导致校验失败。',
        finalAssistant: {
          intentSummary: '已在 src/sales-query.ts 补齐零基期 zero_base 守卫，完成两月比较的全部边界处理。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/sales-query.ts',
                snippet: "if (before.amountCents === 0) return { ...base, status: 'zero_base', deltaCents, growthRate: null, reason: 'zero_base' };",
              },
              text: '有记录的 0 分基期单独返回 zero_base：保留真实差额 deltaCents，将 growthRate 显式置为 null，与无记录的 empty_period 和读取失败的 missing_fact 清晰分开。',
              simulationNote: '运行验收套件后，可展开 comparison-normal / comparison-loop-reversed / comparison-loop-sequential 以及 zero-base、empty-base、partial-comparison 各检查行的执行轨迹，核对三种查询路径与三类异常回执。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/limits.ts',
                snippet: 'export const limits = { modelRequests: 4, toolCalls: 6, steps: 10 };',
              },
              text: '循环预算扩大到 4 次模型请求、6 次工具尝试与 10 个步骤，可完整支持分批查两期、调 compare_sales 再输出终答。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对正常/倒序/分批比较及零基期、空期与局部失败',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'sales-region-tool-challenge',
    title: '把地区排名接入完整循环',
    order: 330,
    check: 'sales-tool-challenge',
    prerequisites: ['完成前面的筛选、汇总和两月比较；能检查工具描述、注册与回执'],
    legacyTopics: ['2.12', '2.13', '2.11'],
    starter: salesRegionChallengeStarter,
    reference: salesComparisonProject,
    input: '2026-10华东线上销售额',
    suggestedInputs: [
      { label: '全部地区线上排名', input: '2026-10全部地区线上排名', note: '核对 sales_by_region 是否已公开注册' },
      { label: '比较两月华东线上', input: '比较2026-09和2026-10华东线上销售额' },
    ],
    sampleOutput: online,
    sampleResult: online,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/sales-query.ts', 'src/agent.ts', 'src/main.ts'],
      intro: {
        summary: '本课是销售查询工具接入挑战：起点工程保留了单月查询和两月比较，但地区排名链路有缺口。请先运行排名查询或验收套件定位缺口，独立补全工具公开与注册，确保原有查询和比较不回归。',
        scaffoldNotice: {
          text: '挑战起点的 src/sales-query.ts 已包含完整的 salesByRegion 函数，src/sales-query-contract.ts 也保留了 regionTool 与 regionFactSchema 定义，但工具尚未暴露给模型和执行器。请先观察失败轨迹再拟定修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/sales-query-contract.ts',
              snippet: 'export const salesTools = [queryTool, comparisonTool];',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，或点下方「全部地区线上排名」填入并运行起点，查看模型为何无法调用 sales_by_region。',
          expectedPhenomenon: '普通单月查询与两月比较正常，但地区排名相关检查全部失败：salesTools 缺少 regionTool，registerSales 也未注册 sales_by_region。',
          anchor: {
            target: 'starter',
            file: 'src/tools.ts',
            snippet: '  if (salesTools.some(tool => tool.name === comparisonTool.name)) adapters.registerTool(comparisonTool.name, args => compareSales([...facts.values()], comparisonQuerySchema.parse(args)));',
          },
        },
        notes: [
          {
            title: '为什么只写 salesByRegion 函数不足以通过挑战？',
            body: '验收套件核对完整工具调用链路：模型请求里的 tools 必须包含 sales_by_region 描述，执行器必须通过注册的函数产生真实 tool-call 与 tool-result 事件，并按原 call_id 回传核对。',
          },
        ],
      },
      criteria: [
        {
          id: 'expose-region-tool-in-sales-tools',
          label: '在 salesTools 公开 regionTool 描述',
          hint: '在 src/sales-query-contract.ts 将 regionTool 放回 salesTools 数组（[queryTool, regionTool, comparisonTool]），让模型与 validateCall 识别 sales_by_region。',
          anyOf: ['salestools', 'regiontool', 'sales-query-contract', '公开.*描述'],
        },
        {
          id: 'register-sales-by-region-handler',
          label: '在 registerSales 注册 sales_by_region 执行函数',
          hint: '在 src/tools.ts 的 registerSales 中用 adapters.registerTool 注册 regionTool.name 指向 salesByRegion(data, querySchema.parse(args))，保留 query_sales 与 compare_sales 注册不变。',
          anyOf: ['registertool', 'salesbyregion', 'sales_by_region', 'tools.ts.*注册'],
        },
      ],
      referencePrompt: '在 src/sales-query-contract.ts 将 regionTool 补回 salesTools（[queryTool, regionTool, comparisonTool]），并在 src/tools.ts 的 registerSales 中注册 regionTool.name 调用 salesByRegion(data, querySchema.parse(args))，保留已有 query_sales、facts Map 和 compare_sales 注册不变。',
      assistant: {
        intentSummary: '已在 src/sales-query-contract.ts 公开 regionTool 并在 src/tools.ts 补齐 sales_by_region 注册。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/sales-query-contract.ts',
              snippet: 'export const salesTools = [queryTool, regionTool, comparisonTool];',
            },
            text: '三项销售工具统一由 salesTools 导出，既决定模型收到的工具描述列表，也充当 validateCall 的白名单来源。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/tools.ts',
              snippet: 'if (salesTools.some(tool => tool.name === regionTool.name)) adapters.registerTool(regionTool.name, args => salesByRegion(data, querySchema.parse(args)));',
            },
            text: '注册 sales_by_region 后，单地区查询、地区排名和两月比较共用同一份 registerSales 与 dispatch 校验流程，互不覆盖。',
            simulationNote: '验收套件会替换金额、记录 ID 并删去华南记录，验证排名、地区数量、件数与来源一起随数据变化，同时复验单月查询与两月比较。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行挑战验收套件核对三项工具全部变绿',
        },
      },
    },
  },
  {
    ...common,
    id: 'debug-sales-query',
    title: '沿首个错误修复查询与比较',
    order: 340,
    check: 'sales-debug',
    prerequisites: ['完成「把地区排名接入完整循环」，能定位参数失败与范围不符的记录'],
    legacyTopics: ['4.13', '4.14', '8.9', '1.11', '2.13', '16.2'],
    starter: salesQueryDebugStarter,
    reference: salesComparisonProject,
    input: '2026-10华东线上销售额',
    suggestedInputs: [
      { label: '全部地区线上排名', input: '2026-10全部地区线上排名' },
      { label: '比较两月华东线上', input: '比较2026-09和2026-10华东线上销售额' },
    ],
    sampleOutput: online,
    sampleResult: online,
    conversation: {
      mode: 'two-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/tools.ts', 'src/grounded-answer.ts', 'src/sales-data.ts'],
      intermediate: salesQueryDebugInitialProject,
      intro: {
        summary: '本课是 S2 综合排错挑战：起点工程埋入了两处串联故障，先按当前报错解开参数拦截，再按 rowIds 定位筛选条件偏差。',
        scaffoldNotice: {
          text: '挑战起点保留了原有的循环、工具注册与终答核对逻辑，只在参数校验和记录筛选两处注入了缺陷。请先运行起点并观察执行轨迹中第一个报错，再按证据提出修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/sales-query-contract.ts',
              snippet: 'export function validateCall(value: unknown) {',
              endSnippet: '  return { call, args: args.data } as const;\n}',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点查看返回值与执行轨迹，确认有没有产生 tool-call 事件以及 errors 中报出了什么错误码。',
          expectedPhenomenon: '工具尚未执行就被拦在 validateCall，errors 返回 invalid_arguments：解码后的参数被注入故障改成了 month: "2026-13"。',
          anchor: {
            target: 'starter',
            file: 'src/sales-query-contract.ts',
            snippet: "if (decoded && typeof decoded === 'object') decoded = { ...decoded, month: '2026-13' };",
          },
        },
        notes: [
          {
            title: '为什么旧结论和后期读取故障都必须坚守工具事实边界？',
            body: '验收套件会传入一条声称「旧记忆称 2026-10 华东线上 999999 分」的提示，程序仍必须以本次 query_sales 返回的真实记录为准，不把未经核对的旧文字当作当前事实。后期读取故障未恢复时，两月比较应保留前期事实与失败回执，维持 incomplete，不补 0 也不算增幅。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'fix-validate-month-override',
            label: '移除 validateCall 覆写 2026-13 的故障',
            hint: '先在 src/sales-query-contract.ts 的 validateCall 中删除把 decoded.month 改成 2026-13 的注入代码，保留月份格式与额外字段校验。',
            anyOf: ['2026.*13', 'validatecall', 'sales-query-contract', '覆写.*月份', '改写.*月份', '覆盖.*月份'],
          },
        ],
        partialPrompt: '先修复 src/sales-query-contract.ts 的 validateCall：删除解码后把 month 改写为 2026-13 的注入故障，保留月份格式校验、额外字段拒绝和工具白名单。',
        intermediateAssistant: {
          intentSummary: '已移除 src/sales-query-contract.ts 中覆写 month 为 2026-13 的第一处故障生成初版快照，现在工具可以执行，但筛选结果仍混入了不属于目标范围的记录。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/sales-query.ts',
                snippet: 'const selected = rows.filter(row => row.month === query.month && (query.region === undefined || row.region === query.region) || (query.channel === undefined || row.channel === query.channel));',
              },
              text: '解开参数拦截后，用「2026-10华东线上销售额」运行会发现 rowIds 混入了线下以及其他月份和地区的记录：selectedRows 末尾把渠道交集误写成了逻辑或。',
              simulationNote: '现在重跑沙箱或运行验收套件，可以看到 channel-intersection、all-regions-online 等多项检查因 rowIds 和金额超范围而变红。',
            },
          ],
          nextAction: {
            kind: 'run-sandbox',
            label: '运行「2026-10华东线上销售额」核对初版 rowIds 混入越界记录',
            input: '2026-10华东线上销售额',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'fix-channel-intersection',
            label: '修复 selectedRows 渠道筛选逻辑与交集',
            hint: '沿 rowIds 定位到 src/sales-query.ts 的 selectedRows，把末尾渠道条件的逻辑或改回逻辑与交集，确保月份、地区和渠道同时满足。',
            anyOf: ['selectedrows', 'sales-query.ts', '渠道.*交集', '交集', '逻辑与', '逻辑或.*改', '同时满足'],
          },
        ],
        referencePrompt: '修复 src/sales-query.ts 的 selectedRows：把末尾渠道筛选的逻辑或改为逻辑与交集，确保月份、已填地区和已填渠道三个条件同时满足，不混入线下或其他月份记录。',
        fullReferencePrompt: '按错误链同时修复两处故障：先删除 src/sales-query-contract.ts 中 validateCall 把 month 改写为 2026-13 的注入代码并保留参数校验，再把 src/sales-query.ts 中 selectedRows 的渠道筛选从逻辑或改为逻辑与交集，确保只统计目标月份、地区和渠道的记录。',
        fastForwardNote: '首轮提示词已经同时定位并写齐了 validateCall 覆写 2026-13 与 selectedRows 渠道逻辑或两处故障，直接生成完整参考实现。实战排错时若只修第一处，解开参数阻断后仍会在 rowIds 中混入越界记录。',
        finalAssistant: {
          intentSummary: '已修复 src/sales-query.ts 中 selectedRows 的渠道交集条件，两处串联故障全部清除。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/sales-query.ts',
                snippet: 'const selected = rows.filter(row => row.month === query.month && (query.region === undefined || row.region === query.region) && (query.channel === undefined || row.channel === query.channel));',
              },
              text: '月份、地区和渠道恢复交集筛选，2026-10 华东线上只返回 s5（120000 分），不再混入线下或其他月份记录。',
              simulationNote: '验收套件会一并验证旧记忆干扰（999999 分）、三类两月比较顺序、零基期、空期与后期读取失败；可下载成品工程在本地复验同一套 sales-query 模块。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行 S2 全量排错验收套件确认全部边界变绿',
          },
        },
      },
    },
  },
];
