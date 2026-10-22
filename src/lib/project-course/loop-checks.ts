import { sameValue, type BehaviorCheck, type CheckPlan } from '../execution/check';
import type { ModelRequest, ModelResponse, ProjectScenario, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';

const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const row = (id: string, region: string, amountCents: number, month = '2026-10') => ({ id, region, amountCents, month, channel: 'online', product: 'A', quantity: 1 });
const data = { dataset: 'loop-check-v2', rows: [row('east-new', '华东', 7100), row('south-new', '华南', 9300), row('other-month', '华东', 99999, '2026-09'), row('other-region', '华北', 55555)] };
const east = { status: 'found', amountCents: 7100, rowIds: ['east-new'], filters: { month: '2026-10', region: '华东' }, dataset: 'loop-check-v2', unit: '分' };
const south = { ...east, amountCents: 9300, rowIds: ['south-new'], filters: { month: '2026-10', region: '华南' } };
const single = '2026-10 华东销售额';
const multiple = '2026-10 华东和华南销售额';
const evidence = (result: SandboxResult) => `${result.status}；${result.events?.filter(event => event.kind === 'model-request').length ?? 0} 次模型请求；${result.events?.filter(event => event.kind === 'tool-call').length ?? 0} 次工具执行；${result.error ?? JSON.stringify(result.value)}`;
const facts = (value: unknown) => Array.isArray(value) ? value.map((item): Record<string, unknown> => ({ ...object(item), rowIds: [...(object(item).rowIds as string[] ?? [])].sort() })).sort((a,b) => JSON.stringify([object(a.filters).month, object(a.filters).region, a.dataset, a.unit, a.status, a.amountCents, a.rowIds]).localeCompare(JSON.stringify([object(b.filters).month, object(b.filters).region, b.dataset, b.unit, b.status, b.amountCents, b.rowIds]))) : null;

function feedbackIsPaired(result: SandboxResult, input: unknown) {
  const events = result.events ?? [], requests = events.filter(event => event.kind === 'model-request');
  for (const [index, request] of requests.entries()) {
    const sent = request.input as ModelRequest;
    if (!sent.stream || !Array.isArray(sent.tools) || !sent.tools.some(tool => object(tool).name === 'query_sales')) return false;
    if (index === 0 && (sent.input === input || Array.isArray(sent.input) && sent.input.some(item => object(item).role === 'user' && object(item).content === input))) continue;
    if (!Array.isArray(sent.input) || sent.input.filter(item => object(item).role === 'user' && object(item).content === input).length !== 1) return false;
    const history = sent.input, receipts = history.map(object).filter(item => item.type === 'function_call_output');
    const previous = requests.slice(0, index).flatMap(prior => (events.find(event => event.kind === 'model-response' && event.callId === prior.callId)?.output as ModelResponse | undefined)?.output ?? []);
    let offset = 0;
    for (const item of previous) { const found = history.findIndex((candidate, position) => position >= offset && sameValue(candidate, item)); if (found < 0) return false; offset = found + 1; }
    const calls = previous.filter(item => item.type === 'function_call');
    if (receipts.length !== calls.length) return false;
    for (const call of calls) {
      const paired = receipts.filter(receipt => receipt.call_id === call.call_id);
      if (paired.length !== 1) return false;
      let returned: Record<string, unknown>;
      try { returned = object(JSON.parse(String(paired[0].output))); } catch { return false; }
      const executed = events.find(event => event.kind === 'tool-call' && event.callId === call.call_id);
      if (executed) {
        const completed = events.find(event => event.operationId === executed.operationId && event.kind === 'tool-result');
        const failed = events.find(event => event.operationId === executed.operationId && event.kind === 'error');
        if (completed ? returned.ok !== true || !sameValue(returned.fact, completed.output) : !failed || returned.ok !== false || returned.code !== 'data_unavailable') return false;
      } else if (returned.ok !== false) return false;
    }
  }
  return requests.length > 0;
}

export function loopCheckPlan(lesson: ProjectLesson): CheckPlan {
  const checks: BehaviorCheck[] = [];
  function success(id: string, label: string, input: string, expectedFacts: unknown[], expectedCodes: string[] = [], scenario: ProjectScenario = 'normal', fixture: unknown = data, toolCount = expectedFacts.length + expectedCodes.length) {
    checks.push({ id, label, input, data: fixture, scenario, expected: { facts: expectedFacts, codes: expectedCodes, toolCount }, verify: (result, rule) => {
      const expected = rule.expected as { facts: unknown[]; codes: string[]; toolCount: number }, value = object(result.value), errors = Array.isArray(value.errors) ? value.errors.map(object) : [];
      const events = result.events ?? [], calls = events.filter(event => event.kind === 'tool-call');
      const lastInput = (events.filter(event => event.kind === 'model-request').at(-1)?.input as ModelRequest | undefined)?.input;
      const returnedErrors = Array.isArray(lastInput) ? lastInput.map(object).filter(item => item.type === 'function_call_output').flatMap(item => { try { const value = object(JSON.parse(String(item.output))); return value.ok === false ? [{ callId: item.call_id, code: value.code }] : []; } catch { return []; } }) : [];
      const errorKey = (error: Record<string, unknown>) => JSON.stringify([error.callId, error.code]);
      const allModelCalls = events.filter(event => event.kind === 'model-response').flatMap(event => (event.output as ModelResponse).output).filter(item => item.type === 'function_call');
      return { passed: typeof value.answer === 'string' && !!value.answer.trim() && sameValue(facts(value.facts), facts(expected.facts)) && sameValue(facts(events.filter(event => event.kind === 'tool-result').map(event => event.output)), facts(expected.facts)) && sameValue(errors.map(errorKey).sort(), returnedErrors.map(errorKey).sort()) && sameValue(errors.map(error => error.code).sort(), [...expected.codes].sort()) && errors.every(error => allModelCalls.some(call => call.call_id === error.callId)) && calls.length === expected.toolCount && feedbackIsPaired(result, rule.input), evidence: evidence(result) };
    } });
  }
  function failure(id: string, label: string, scenario: ProjectScenario, code: string, modelCount: number, toolCount: number, input = multiple) {
    checks.push({ id, label, input, data, scenario, expectedStatus: 'failed', verify: result => ({ passed: !!result.error?.includes(code) && result.events?.filter(event => event.kind === 'model-request').length === modelCount && result.events?.filter(event => event.kind === 'tool-call').length === toolCount && !result.events?.some(event => event.kind === 'final'), evidence: evidence(result) }) });
  }
  success('changed-data','替换金额、数据集和来源',single,[east],[],'tool-changed-id');
  success('direct-answer','首轮直答没有虚构工具事实','介绍当前能力',[],[],'normal',data,0);
  success('zero','保留有来源的零金额',single,[{...east,amountCents:0,rowIds:['zero']}],[],'normal',{...data,rows:[row('zero','华东',0)]});
  success('empty','空集仍保留查询范围',single,[{...east,status:'empty',amountCents:null,rowIds:[]}],[],'normal',{...data,rows:[]});
  success('read-failure','读取失败不冒充空集',single,[],['data_unavailable'],'normal',{...data,readError:true});
  for (const [scenario,code] of [['tool-unknown','unknown_tool'],['tool-prototype','unknown_tool'],['tool-bad-json','invalid_json'],['tool-bad-month','invalid_arguments'],['tool-extra-args','invalid_arguments']] as const) success(scenario,'错误调用按原标识反馈：'+code,single,[],[code],scenario,data,0);
  failure('empty-response','空白与非文本项不能完成','loop-empty','invalid_response',1,0);
  failure('duplicate-id','同批标识冲突前不执行','loop-duplicate-id','call_id_conflict',1,0);
  checks.push({id:'empty-input',label:'空输入不请求模型',input:' ',data,expectedStatus:'failed',verify:result=>({passed:!result.events?.some(event=>event.kind==='model-request'),evidence:evidence(result)})});
  if (lesson.check !== 'loop-decision') for (const scenario of ['normal','loop-reversed'] as const) success(`batch-${scenario}`,'同批完整执行与配对：'+scenario,multiple,[east,south],[],scenario);
  if (['loop-bounds','loop-partial','loop-challenge'].includes(lesson.check)) {
    success('sequential','不同批次取得同一组事实',multiple,[east,south],[],'loop-sequential');
    failure('reused-id','跨批复用旧标识拒绝再执行','loop-reused-id','call_id_conflict',2,1);
    failure('request-limit','不会多发第4次模型请求','loop-no-final','request_limit',3,3,single);
    failure('tool-limit','不会多派发第5个工具','loop-many-tools','tool_limit',1,4,single);
  }
  if (['loop-partial','loop-challenge'].includes(lesson.check)) for (const scenario of ['normal','loop-reversed','loop-sequential'] as const) success(`partial-${scenario}`,'华南故障保留华东事实：'+scenario,multiple,[east],['data_unavailable'],scenario,{...data,failRegion:'华南'});
  if (lesson.check === 'loop-challenge') {
    checks.push({id:'stop-after-fact',label:'主动停止保留成功查询',input:single,data,scenario:'loop-slow-final',stopAfterEvent:'tool-result',expectedStatus:'stopped',verify:result=>({passed:result.events?.filter(event=>event.kind==='tool-result').length===1&&!result.events?.some(event=>event.kind==='final'),evidence:evidence(result)})});
    checks.push({id:'deadline-after-fact',label:'超时保留成功查询且无终答',input:single,data,scenario:'loop-slow-final',expectedStatus:'limited',verify:result=>({passed:result.events?.filter(event=>event.kind==='tool-result').length===1&&!result.events?.some(event=>event.kind==='final'),evidence:evidence(result)})});
  }
  return {version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000},checks};
}
