import type { EventRequirement, Lesson } from './types';
import { executionDeclarations, salesData } from './sales-data';

const code = `const question = "2026-10 华东销售额是多少？";

// 先直接运行。第二次只改上面的问题，下面的程序暂时不用修改。
const tools = [{
  type: "function", name: "query_sales",
  description: "按月份、地区查询课程销售额，返回整数分与来源记录。只读。",
  parameters: {
    type: "object",
    properties: { month: { type: "string" }, region: { type: "string", enum: ["华东", "华南", "华北"] } },
    required: ["month", "region"], additionalProperties: false,
  },
}];
// 这里保存问题和每次返回，下一轮模型才能接着已有结果工作。
const context: unknown[] = [{ role: "user", content: question }];
// 最多继续三轮，避免一直查询却没有答案。
for (let step = 0; step < 3; step++) {
  const response = await course.model({
    input: context, tools,
    instructions: "先查询指定月份和地区，再根据工具结果回答。金额由分换算为元，注明课程模拟数据和来源编号。没有记录时说明缺少数据，不推断实际销售额。问题不明确时先询问。",
  });
  context.push(...response.output);
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) return { answer: response.output_text };
  for (const call of calls) {
    if (call.name !== "query_sales" || !call.arguments || !call.call_id) throw new Error("invalid_action");
    // 模型只提出调用请求；程序在这里真正执行查询。
    const result = await course.tool(call.name, JSON.parse(call.arguments), call.call_id);
    // 把工具结果连同原调用编号交回模型，让它据此回答。
    context.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  }
}
throw new Error("已达到本次体验的步骤上限");`;

const feedbackEvents: EventRequirement[] = [
  { kind: 'model-request', min: 2, max: 2 },
  { kind: 'tool-call', label: 'query_sales', input: { month: '2026-10', region: '华东' }, min: 1, max: 1 },
  { kind: 'tool-result', label: 'query_sales 返回', min: 1, max: 1 },
  { kind: 'model-request', inputItems: [{ type: 'function_call_output', call_id: 'intro-sales' }] },
];
const answer = '2026-10 华东销售额为 1800 元，依据课程模拟数据中的 s5、s6。';

