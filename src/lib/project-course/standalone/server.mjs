import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';
import { fork } from 'node:child_process';

const root = fileURLToPath(new URL('.', import.meta.url));
const active = new Map();
const assets = { '/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/styles.css': ['styles.css', 'text/css; charset=utf-8'] };
async function loadProject() {
  const manifest = JSON.parse(await readFile(resolve(root, 'project.json'), 'utf8'));
  if (typeof manifest.id !== 'string' || typeof manifest.version !== 'string' || typeof manifest.entry !== 'string') throw new Error('无效工程身份');
  if (!Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length > 64) throw new Error('无效工程文件集合');
  const directory = await realpath(resolve(root, 'project'));
  const files = {};
  let total = 0;
  for (const path of manifest.files) {
    if (typeof path !== 'string' || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.ts$/.test(path)) throw new Error('无效工程路径');
    const actual = await realpath(resolve(directory, path));
    if (!actual.startsWith(directory + sep)) throw new Error('文件超出工程范围');
    const source = await readFile(actual, 'utf8');
    total += source.length;
    if (total > 100_000) throw new Error('工程代码超过 100 KB');
    files[path] = source;
  }
  return { id: manifest.id, version: manifest.version, entry: manifest.entry, files };
}
function runProject(input, runId, scenario, onEvent, onSnapshot) {
  return new Promise(resolveResult => {
    const started = Date.now(), events = [], logs = [];
    let worker, projectSnapshot, finished = false;
    const finish = result => {
      if (finished) return;
      finished = true; clearTimeout(timer); active.delete(runId);
      if (worker) { worker.removeAllListeners('message'); worker.kill('SIGKILL'); }
      resolveResult({ ...result, events, logs, projectSnapshot, outputText: events.filter(event => event.kind === 'text-delta').map(event => String(event.output)).join(''), elapsedMs: Date.now() - started });
    };
    const timer = setTimeout(() => finish({ status: 'limited', error: '总运行时间已达到上限' }), 6500);
    active.set(runId, () => finish({ status: 'stopped', error: '已主动停止；已收到的内容已保留' }));
    void loadProject().then(project => {
      if (finished) return;
      projectSnapshot = { id: runId, projectId: project.id, version: project.version, sourceDigest: createHash('sha256').update(JSON.stringify(project)).digest('hex'), input, scenario };
      onSnapshot?.(projectSnapshot);
      // A separate process also contains native loader failures during cancellation.
      worker = fork(new URL('./worker.mjs', import.meta.url), [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], env: {}, execArgv: ['--max-old-space-size=256'] });
      worker.on('message', message => {
        if (finished) return;
        if (message.type === 'event') { events.push(message.event); onEvent?.(message.event); if (message.event.kind === 'log') logs.push(String(message.event.output)); }
        else if (message.type === 'result') finish(message.result);
      });
      worker.on('error', () => finish({ status: 'failed', errorKind: 'infrastructure', error: '隔离执行器启动失败' }));
      worker.on('exit', () => { if (!finished) finish({ status: 'failed', errorKind: 'infrastructure', error: '隔离执行器意外退出' }); worker.removeAllListeners(); });
      worker.send({ project, data: input, runId, scenario, budget: { timeMs: 5000 } });
    }).catch(() => finish({ status: 'failed', errorKind: 'execution', error: '工程文件无效，请检查 project.json 与 project/。' }));
  });
}
const server = createServer(async (request, response) => {
  const address = server.address();
  const hosts = [`127.0.0.1:${address.port}`, `localhost:${address.port}`];
  const origin = request.headers.origin;
  if (!hosts.includes(request.headers.host) || (origin && !hosts.some(host => origin === `http://${host}`))) { response.writeHead(403).end(); return; }
  try {
    const asset = assets[request.url];
    if (request.method === 'GET' && asset) { response.writeHead(200, { 'content-type': asset[1], 'cache-control': 'no-store' }); response.end(await readFile(resolve(root, asset[0]))); return; }
    if (request.method !== 'POST' || !['/api/run', '/api/stop'].includes(request.url) || request.headers['content-type'] !== 'application/json') { response.writeHead(404).end(); return; }
    const chunks = []; let size = 0;
    for await (const chunk of request) { size += chunk.length; if (size > 16000) { response.writeHead(413).end(); return; } chunks.push(chunk); }
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof value.runId !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(value.runId)) { response.writeHead(400).end(); return; }
    if (request.url === '/api/stop') { active.get(value.runId)?.(); response.writeHead(200).end('{}'); return; }
    if (typeof value.input !== 'string' || active.has(value.runId) || active.size >= 4) { response.writeHead(400).end(); return; }
    const streamed = request.headers.accept === 'application/x-ndjson';
    const write = message => { if (!response.destroyed) response.write(JSON.stringify({ ...message, runId: value.runId }) + '\n'); };
    if (streamed) { response.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' }); response.flushHeaders(); }
    response.once('close', () => active.get(value.runId)?.());
    const result = await runProject(value.input, value.runId, value.scenario ?? 'normal', streamed ? event => write({ type: 'event', event }) : undefined, streamed ? snapshot => write({ type: 'snapshot', snapshot }) : undefined);
    if (response.destroyed) return;
    if (streamed) { write({ type: 'result', result }); response.end(); }
    else { response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); response.end(JSON.stringify(result)); }
  } catch { if (!response.headersSent) response.writeHead(400); response.end('请求或工程文件无效，请检查 project.json 与 project/。'); }
});
server.listen(Number(process.env.PORT ?? 4102), '127.0.0.1', () => console.log(`工程已启动：http://127.0.0.1:${server.address().port}`));
function shutdown() { for (const stop of active.values()) stop(); server.close(); }
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
