import { queryDefinition, queryHandlerCode, schemaCode } from '../course/chapter-two-support';
import type { ExecutionBudget, SandboxRequest } from '../execution/types';
import type { DemoPlan, Sale, SalesFact } from './session';

export const demoBudget: ExecutionBudget = { timeMs: 15000, outputChars: 32000, memoryBytes: 24 * 1024 * 1024, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 };

// The experience executes the same query function taught in chapter 2 inside the course sandbox.
export const demoProgram = `${schemaCode}
${queryHandlerCode}
const plan = course.data.plan;
const facts = [...course.data.savedFacts];
course.registerTool("query_sales", input => {
  const args = Query.parse(input);
  if (args.region !== plan.region || !plan.months.includes(args.month)) throw new Error("query_outside_task");
  if (course.data.failMonth === args.month) throw new Error("course_demo_interruption");
  const result = querySales(args);
  return { month: args.month, region: args.region, amountCents: result.totalCents,
    sourceIds: result.rows.map(row => row.id), rows: result.rows, unit: "分" };
});
const callIds = new Set();
const context = [{ role: "user", content: JSON.stringify({ question: course.data.question, plan, completedQueries: facts }) }];
for (let step = 0; step < 4; step++) {
  const response = await course.model({ input: context, tools: [${JSON.stringify(queryDefinition)}], max_output_tokens: 900,
    instructions: "只读查询课程销售数据。按 plan 的地区和月份调用 query_sales，先查较新的月份，再查较早的月份。completedQueries 是已经核对的查询结果，只需补查缺失月份。必须取得所有查询结果后才回答。金额为整数分，回答换算为元并注明来源。没有记录说明数据不足，不推断现实销售额。" });
  context.push(...response.output);
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) {
    if (!plan.months.every(month => facts.some(fact => fact.month === month))) throw new Error("missing_query_evidence");
    return { facts, modelAnswer: response.output_text };
  }
  for (const call of calls) {
    if (call.name !== "query_sales" || !call.call_id) throw new Error("unknown_tool");
    if (callIds.has(call.call_id)) throw new Error("duplicate_call_id");
    callIds.add(call.call_id);
    const args = Query.parse(JSON.parse(call.arguments));
    if (args.region !== plan.region || !plan.months.includes(args.month)) throw new Error("query_outside_task");
    const result = facts.find(fact => fact.month === args.month) ?? await course.tool(call.name, args, call.call_id);
    const index = facts.findIndex(fact => fact.month === result.month);
    if (index < 0) facts.push(result); else facts[index] = result;
    context.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  }
}
throw new Error("demo_request_limit");`;

export function demoRequest(question: string, plan: DemoPlan, rows: Sale[], savedFacts: SalesFact[] = [], failMonth?: string): SandboxRequest {
  return {
    code: demoProgram, data: { question, plan, rows, savedFacts, failMonth }, budget: demoBudget,
    simulation: { modelResponses: [
      { response: { output_text: '', output: [...plan.months].reverse().filter(month => !savedFacts.some(fact => fact.month === month)).map((month, index) => ({ type: 'function_call', name: 'query_sales', call_id: `demo-query-${index}`, arguments: JSON.stringify({ month, region: plan.region }) })) } },
      { response: { output_text: '已查询课程销售数据，请核对金额与来源。', output: [] } },
    ] },
  };
}
