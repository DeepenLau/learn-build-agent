import { resilientAgentProject } from '../src/lib/project-course/agent-loop';
export const mcpProbeProject = { ...resilientAgentProject, entry: 'src/mcp-probe.ts', files: { ...resilientAgentProject.files,
  'src/mcp-service.ts': `import {queryTool,querySchema} from './tool-contract'; import {querySales} from './query-sales'; import {salesFixture} from './sales-data';
export function createMcpTools(context) { const data=context.hasData?context.data:salesFixture; return [{name:queryTool.name,description:queryTool.description+' 我修改过的描述。',inputSchema:queryTool.parameters,execute:(args)=>querySales(data,querySchema.parse(args))}]; }`,
  'src/mcp-probe.ts': `export async function run(input,adapters) { const initialized=await adapters.mcp({method:'initialize'}); const discovered=await adapters.mcp({method:'tools/list'}); const result=await adapters.mcp({method:'tools/call',params:{name:'query_sales',arguments:{month:'2026-10',region:'华东'}}}); const closed=await adapters.mcp({method:'close'}); return {initialized,discovered,result,closed}; }`,
} };
export const mcpProbeData={dataset:'mcp-test-v1',rows:[{id:'mcp-row',month:'2026-10',region:'华东',channel:'online',product:'A',quantity:1,amountCents:7100}]};

