import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {createMcpClient} from './client';
import {McpBoundaryError} from './types';

export function createHttpMcpClient(endpoint:string,credential:string,dispose:()=>Promise<void>) {
  const target=new URL(endpoint);
  if(target.protocol!=='http:'||target.hostname!=='127.0.0.1'||!target.port||target.pathname!=='/mcp'||target.search||target.hash||target.username||target.password)throw new McpBoundaryError('mcp_target');
  let lastDeleteStatus:number|undefined;
  const transport=new StreamableHTTPClientTransport(target,{
    requestInit:{headers:{authorization:`Bearer ${credential}`}},
    reconnectionOptions:{initialReconnectionDelay:1000,maxReconnectionDelay:1000,reconnectionDelayGrowFactor:1,maxRetries:0},
    fetch:async(input,init)=>{
      if(String(input)!==target.href)throw new McpBoundaryError('mcp_target');
      const response=await fetch(input,{...init,redirect:'manual'});
      if(response.status>=300&&response.status<400){await response.body?.cancel();throw new McpBoundaryError('mcp_target');}
      if(init?.method==='DELETE')lastDeleteStatus=response.status;
      let bytes=0;
      const body=response.body?.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({transform(chunk,controller){bytes+=chunk.byteLength;if(bytes>128000){controller.error(new McpBoundaryError('mcp_result'));return;}controller.enqueue(chunk);}}));
      return new Response(body??null,{status:response.status,statusText:response.statusText,headers:response.headers});
    },
  });
  return createMcpClient(transport,'http',dispose,async()=>{
    if(!transport.sessionId)return false;
    lastDeleteStatus=undefined;await transport.terminateSession();
    if(lastDeleteStatus!==200)throw new McpBoundaryError('mcp_termination');
    return true;
  });
}
