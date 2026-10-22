import {McpError} from '@modelcontextprotocol/sdk/types.js';
// The service can read only this run's captured dataset; it has no dataset, field, or write selector.
export const courseQueryScope={operation:'read',months:['2026-09','2026-10'],fields:['month','region','channel']} as const;
export const MCP_PERMISSION_CODE=-32003;
export function assertQueryScope(name:string,args:Record<string,unknown>){
  if(name!=='query_sales'||Object.keys(args).some(key=>!courseQueryScope.fields.some(field=>field===key))||args.month!==undefined&&!courseQueryScope.months.some(month=>month===args.month))throw new McpError(MCP_PERMISSION_CODE,'Query is outside the granted course scope.');
}
