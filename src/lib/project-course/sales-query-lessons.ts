import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { channelQueryStarter, channelQueryProject, regionSummaryProject, salesComparisonProject, salesRegionChallengeStarter, salesQueryDebugStarter } from './sales-query-projects';
const code=(project:ProjectSource,file:string,from?:string,until?:string):GuideBlock=>{
 const lines=project.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.startsWith(from)):0;
 const end=until?lines.findIndex((line,index)=>index>start&&line.startsWith(until)):lines.length;
 if(start<0||end<=start)throw new Error('失效的查询课程引用');
 return{kind:'code',version:'reference',file,startLine:start+1,endLine:end};
};
const fact=(amountCents:number,rowIds:string[],filters:Record<string,string>)=>({status:'found',amountCents,rowIds,filters,dataset:'course-sales-v1',unit:'分'});
const answer=(value:unknown)=>({answer:'已根据查询事实组织说明，金额单位为分。',facts:[value],errors:[]});
const east=answer(fact(180000,['s5','s6'],{month:'2026-10',region:'华东'}));
const online=answer(fact(120000,['s5'],{month:'2026-10',region:'华东',channel:'online'}));
const allOnline=answer(fact(280000,['s5','s7','s9'],{month:'2026-10',channel:'online'}));
const common={stage:'S2',version:'1',checksVersion:'1',status:'published' as const,streaming:true};
export const salesQueryLessons:ProjectLesson[]=[
 {
  ...common,id:'filter-sales-channel',title:'按月份、地区和渠道取交集',order:300,check:'sales-filter',
  prerequisites:['完成「修复多发一次的循环并核对中断」，能在完整工程中找到查询函数与真实工具结果'],legacyTopics:['2.6','2.8','2.11','2.13'],
  starter:channelQueryStarter,reference:channelQueryProject,input:'2026-10华东销售额',sampleOutput:east,sampleResult:east,
  blocks:[
   {kind:'observe',text:'先运行上一版的全渠道查询：2026-10 华东共有 s5、s6，合计 180000 分。本课增加渠道条件；线上应只留下 s5 的 120000 分。省略渠道时仍查全渠道，省略地区时仍查所有地区。'},
   {kind:'text',text:'点击“补入本课提供的文件”取得 sales-query-contract.ts 与 sales-query.ts。新查询文件的起点保留了月份、地区筛选，本课补上渠道条件。契约文件也提供后续地区汇总和比较所需的类型与描述，当前 salesTools 只公开 query_sales；其它工具随后逐课接入。'},
   code(channelQueryProject,'src/sales-query-contract.ts','export const querySchema','const parameters'),
   code(channelQueryProject,'src/sales-query-contract.ts','const parameters','export const regionTool'),
   {kind:'task',text:'继续个人工程时，先迁移已有文件的引用：tool-contract.ts 改为重导出 sales-query-contract，query-sales.ts 改为重导出新模块的 querySales。自己的筛选、求和或数据检查写在 sales-query.ts，保留已有有效规则，再补渠道交集。补文件不会替换这些旧文件，也不会自动让工具使用新函数。'},
   code(channelQueryProject,'src/tool-contract.ts'),code(channelQueryProject,'src/query-sales.ts'),
   {kind:'task',text:'在已有 tools.ts 把查询实现的 import 指向 sales-query。对照下面的注册与分发，保留只允许公开工具、参数校验和结果校验。agent.ts 改为导入 salesTools，并将 buildRequest 的第三个参数从 [queryTool] 改为 salesTools。main 仍保留自己的输入守卫、一次注册和 runAgent 调用；contracts 已具备本课需要的接口。'},
   code(channelQueryProject,'src/tools.ts'),{kind:'diff',file:'src/agent.ts'},
   {kind:'task',text:'在 grounded-answer.ts 导入新契约的 factKey，移除旧的本地 factKey 函数，保留 JSON 解码、字段规则和失败分支。新比较键会核对 channel，后续还会核对分组与比较字段。prompt 保留个人角色规则，补充“地区和渠道省略时不额外收窄”，继续要求按工具事实说明。'},
   code(channelQueryProject,'src/grounded-answer.ts'),
   {kind:'task',text:'在 selectedRows 中同时满足月份、已填写的地区和已填写的渠道。可选字段为 undefined 时该条件通过；不要补默认地区或默认线上。JSON Schema 与 querySchema 已声明 online/offline，未知渠道应在真实工具调用前被拒绝。'},
   code(channelQueryProject,'src/sales-query.ts','function selectedRows','function sum'),{kind:'diff',file:'src/sales-query.ts'},
   {kind:'observe',text:'试查华东线上、华东全渠道、全部地区线上，再只填月份。核对每次 rowIds，不只看总额。检查会加入其它月份与线下干扰；把 AND 写成 OR 或忽略渠道，即使样例金额碰巧正确，也会在替换数据时失败。'},
   {kind:'check'},
  ],
 },
 {
  ...common,id:'aggregate-sales-regions',title:'分别汇总金额、条数与商品件数',order:310,check:'sales-regions',
  prerequisites:['完成「按月份、地区和渠道取交集」，能按来源 ID 核对 selectedRows 的范围'],legacyTopics:['2.7','2.11','2.12'],
  starter:channelQueryProject,reference:regionSummaryProject,input:'2026-10全部地区线上销售额',sampleOutput:allOnline,sampleResult:allOnline,
  blocks:[
   {kind:'observe',text:'先查全部地区线上总额，再要求“2026-10 全部地区线上排名”。起点只公开 query_sales，还不能返回地区分组。接入 sales_by_region 后，默认数据应依次是华东 120000 分、华南 90000 分、华北 70000 分。'},
   {kind:'text',text:'一条记录可能销售多件商品。rowCount 统计记录条数，quantity 累加商品件数，amountCents 累加整数分。先调用同一个 selectedRows 取得范围，再用 Map 按地区累计；金额相同按地区名确定次序。没有记录的地区不补造“零销售”。'},
   {kind:'task',text:'在现有 sales-query.ts 的 querySales 后实现 salesByRegion。复用 selectedRows 和安全整数 sum；为每组分别累计金额、条数、件数与 rowIds，最后按金额降序排列。总额、总条数、总件数与来源也从这些实际记录产生。'},
   code(regionSummaryProject,'src/sales-query.ts','export function salesByRegion'),{kind:'diff',file:'src/sales-query.ts'},
   {kind:'task',text:'契约模块已提供 regionTool 和 RegionFact。把 regionTool 加入 salesTools，在 tools.ts 导入 salesByRegion，并增加同名注册。现有 dispatch 会按工具名选择参数和结果规则；核对你保留的分发实现也支持 sales_by_region。agent 必须继续传 salesTools，main 只注册一次。在已有 prompt.ts 补充“地区排名使用 sales_by_region”，保留个人角色与终答约定。'},
   code(regionSummaryProject,'src/tools.ts','export function registerSales','export async function dispatch'),{kind:'diff',file:'src/tools.ts'},
   {kind:'observe',text:'运行排名并核对 groups、rowCount、quantity、amountCents 和 rowIds。再换成缺少华南、华北金额更高的新数据，地区数量和第一名都应变化；检查里每条记录的件数不同，不能把条数当件数。空集仍保留 filters、dataset 与单位，groups 和来源为空，金额为 null。'},
   {kind:'check'},
  ],
 },
 {
  ...common,id:'compare-sales-months',title:'用两期事实计算差额与增幅',order:320,check:'sales-comparison',
  prerequisites:['完成「分别汇总金额、条数与商品件数」，能按查询范围找到一份事实'],legacyTopics:['1.11','2.8','2.9','2.11','4.14','16.2'],
  starter:regionSummaryProject,reference:salesComparisonProject,input:'2026-10华东线上销售额',sampleOutput:online,sampleResult:online,
  blocks:[
   {kind:'observe',text:'先查一个月的华东线上数据。接好本课代码后，再输入“比较 2026-09 和 2026-10 华东线上销售额”。模型应先取得两份查询事实，再请求 compare_sales。默认记录为 s1 的 100000 分与 s5 的 120000 分，程序差额为 20000 分，增长比值为 0.2。'},
   {kind:'text',text:'增长比值 0.2 表示 20%，不是 0.2%。核心保存未格式化的比值，展示时再转成百分数。beforeMonth 与 afterMonth 明确先后，地区、渠道和数据集必须一致；查询顺序不能决定谁是基期。'},
   {kind:'task',text:'在 sales-query.ts 增加 compareSales，按月份与完整地区/渠道条件找 before、after。两期都 found 且基期非零时计算 deltaCents 与 growthRate；基期有记录但为 0，差额仍可计算，增长率为 null。空期或缺少事实时返回 incomplete，保留已有事实与缺失月份，不把缺失值填成 0。'},
   code(salesComparisonProject,'src/sales-query.ts','export function compareSales'),{kind:'diff',file:'src/sales-query.ts'},
   {kind:'task',text:'在 tools.ts 的 registerSales 中建立本次运行的 facts Map。query_sales 真正返回后先通过 queryFactSchema，再按 queryKey 保存；compare_sales 只读取这份 Map，不接受模型传来的金额。把 comparisonTool 加入 salesTools，并注册 compareSales。保留原有输入守卫与查询实现。'},
   code(salesComparisonProject,'src/tools.ts','export function registerSales','export async function dispatch'),{kind:'diff',file:'src/tools.ts'},
   {kind:'task',text:'将已有 limits.ts 调整为 modelRequests: 4、toolCalls: 6、steps: 10，容纳两期查询拆批、比较及终答。prompt 增加“比较前先取得同范围的两期事实，再调用 compare_sales”，保留已有角色和终答字段约定。所有请求仍经过原预算和 streamAnswer。'},
   code(salesComparisonProject,'src/limits.ts'),
   {kind:'observe',text:'用正常同批、倒序同批和分批查询复验。三种路径都应保留同一份 before/after、20000 分差额与 0.2 比值。把基期记录改成 0，再删除这期记录，最后用 failMonth: "2026-10" 注入后期读取失败，核对 zero_base、empty_period 与 missing_fact 的区别。'},
   {kind:'text',text:'第二期失败时，终答保留第一期事实、原调用的失败回执与未完成比较。“运行完成”不表示两期比较已成功。比较值由程序生成后回传模型，模型负责说明；后续报告继续核对这份事实，不能另用模板金额覆盖它。'},
   {kind:'check'},
  ],
 },
 {
  ...common,id:'sales-region-tool-challenge',title:'把地区排名接入完整循环',order:330,check:'sales-tool-challenge',
  prerequisites:['完成前面的筛选、汇总和两月比较；能检查工具描述、注册与回执'],legacyTopics:['2.12','2.13','2.11'],
  starter:salesRegionChallengeStarter,reference:salesComparisonProject,input:'2026-10华东线上销售额',sampleOutput:online,sampleResult:online,
  blocks:[
   {kind:'observe',text:'继续个人工程时，先要求不同月份的地区排名，再运行检查；已经接通就保留实现。参考起点故意漏掉地区工具的公开描述与注册，普通查询仍能运行。需要练习接入时，先保留当前工程再使用这个起点。'},
   {kind:'task',text:'让模型收到 sales_by_region 的描述，把同名函数注册到现有入口，再核对参数验证、实际分组执行与原 call_id 回传。只写 salesByRegion helper 或在返回对象中手填 groups，都不能替代完整工具调用。'},
   code(salesComparisonProject,'src/sales-query-contract.ts','export const regionTool','const money'),
   code(salesComparisonProject,'src/tools.ts','export function registerSales','export async function dispatch'),
   {kind:'diff',file:'src/sales-query-contract.ts'},{kind:'diff',file:'src/tools.ts'},
   {kind:'observe',text:'换一批金额、记录 ID 与缺少某地区的数据，核对排名、地区数量、总额与来源一起变化。再做单地区查询和两月比较，确认新增工具没有覆盖已有注册或改变其它工具的参数。'},
   {kind:'check'},
  ],
 },
 {
  ...common,id:'debug-sales-query',title:'沿首个错误修复查询与比较',order:340,check:'sales-debug',
  prerequisites:['完成「把地区排名接入完整循环」，能定位参数失败与范围不符的记录'],legacyTopics:['4.13','4.14','8.9','1.11','2.13','16.2'],
  starter:salesQueryDebugStarter,reference:salesComparisonProject,input:'2026-10华东线上销售额',sampleOutput:online,sampleResult:online,
  blocks:[
   {kind:'observe',text:'参考起点明确注入两处错误：参数解码后把月份改成 2026-13，筛选又把最后一个 AND 改为 OR。先运行，errors 会出现 invalid_arguments，尚未真正查询。继续个人工程时无需照搬故障；先用这些新范围检查自己的实现。'},
   {kind:'task',text:'先在 sales-query-contract.ts 的 validateCall 中删除覆盖月份的教学故障，保留月份格式与额外字段校验，再运行。现在能查询，但来源混入不属于目标范围的记录；沿 rowIds 回到 sales-query.ts，修复交集条件。每次只根据当前证据处理最先出现的问题。'},
   code(salesComparisonProject,'src/sales-query-contract.ts','export function validateCall'),
   code(salesComparisonProject,'src/sales-query.ts','function selectedRows','function sum'),
   {kind:'diff',file:'src/sales-query-contract.ts'},{kind:'diff',file:'src/sales-query.ts'},
   {kind:'observe',text:'换月份、渠道和数据再运行。检查会提供一条声称旧销售额为 999999 分的文字，仍要求查询当前记录；最终金额与来源必须来自本次工具结果。这里提供的是待核对旧结论，尚未实现长期记忆，不能将它当作已经验证的当前事实。'},
   {kind:'text',text:'后期读取故障未修复时，保留已成功的前期事实和失败回执，让比较保持 incomplete。不要为了让终答看起来完整而补零或计算增长率。恢复正常数据后重新查询，再完成比较。'},
   {kind:'observe',text:'运行完整检查，并下载当前个人工程。网页与本地使用同一套 sales-query 模块，用相同的渠道、倒序/分批、零基期和故障数据复验；修正自己的内部写法也应通过，不必替换成整份参考。'},
   {kind:'check'},
  ],
 },
];
