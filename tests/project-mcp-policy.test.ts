import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {mcpProbeProject,mcpProbeData} from './mcp-fixtures';

test('schema-valid queries outside the course month grant never return a fact',async()=>{
 const project={...mcpProbeProject,files:{...mcpProbeProject.files,'src/mcp-probe.ts':mcpProbeProject.files['src/mcp-probe.ts'].replace("month:'2026-10'","month:'2026-11'")}};
 const result=await executeSandbox({project,input:'probe',data:mcpProbeData,budget:{timeMs:5000}});
 assert.equal(result.status,'failed');assert.match(result.error!,/mcp_permission/);
 const response=result.events?.find(event=>event.kind==='mcp-message'&&(event.output as {message:{error?:{code:number}}}).message.error)?.output as {message:{error:{code:number}}};
 assert.equal(response.message.error.code,-32003);assert.ok(!result.events?.some(event=>event.kind==='final'));
});