export const introLesson: Lesson = {
  id: '0.1', chapterId: '0', order: 1,
  title: '认识课程目标与业务助理项目',
  objective: '先体验业务助理如何完成任务，再运行查询代码，换个问题观察结果。',
  prerequisites: ['无需准备数据或 API Key；能修改引号内的一句话即可'],
  minutes: 10, status: 'published', version: '2',
  sections: [
    { title: '整套课程：做一个能完成报告任务的业务助理', paragraphs: [
      '**业务助理 Agent 是贯穿第 0～16 章的实践项目。**最终，你会给它一个业务任务，由它选择工具查询数据、分析结果，生成有数据依据的报告。你接着追问时，它能沿用当前对话中的条件；报告里的金额也能追溯到来源记录。',
      '交付报告前，助理会先让你查看内容和交付范围，获得批准后再执行。遇到错误或任务中断时，它要留下记录，并能从合适的位置继续。第 16 章的毕业挑战会换一份销售数据、加入模拟故障，检验完整的报告任务能否完成。',
      '第 0～4 章先做出能查数据、支持追问并处理错误的业务问答版本。后续章节再逐步加入外部工具、任务恢复和审批等能力，最后串成完整项目。目前已上线第 0～4 章，后续章节尚未上线；按课程规划，毕业任务可以在模拟环境中完成，接入真实服务和独立部署属于选修内容。',
    ] },
    { title: '第 0 章：学会完成一次模型调用', paragraphs: [
      '这一章先认识 Agent，并学会使用网页里的编辑器、运行按钮和练习检查。接着，你会把问题和要求交给模型，读取返回结果，遇到调用失败时找到原因，也会学会区分模拟响应与真实调用。',
      '**本章结束时，你要能修改输入和输出要求，完成并检查一次模型调用。**必修练习可以先用模拟响应完成，配置真实模型是选做。第 1 章再拆解模型如何决定下一步、程序如何执行工具并传回结果；第 2 章再动手实现查询工具。',
    ] },
    { title: '本节：先体验，再只改一个问题', paragraphs: [
      '先在右侧「成品体验」比较华东 9 月与 10 月的销售额，核对金额与来源，再追问“那华南呢”。你也可以把结果整理成报告，查看导出范围后决定是否批准。查询中断体验会保留已完成的结果，让你从缺失月份继续。',
      '成品体验使用课程销售记录，默认用模拟响应引导工具调用，查询与计算实际执行。对话和恢复位置保留在当前页面，刷新会清空；跨进程持久化会在第 5 章展开。第 5～16 章仍待上线，这里先体验报告和审批的目标流程。',
      '体验后切到「练习代码」，运行预先写好的销售查询版本：给出月份和地区，它调用查询工具，返回金额和来源记录。**本节只需运行、查看执行轨迹，再修改第一行的问题。**报告生成、审批和失败恢复的实现会在后续课程逐步讲解。',
      '数据、查询工具和运行代码都已准备好，保持默认的模拟模式，直接点击「运行代码」即可。不需要注册账号或配置 API Key，也不用先写筛选和求和。第一行以外的程序先保留，现在看不懂也没关系，先看它做了什么。',
    ] },
    { title: '跟着一次查询看执行过程', paragraphs: [
      '默认问题是“2026-10 华东销售额是多少？”。运行后，在「输出」里会看到 1800 元，来源是 s5、s6。点击「执行轨迹」，按顺序展开模型返回、query_sales 返回，以及第二次模型请求。',
      '**模型提出查询，程序执行工具，再把查到的结果交回模型组织回答。**第一次模型返回里只有查询名称和条件，还没有销售数据；工具返回后，第二次模型请求才带上金额和来源。你可以沿着这些记录，找到答案中的数字从哪里来。',
      '本节用固定规则模拟模型的选择和回答，只支持下面示例的问法。查询工具和你看到的代码会实际执行，数据来自课程样例。这个体验能展示执行过程，不能说明真实模型已经理解了问题；0.4 会继续解释两者的区别。',
    ] },
    { title: '只改问题，再运行一次', paragraphs: [
      '先点击「检查练习」，确认预置程序可以正常运行。这一节的起点本来就能通过，不需要找出一个隐藏错误。然后只把第一行问题里的“华东”改成“华南”，保留引号，再点击「运行代码」。答案应变成 1200 元，查询条件和来源也会变成华南、s7 和 s8。',
      '再试试“2026-09 华东销售额是多少？”，结果应为 1500 元；改成“2026-12 华东销售额是多少？”，会提示没有匹配记录。没有记录只表示这份课程数据里查不到，不能据此判断现实业务没有销售。',
      '教学模拟支持 YYYY-MM 格式的月份，以及华东、华南、华北三个地区。若改成“销售怎么样？”，它会提示你补全问题。改问题后先对照轨迹看结果；要重新检查默认问题，可以点击「恢复起点」。页面会先确认是否替换已有改动。',
    ], code: 'const question = "2026-10 华南销售额是多少？";' },
    { title: '学完这一节，你应该能说清什么', paragraphs: [
      '试着说明整套课程最终要交付什么、第 0 章要学会什么，以及本节体验了业务助理的哪一部分。',
      '你运行过预置程序，也至少换过一个问题。试着用自己的话说明：谁提出查询、谁执行查询、查到的数据怎样进入最后的回答。再确认答案中的月份、地区、金额单位和来源，都能在工具结果里找到。',
      '下一节会区分大模型、聊天机器人、工作流与 Agent，0.3 再练习编辑器的运行和检查操作。当前的检查只验证预置程序，学会了哪些内容由你自己标记。',
    ] },
  ],
  exercise: {
    version: "2.1", checksVersion: '2', starter: code, reference: code,
    failureCode: `return { answer: ${JSON.stringify(answer)} };`,
    hints: [
      '直接运行起点，再到执行轨迹里找第一次模型返回、工具返回和第二次模型请求。这一节不需要补代码。',
      '只改第一行引号里的问题，例如把“华东”改成“华南”。保留下面的程序，观察查询条件、金额和来源一起变化。',
    ],
    data: salesData, dataLabel: '课程已备好的销售记录', declarations: executionDeclarations,
    simulation: { modelResponses: [], modelPreset: 'sales-intro', tools: { query_sales: { kind: 'sum-sales', delayMs: 30 } } },
    checks: [
      { id: 'agent-cycle', label: '默认问题实际经历查询与反馈，回答华东 1800 元', expected: { answer }, events: feedbackEvents },
      { id: 'changed-data', label: '更换课程记录后，回答随工具结果变成 250 元',
        data: [
          { ...salesData[4], id: 'new-east', amountCents: 25000 },
          { ...salesData[6], amountCents: 900000 },
        ], expected: { answer: '2026-10 华东销售额为 250 元，依据课程模拟数据中的 new-east。' }, events: feedbackEvents },
      { id: 'no-data', label: '没有匹配记录时说明缺少数据', data: [], expected: { answer: '课程模拟数据中没有 2026-10 华东的匹配记录，无法据此判断实际销售额。' }, events: feedbackEvents },
    ],
    budget: { timeMs: 5000, outputChars: 16000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
    sampleOutput: answer,
    modelQuality: {
      criteria: ['回答是否对应你这次提出的月份和地区？', '金额与来源能否在工具返回中核对？', '没有匹配记录时，是否说明数据不足，而不是猜测实际销售额？'],
      examples: [
        { answer, assessment: '可以在工具返回中核对月份、地区、金额与来源。' },
        { answer: '华东销量很好，下个月还会增长。', assessment: '当前问题只查询一个月的销售额，工具结果不足以支持这个判断。' },
      ],
    },
  },
};
