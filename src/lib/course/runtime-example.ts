import type { Simulation } from '../execution/types';

export const runtimeExample = `// 可选观察：模型选择工具，工具结果再交回模型。
const response = await course.model({ input: "查看销售数据" });
const results = [];
for (const call of response.output) {
  if (call.type === "function_call") {
    const value = await course.tool(call.name!, JSON.parse(call.arguments!), call.call_id);
    results.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(value) });
  }
}
let answer = "";
for await (const delta of course.stream({ input: [...response.output, ...results] })) {
  answer += delta;
}
return { answer, results };`;

export const runtimeSimulation: Simulation = {
  modelResponses: [
    { response: { output_text: '', output: [{type:'function_call',call_id:'sales-query',name:'query_sales',arguments:'{}'}] }, delayMs: 80 },
    { deltas: ['已读取','三条销售记录。','你可以在轨迹中核对工具返回值。'], delayMs: 150 },
  ],
  tools: { query_sales: {kind:'query-sales',delayMs:80} },
};
