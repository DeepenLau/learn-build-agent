import {fork} from 'node:child_process';
import {createHttpMcpClient} from '../../mcp/http-client';
import {McpBoundaryError} from '../../mcp/types';
export async function createStandaloneHttpMcp(snapshotPath:string,dispose:()=>Promise<void>){
  const child=fork(new URL('mcp-http-server.mjs',import.meta.url),[snapshotPath],{cwd:new URL('.',import.meta.url),env:{} as NodeJS.ProcessEnv,stdio:['ignore','ignore','ignore','ipc'],execArgv:['--max-old-space-size=256']});
  let resolveExit!:()=>void;const exited=new Promise<void>(resolve=>{resolveExit=resolve;});child.once('exit',()=>resolveExit());
  let closing:Promise<void>|undefined;
  const close=()=>closing??=(async()=>{if(child.exitCode===null&&child.signalCode===null){if(child.connected)child.send({type:'close'});const timeout=setTimeout(()=>child.kill('SIGKILL'),2000);await exited;clearTimeout(timeout);}await dispose();})();
  try{
    const ready=await new Promise<{url:string;credential:string}>((resolve,reject)=>{
      const timer=setTimeout(()=>{cleanup();reject(new McpBoundaryError('mcp_connection'));},4000);
      const cleanup=()=>{clearTimeout(timer);child.removeListener('message',message);child.removeListener('error',fail);child.removeListener('exit',fail);};
      const fail=()=>{cleanup();reject(new McpBoundaryError('mcp_connection'));};
      const message=(value:unknown)=>{if(value&&typeof value==='object'&&'type'in value&&value.type==='ready'&&'url'in value&&typeof value.url==='string'&&'credential'in value&&typeof value.credential==='string'){cleanup();resolve({url:value.url,credential:value.credential});}};
      child.on('message',message);child.once('error',fail);child.once('exit',fail);
    });
    return createHttpMcpClient(ready.url,ready.credential,close);
  }catch(error){await close();throw error;}
}
