import {createServer} from 'node:http';
import {randomBytes,randomUUID} from 'node:crypto';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {isInitializeRequest} from '@modelcontextprotocol/sdk/types.js';
import {createSalesMcpServer} from './server';
import type {McpQueryRunner} from './query';
import type {McpScenario} from './types';

export async function startMcpHttpService(query:McpQueryRunner,dispose:()=>Promise<void>,scenario:McpScenario='normal') {
  const credential=randomBytes(32).toString('hex');
  const sessions=new Map<string,{transport:StreamableHTTPServerTransport;server:ReturnType<typeof createSalesMcpServer>}>();
  let closing:Promise<void>|undefined;
  const http=createServer(async(request,response)=>{
    const address=http.address();
    if(!address||typeof address==='string') {response.writeHead(503).end();return;}
    const host=`127.0.0.1:${address.port}`;
    if(request.headers.host!==host||request.headers.origin&&request.headers.origin!==`http://${host}`){response.writeHead(403).end();return;}
    if(request.url!=='/mcp'){response.writeHead(404).end();return;}
    if(request.headers.authorization!==`Bearer ${credential}`){response.writeHead(401).end();return;}
    if(!['GET','POST','DELETE'].includes(request.method??'')){response.writeHead(405).end();return;}
    if(closing){response.writeHead(503).end();return;}
    const fail=(status:number,code:number,message:string)=>{if(!response.headersSent){response.writeHead(status,{'content-type':'application/json'});response.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code,message}}));}else response.end();};
    try {
      let body:unknown;
      if(request.method==='POST'){
        if(!request.headers['content-type']?.startsWith('application/json')){fail(415,-32600,'JSON required');return;}
        const chunks:Buffer[]=[];let bytes=0;
        for await(const chunk of request){bytes+=chunk.length;if(bytes>64000){fail(413,-32600,'Request too large');return;}chunks.push(chunk);}
        try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,-32700,'Invalid JSON');return;}
      }
      const id=request.headers['mcp-session-id'];
      let session=typeof id==='string'?sessions.get(id):undefined;
      if(!session){
        if(id!==undefined){fail(404,-32001,'Unknown session');return;}
        if(request.method!=='POST'||!isInitializeRequest(body)){fail(400,-32600,'Initialize a session first');return;}
        if(sessions.size>=4){fail(503,-32000,'Session limit');return;}
        const transport=new StreamableHTTPServerTransport({sessionIdGenerator:randomUUID,maxRequestBodySize:64000,onsessioninitialized:sessionId=>{sessions.set(sessionId,{transport,server});}});
        const server=createSalesMcpServer(query,scenario);
        transport.onclose=()=>{if(transport.sessionId)sessions.delete(transport.sessionId);};
        await server.connect(transport);
        session={transport,server};
      }
      const current=session;
      // No resumption in this course: an interrupted POST stops that session's in-flight query.
      if(request.method==='POST')response.once('close',()=>{if(!response.writableEnded)void current.server.close();});
      await session.transport.handleRequest(request,response,body);
    }catch{fail(500,-32603,'MCP request failed');}
  });
  await new Promise<void>((resolve,reject)=>{http.once('error',reject);http.listen(0,'127.0.0.1',()=>{http.removeListener('error',reject);resolve();});});
  const address=http.address();if(!address||typeof address==='string')throw new Error('HTTP service unavailable');
  const close=()=>closing??=(async()=>{
    const done=new Promise<void>(resolve=>http.close(()=>resolve()));
    await Promise.all([...sessions.values()].map(session=>session.server.close()));sessions.clear();
    await dispose();http.closeAllConnections();await done;
  })();
  return {url:`http://127.0.0.1:${address.port}/mcp`,credential,close};
}
