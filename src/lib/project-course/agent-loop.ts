import type { ProjectSource } from '../execution/types';
import { salesToolProject } from './sales-tools';

const decision = `import type { ModelResponse } from './contracts';
import { callSchema } from './tool-contract';

export function decide(response: ModelResponse) {
  const calls = response.output.filter(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call').map(item => callSchema.parse(item));
  if (new Set(calls.map(call => call.call_id)).size !== calls.length) throw new Error('call_id_conflict：同批调用标识重复');
  if (calls.length) return { kind: 'tools' as const, calls };
  if (!response.output_text.trim()) throw new Error('invalid_response：没有工具调用或有效终答');
  return { kind: 'answer' as const, text: response.output_text };
}
`;
const firstMain = salesToolProject.files['src/main.ts']
  .replace("import { queryTool, callSchema }", "import { queryTool }")
  .replace("import { parseGroundedAnswer } from './grounded-answer';", "import { parseGroundedAnswer } from './grounded-answer';\nimport { decide } from './decision';")
  .replace("  const calls = response.output.filter(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call');\n  if (!calls.length) {\n    try { parseAnswer(input); } catch { throw new Error('missing_tool：销售问题未得到查询请求'); }\n    return { answer: parseAnswer(response.output_text) };\n  }", "  const decision = decide(response);\n  if (decision.kind === 'answer') {\n    try { parseAnswer(input); } catch { return parseGroundedAnswer(decision.text, []); }\n    return { answer: parseAnswer(decision.text) };\n  }\n  const calls = decision.calls;")
  .replace('const call = callSchema.parse(calls[0]);', 'const call = calls[0];')
  .replace("if (final.output.some(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call'))", "if (decide(final).kind === 'tools')");
export const decisionProject: ProjectSource = { ...salesToolProject, version: 'agent-decision-v1', files: { ...salesToolProject.files, 'src/decision.ts': decision, 'src/main.ts': firstMain } };
const batchMain = firstMain.replace("  if (calls.length !== 1) throw new Error('call_limit：本课只执行一次工具调用');\n  const call = calls[0];\n  const receipt = await dispatch(call, adapters);", "  const receipts = [];\n  for (const call of calls) receipts.push(await dispatch(call, adapters));")
  .replace("    { type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) },", "    ...receipts.map(receipt => ({ type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) })),")
  .replace('parseGroundedAnswer(final.output_text, [receipt])', 'parseGroundedAnswer(final.output_text, receipts)');
export const batchToolProject: ProjectSource = { ...decisionProject, version: 'agent-batch-v1', files: { ...decisionProject.files, 'src/main.ts': batchMain } };
const agent = `import type { Adapters } from './contracts';
import { limits } from './limits';
import type { Receipt } from './tool-contract';
import { queryTool } from './tool-contract';
import { buildRequest } from './budget';
import { streamAnswer } from './model';
import { decide } from './decision';
import { dispatch } from './tools';
import { parseAnswer } from './answer';
import { parseGroundedAnswer } from './grounded-answer';

export async function runAgent(input: string, adapters: Adapters, instructions: string) {
  const history: unknown[] = [{ role: 'user', content: input }];
  const receipts: Receipt[] = [];
  const seen = new Set<string>();
  const used = { modelRequests: 0, toolCalls: 0, steps: 0 };
  if (Object.values(limits).some(value => !Number.isSafeInteger(value) || value <= 0)) throw new Error('budget_error：次数上限必须是正整数');
  function reserve(kind: 'modelRequests' | 'toolCalls') {
    const code = kind === 'modelRequests' ? 'request_limit' : 'tool_limit';
    if (used[kind] >= limits[kind]) throw new Error(code + '：次数预算用完，已取得的事实保留在工具轨迹中');
    if (used.steps >= limits.steps) throw new Error('step_limit：执行步骤用完，已取得的事实保留在工具轨迹中');
    used[kind]++; used.steps++;
  }
  for (;;) {
    const request = buildRequest(used.modelRequests === 0 ? input : history, instructions, [queryTool]);
    reserve('modelRequests');
    const response = await streamAnswer(request, adapters);
    const decision = decide(response);
    if (decision.kind === 'answer') {
      if (!receipts.length) {
        try { parseAnswer(input); } catch { return parseGroundedAnswer(decision.text, receipts); }
        return { answer: parseAnswer(decision.text) };
      }
      return parseGroundedAnswer(decision.text, receipts);
    }
    if (decision.calls.some(call => seen.has(call.call_id))) throw new Error('call_id_conflict：本次历史已使用这个调用标识，拒绝猜测回执归属');
    for (const call of decision.calls) seen.add(call.call_id);
    history.push(...response.output);
    for (const call of decision.calls) {
      reserve('toolCalls');
      const receipt = await dispatch(call, adapters);
      receipts.push(receipt);
      history.push({ type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) });
    }
  }
}
`;
const loopMain = `import type { Adapters } from './contracts';
import { instructions } from './prompt';
import { registerSales } from './tools';
import { runAgent } from './agent';

export async function run(input: string, adapters: Adapters) {
  registerSales(adapters);
  return runAgent(input, adapters, instructions);
}
`;
export const boundedAgentProject: ProjectSource = { ...batchToolProject, version: 'agent-loop-v1', files: { ...batchToolProject.files, 'src/agent.ts': agent, 'src/limits.ts': 'export const limits = { modelRequests: 3, toolCalls: 4, steps: 7 };\n', 'src/main.ts': loopMain } };
export const resilientAgentProject: ProjectSource = { ...boundedAgentProject, version: 'agent-partial-v1', files: { ...boundedAgentProject.files,
  'src/query-sales.ts': boundedAgentProject.files['src/query-sales.ts']
    .replace('readError: z.boolean().optional()', 'readError: z.boolean().optional(), failRegion: z.enum(regions).optional()')
    .replace('decoded.data.readError)', 'decoded.data.readError || decoded.data.failRegion && decoded.data.failRegion === query.region)'),
} };

export const loopChallengeStarter: ProjectSource = { ...resilientAgentProject, version: 'agent-loop-challenge-start-v1', files: { ...resilientAgentProject.files, 'src/agent.ts': resilientAgentProject.files['src/agent.ts'].replace('used[kind] >= limits[kind]', 'used[kind] > limits[kind]') } };
