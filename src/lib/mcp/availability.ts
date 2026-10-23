import {McpError} from '@modelcontextprotocol/sdk/types.js';
import type {McpScenario} from './types';
export const MCP_UNAVAILABLE_CODE=-32005;
/** A real service-side outage window; the query and SDK exchange still execute normally outside it. */
export function courseAvailability(scenario:McpScenario){
 let since:number|undefined;
 return (args:Record<string,unknown>)=>{
  if(!['mcp-circuit-down','mcp-circuit-recover','mcp-circuit-region'].includes(scenario))return;
  if(scenario==='mcp-circuit-region'&&args.region!=='华南')return;
  since??=Date.now();
  if(scenario==='mcp-circuit-recover'&&Date.now()-since>=500)return;
  throw new McpError(MCP_UNAVAILABLE_CODE,'Temporary course service outage. private-peer-fixture');
 };
}
