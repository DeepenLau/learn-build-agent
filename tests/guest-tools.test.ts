import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';

test('registered learner functions execute against supplied data and create paired host tool events', async () => {
  const result = await executeSandbox({ code: `
    course.registerTool('sum_local', (args) => course.data.filter(row => row.region === args.region).reduce((n,row) => n + row.amountCents,0));
    return await course.tool('sum_local', {region:'华东'}, 'east');`, data: [{region:'华东',amountCents:9},{region:'华南',amountCents:20}], simulation: {modelResponses:[]} });
  assert.equal(result.status, 'completed');
  assert.equal(result.value, 9);
  const events = result.events!.filter(event => event.kind.startsWith('tool-'));
  assert.deepEqual(events.map(({kind,callId}) => ({kind,callId})), [{kind:'tool-call',callId:'east'},{kind:'tool-result',callId:'east'}]);
  assert.equal(events[0].operationId, events[1].operationId);
});

test('real preset Zod validates before the learner handler and reports field paths', async () => {
  const result = await executeSandbox({ code: `
    const schema = course.z.object({month:course.z.string().regex(/^\\d{4}-(0[1-9]|1[0-2])$/)}).strict();
    course.registerTool('read_local', () => { throw new Error('must not run'); });
    const parsed = schema.safeParse({month:'2026-13'});
    if (!parsed.success) return {ok:false, paths:parsed.error.issues.map(issue => issue.path.join('.'))};
    return course.tool('read_local', parsed.data);` });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.value, {ok:false, paths:['month']});
  assert.equal(result.events!.filter(event => event.kind === 'tool-call').length, 0);
});

test('custom tool failures and caught limits retain real evidence without granting completion', async () => {
  const failed = await executeSandbox({code:`course.registerTool('fail', () => { throw new Error('read_failed'); }); try { await course.tool('fail', {}, 'f'); } catch {} return 'handled';`});
  assert.equal(failed.status, 'completed');
  assert.equal(failed.events!.find(event=>event.callId==='f' && event.kind==='error')!.error, 'read_failed');
  const limited = await executeSandbox({code:`course.registerTool('local', () => 1); for (let i=0;i<4;i++) { try { await course.tool('local', {}); } catch {} } return 'pretend';`,budget:{maxSteps:2}});
  assert.equal(limited.status, 'limited');
  assert.equal(limited.events!.filter(event=>event.kind==='tool-call').length, 2);
  const direct = await executeSandbox({code:`const f = () => 7; f(); return {kind:'tool-result',output:7};`});
  assert.equal(direct.events!.filter(event=>event.kind==='tool-result').length, 0);
});
