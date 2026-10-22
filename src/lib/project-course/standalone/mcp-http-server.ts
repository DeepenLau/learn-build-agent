import {readFile} from 'node:fs/promises';
import {createQueryRunner,type McpSnapshot} from '../../mcp/query';
import {createIsolatedQueryExecutor} from '../../mcp/isolated';
import {startMcpHttpService} from '../../mcp/http-server';
async function main(){
  if(!process.send)throw new Error('Private startup channel required');
  const snapshot:McpSnapshot=JSON.parse(await readFile(process.argv[2],'utf8'));
  const executor=createIsolatedQueryExecutor(new URL('.',import.meta.url));
  const service=await startMcpHttpService(createQueryRunner(snapshot,executor.execute),executor.close,snapshot.scenario);
  let closing:Promise<void>|undefined;
  const close=()=>closing??=service.close().finally(()=>process.exit(0));
  process.on('message',message=>{if(message&&typeof message==='object'&&'type'in message&&message.type==='close')void close();});
  process.once('disconnect',()=>{void close();});process.once('SIGTERM',()=>{void close();});process.once('SIGINT',()=>{void close();});
  process.send({type:'ready',url:service.url,credential:service.credential});
}
void main().catch(()=>{process.exitCode=1;process.disconnect?.();});
