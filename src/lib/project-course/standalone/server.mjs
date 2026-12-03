import {runProjectEvaluation,readEvaluationPlan,evaluationPlanMaxChars} from './evaluation.mjs';
import { createFileTaskStore } from './tasks.mjs';
import { createFilePreferenceStore } from './preferences.mjs';
import { createFileReportStore, reportIdentity } from './reports.mjs';
import { createContextStore } from './context.mjs';
import { createStandaloneMcp, mcpErrorCode } from './mcp.mjs';
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';
import { fork } from 'node:child_process';
import { readProjectSource, projectPairRequestBytes, ProjectSourceError, ProjectSourceLimitError } from './source.mjs';
import { createStandaloneModel, readModelConfig, modelErrorCode, modelErrorTiming, projectModelBudget } from './model.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
export function createStandaloneServer({ environment = process.env, transport = fetch } = {}) {
const active = new Map();
const reports=createFileReportStore(root);
const preferences=createFilePreferenceStore(root);
const tasks=createFileTaskStore(root);
const conversations = createContextStore(root);
const assets = { '/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/styles.css': ['styles.css', 'text/css; charset=utf-8'] };
async function loadProject(base=false) {
  const manifest = JSON.parse(await readFile(resolve(root, base?'base.json':'project.json'), 'utf8'));
  if (!Array.isArray(manifest.files) || manifest.files.some(path => typeof path !== 'string') || new Set(manifest.files).size !== manifest.files.length) throw new Error('无效工程文件集合');
  const project = readProjectSource({ ...manifest, files: Object.fromEntries(manifest.files.map(path => [path, ''])) });
  const directory = await realpath(resolve(root, base?'base':'project'));
  for (const path of Object.keys(project.files)) {
    const actual = await realpath(resolve(directory, path));
    if (!actual.startsWith(directory + sep)) throw new Error('文件超出工程范围');
    project.files[path] = await readFile(actual, 'utf8');
    // Stop reading as soon as the accumulated source exceeds the common limit.
    readProjectSource(project);
  }
  return project;
}
function runProject(input, runId, scenario, mode, onEvent, onSnapshot, dataSource = {}, conversation, evaluation) {
  return new Promise(resolveResult => {
    const started = Date.now(), events = [], logs = [];
    const controller = new AbortController(), modelCalls = new Map(), mcpCalls = new Map();
    const config = readModelConfig(environment);
    const model = mode === 'real' && config ? createStandaloneModel(config, transport) : undefined;
    let worker, projectSnapshot, mcp, task, finishing, finished = false;
    const finish = result => {
      if (finished) return finishing;
      finished = true; clearTimeout(timer); controller.abort(); evaluation?.signal?.removeEventListener('abort',stopEvaluation);
      if (worker) { worker.removeAllListeners('message'); worker.kill('SIGKILL'); }
      finishing = Promise.resolve(mcp).then(connection => connection?.close()).catch(() => {}).then(async () => { try{await task?.close?.();}catch{result={...result,status:'failed',error:'task_cleanup：任务锁未能正常释放'};} if(!evaluation)active.delete(runId); resolveResult({ ...result, events, logs, projectSnapshot, outputText: events.filter(event => event.kind === 'text-delta').map(event => String(event.output)).join(''), elapsedMs: Date.now() - started }); });
      return finishing;
    };
    const timer = setTimeout(() => finish({ status: 'limited', error: '总运行时间已达到上限' }), 6500);
    const stopEvaluation=()=>finish({status:'stopped',error:'评测已停止'});
    if(!evaluation)active.set(runId, () => finish({ status: 'stopped', error: '已主动停止；已收到的内容已保留' }));
    evaluation?.signal?.addEventListener('abort',stopEvaluation,{once:true});
    if(evaluation?.signal?.aborted){stopEvaluation();return;}
    void (evaluation?Promise.resolve(readProjectSource(evaluation.project)):loadProject()).then(async project => {
      if (finished) return;
      const sourceDigest=(await reportIdentity(project)).sourceDigest;
      if (finished) return;
      projectSnapshot = { id: runId, projectId: project.id, version: project.version, sourceDigest, input, ...dataSource, scenario, mode, ...(mode === 'real' && config ? { model: { provider: config.provider, model: config.model } } : {}) };
      onSnapshot?.(projectSnapshot);
      task=evaluation?evaluation.task:tasks.handler(project,{mode,model:mode==='real'&&config?{provider:config.provider,model:config.model}:null,configured:mode==='simulated'||!!config});
      // A separate process also contains native loader failures during cancellation.
      worker = fork(new URL('./worker.mjs', import.meta.url), [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], env: {}, execArgv: ['--max-old-space-size=256'] });
      worker.on('message', message => {
        if (finished) return;
        if(message.type==='preference-call' && message.runId===runId){
          const respond=payload=>{if(!finished && worker.connected)worker.send({...payload,runId,rpcId:message.rpcId});};
          if(!['context','load','save'].includes(message.operation))respond({type:'preference-error',error:'memory_operation'});
          else {const handler=evaluation?evaluation.preference:preferences.handler(project.id,conversation?.id??'temporary');if(!handler)respond({type:'preference-error',error:'memory_unavailable'});else void handler(message.operation,message.args).then(value=>respond({type:'preference-result',value}),error=>respond({type:'preference-error',error:String(error instanceof Error?error.message:error).slice(0,500)}));}
          return;
        }
        if(message.type==='task-call' && message.runId===runId){
          const respond=payload=>{if(!finished && worker.connected)worker.send({...payload,runId,rpcId:message.rpcId});};
          if(!task||!['context','lock','load','save','list'].includes(message.operation))respond({type:'task-error',error:'task_operation'});
          else void task(message.operation,message.args).then(value=>respond({type:'task-result',value}),error=>respond({type:'task-error',error:String(error instanceof Error?error.message:error).slice(0,500)}));
          return;
        }
        if(message.type==='report-call' && message.runId===runId){
          const respond=payload=>{if(!finished && worker.connected)worker.send({...payload,runId,rpcId:message.rpcId});};
          if(!['context','load','save','deliver'].includes(message.operation))respond({type:'report-error',error:'report_operation'});
          else void (evaluation?evaluation.report?evaluation.report(message.operation,message.args):Promise.reject(new Error('report_unavailable')):reports.handler(project)(message.operation,message.args)).then(value=>respond({type:'report-result',value}),error=>respond({type:'report-error',error:String(error instanceof Error?error.message:error).slice(0,500)}));
          return;
        }
        if (message.type === 'mcp-cancel' && message.runId === runId) { mcpCalls.get(message.rpcId)?.abort(); return; }
        if (message.type === 'mcp-call' && message.runId === runId) {
          if(evaluation&&evaluation.mcp!==true){worker.send({type:'mcp-error',code:'mcp_permission',runId,rpcId:message.rpcId});return;}
          const respond = payload => { if (!finished && worker.connected) worker.send({ ...payload, runId, rpcId: message.rpcId }); };
          if (typeof message.rpcId !== 'string' || mcpCalls.has(message.rpcId) || mcpCalls.size >= 8) { respond({ type: 'mcp-error', code: 'mcp_request' }); return; }
          const call = new AbortController(); mcpCalls.set(message.rpcId, call);
          const abort = () => call.abort(); controller.signal.addEventListener('abort', abort, { once: true });
          mcp ??= createStandaloneMcp({ project, hasData: Object.hasOwn(dataSource, 'data'), data: dataSource.data, scenario: mode === 'real' ? 'normal' : scenario }, message.request);
          void mcp.then(connection => connection.request(message.request, { signal: call.signal, timeMs: Math.max(1, projectModelBudget.timeMs - (Date.now() - started)), onMessage: value => { if (!call.signal.aborted) respond({ type: 'mcp-message', message: value }); } })).then(response => { if (!call.signal.aborted) respond({ type: 'mcp-result', response }); }, error => respond({ type: 'mcp-error', code: mcpErrorCode(error) })).finally(() => { mcpCalls.delete(message.rpcId); controller.signal.removeEventListener('abort', abort); });
          return;
        }
        if (message.type === 'model-cancel' && message.runId === runId) { modelCalls.get(message.rpcId)?.abort(); return; }
        if (message.type === 'model-call' && message.runId === runId) {
          const respond = payload => { if (!finished && worker.connected) worker.send({ ...payload, runId, rpcId: message.rpcId }); };
          if (!model) { respond({type:'model-error',code:'configuration'});return; }
          if (typeof message.rpcId !== 'string' || modelCalls.has(message.rpcId) || modelCalls.size >= 8) { respond({ type: 'model-error', code: 'invalid_request' }); return; }
          const call = new AbortController(); modelCalls.set(message.rpcId, call);
          const abort = () => call.abort(); controller.signal.addEventListener('abort', abort, { once: true });
          void model(message.request, { signal: call.signal, onDelta: text => { if (!call.signal.aborted) respond({ type: 'model-delta', text }); } }).then(response => { if (!call.signal.aborted) respond({ type: 'model-result', response }); }, error => respond({ type: 'model-error', code: modelErrorCode(error), ...modelErrorTiming(error) })).finally(() => { modelCalls.delete(message.rpcId); controller.signal.removeEventListener('abort', abort); });
          return;
        }
        if (message.type === 'event') { events.push(message.event); onEvent?.(message.event); if (message.event.kind === 'log') logs.push(String(message.event.output)); }
        else if (message.type === 'result') {
          const result = message.result;
          if (!evaluation && conversation && result.status === 'completed' && result.conversation && !conversations.commit(result.conversation)) {
            result.conversationError = '会话已切换或更新，本次结果未写入其它会话。'; delete result.conversation;
          }
          finish(result);
        }
      });
      worker.on('error', () => finish({ status: 'failed', errorKind: 'infrastructure', error: '隔离执行器启动失败' }));
      worker.on('exit', () => { if (!finished) finish({ status: 'failed', errorKind: 'infrastructure', error: '隔离执行器意外退出' }); worker.removeAllListeners(); });
      worker.send({ project, input, ...dataSource, conversation, runId, scenario, mode, budget: projectModelBudget, evaluation:!!evaluation, evaluationReport:!!evaluation?.report, evaluationPreference:!!evaluation?.preference, evaluationTask:!!evaluation?.task, evaluationMcp:evaluation?.mcp===true });
    }).catch(error => finish({ status: error instanceof ProjectSourceLimitError ? 'limited' : 'failed', errorKind: 'execution', error: error instanceof ProjectSourceError ? error.message : '工程文件无效，请检查 project.json 与 project/。' }));
  });
}
const server = createServer(async (request, response) => {
  const address = server.address();
  const hosts = [`127.0.0.1:${address.port}`, `localhost:${address.port}`];
  const origin = request.headers.origin;
  if (!hosts.includes(request.headers.host) || (origin && !hosts.some(host => origin === `http://${host}`))) { response.writeHead(403).end(); return; }
  try {
    if (request.method === 'GET' && request.url === '/api/model-config') { const config = readModelConfig(environment); response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); response.end(JSON.stringify({ configured: !!config, ...(config ? { identity: { provider: config.provider, model: config.model } } : {}) })); return; }
    if(request.method==='GET' && request.url==='/api/tasks'){const project=await loadProject();response.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify(await tasks.list(project.id)));return;}
    if(request.method==='GET' && request.url==='/api/reports'){response.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify(await reports.list()));return;}
    if(request.method==='GET' && /^\/api\/reports\/file\/[a-f0-9]{64}$/.test(request.url)){const key=request.url.split('/').at(-1),record=(await reports.list()).find(record=>record.effect?.key===key&&record.effect.status==='confirmed');if(!record){response.writeHead(404).end();return;}response.writeHead(200,{'content-type':'application/json','content-disposition':`attachment; filename="${record.effect.filename}"`,'cache-control':'no-store'}).end(await readFile(resolve(root,'.course-reports',record.effect.filename)));return;}
    if(request.method==='GET' && request.url==='/api/capabilities'){const project=await loadProject();response.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({reports:!!project.files['src/report-approval.ts'],mcp:!!project.files['src/mcp-transport.ts']||!!project.files['src/mcp-client.ts'],host:`127.0.0.1:${address.port}`}));return;}
    if(request.method==='GET' && request.url==='/api/source'){const project=await loadProject(),identity=await reportIdentity(project);response.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({...project,sourceDigest:identity.sourceDigest}));return;}
    if (request.method === 'GET' && request.url === '/api/conversations') {
      conversations.load();
      response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      response.end(JSON.stringify({ enabled: true, ...conversations.getSnapshot() })); return;
    }
    const asset = assets[request.url];
    if (request.method === 'GET' && asset) { response.writeHead(200, { 'content-type': asset[1], 'cache-control': 'no-store' }); response.end(await readFile(resolve(root, asset[0]))); return; }
    if (request.method !== 'POST' || !['/api/run', '/api/evaluate', '/api/stop', '/api/conversations','/api/reports/review'].includes(request.url) || request.headers['content-type'] !== 'application/json') { response.writeHead(404).end(); return; }
    const chunks = []; let size = 0;
    for await (const chunk of request) { size += chunk.length; if (size > (request.url==='/api/evaluate'?projectPairRequestBytes+evaluationPlanMaxChars*3+1024:16000)) { response.writeHead(413).end(); return; } chunks.push(chunk); }
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (request.url === '/api/conversations') {
      conversations.load();
      if (value.action === 'create') conversations.create();
      else if (value.action === 'select' && typeof value.id === 'string') conversations.select(value.id);
      else if (value.action === 'retry') conversations.retry();
      else { response.writeHead(400).end(); return; }
      response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); response.end(JSON.stringify({ enabled: true, ...conversations.getSnapshot() })); return;
    }
    if(request.url==='/api/reports/review'){const record=await reports.review(value.id,value.binding,value.decision);response.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify(record));return;}
    if (typeof value.runId !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(value.runId)) { response.writeHead(400).end(); return; }
    if (request.url === '/api/stop') { await active.get(value.runId)?.(); response.writeHead(200).end('{}'); return; }
    if(request.url==='/api/evaluate'){
      if(active.has(value.runId)||active.size>=4){response.writeHead(409).end();return;}
      const current=await loadProject(),baseline=value.replay?readProjectSource(value.replay.source):await loadProject(true),rules=value.replay?readProjectSource(value.replay.rules):current;
      if(active.has(value.runId)||active.size>=4){response.writeHead(409).end();return;}
      const controller=new AbortController();let ended;const done=new Promise(resolve=>{ended=resolve;});
      active.set(value.runId,async()=>{controller.abort();await done;});response.once('close',()=>controller.abort());
      response.writeHead(200,{'content-type':'application/x-ndjson; charset=utf-8','cache-control':'no-store'});response.flushHeaders();
      const write=message=>{if(!response.destroyed)response.write(JSON.stringify(message)+'\n');};
      try{
        let sequence=0;
        const result=await runProjectEvaluation({rules,frozenPlan:value.replay?readEvaluationPlan(value.replay.plan):undefined,textPreviewSamples:value.replay?.textPreviewSamples,candidates:[{label:value.replay?'原失败版本':'base 基准版本',project:baseline},{label:'当前工程',project:current}]},{signal:controller.signal,onProgress:report=>write({type:'progress',report}),execute:(request,options)=>runProject(request.input,`${value.runId}-${++sequence}`,request.scenario??'normal','simulated',undefined,undefined,Object.hasOwn(request,'data')?{data:request.data}:{},request.conversation,{project:request.project,signal:options?.signal,report:options?.report,preference:options?.preference,task:options?.task,mcp:options?.mcp!==null})});
        write({type:'result',report:result});
      }catch(error){write({type:'error',error:error instanceof Error?error.message:'评测执行器不可用'});}
      finally{active.delete(value.runId);ended();response.end();}return;
    }
    if ((typeof value.input !== 'string' && (!value.input || typeof value.input !== 'object' || Array.isArray(value.input))) || (value.mode !== undefined && !['simulated','real'].includes(value.mode)) || active.has(value.runId) || active.size >= 4) { response.writeHead(400).end(); return; }
    let conversation;
    if (value.conversationId !== undefined) {
      conversations.load(); conversation = conversations.capture();
      if (conversation.id !== value.conversationId) { response.writeHead(409).end(); return; }
    }
    const streamed = request.headers.accept === 'application/x-ndjson';
    const write = message => { if (!response.destroyed) response.write(JSON.stringify({ ...message, runId: value.runId }) + '\n'); };
    if (streamed) { response.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' }); response.flushHeaders(); }
    response.once('close', () => active.get(value.runId)?.());
    const result = await runProject(value.input, value.runId, value.scenario ?? 'normal', value.mode ?? 'simulated', streamed ? event => write({ type: 'event', event }) : undefined, streamed ? snapshot => write({ type: 'snapshot', snapshot }) : undefined, Object.hasOwn(value, 'data') ? { data: value.data } : {}, conversation);
    if (response.destroyed) return;
    if (streamed) {
      const terminal = { ...result };
      delete terminal.events; delete terminal.logs; delete terminal.outputText;
      write({ type: 'result', result: terminal }); response.end();
    }
    else { response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); response.end(JSON.stringify(result)); }
  } catch { if (!response.headersSent) response.writeHead(400); response.end('请求或工程文件无效，请检查 project.json 与 project/。'); }
});
const close = server.close.bind(server);
server.close = callback => { for (const stop of active.values()) stop(); return close(callback); };
return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = createStandaloneServer();
  server.listen(Number(process.env.PORT ?? 4102), '127.0.0.1', () => console.log(`工程已启动：http://127.0.0.1:${server.address().port}`));
  const shutdown = () => server.close();
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
}
