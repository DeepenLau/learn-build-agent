// Acceptance-only proxy: the application still calls its SDK gateway. Only the external HTTP transport is replaced.
import { createServer } from 'node:http';
import { handleModelRequest } from '../src/lib/models/server';
import { createModelFixture } from '../tests/model-fixture';

const fixture = createModelFixture('synthetic-browser-model-key');
const server = createServer(async (request, response) => {
  const controller = new AbortController();
  response.once('close', () => { if (!response.writableEnded) controller.abort(); });
  try {
    if (request.url === '/__fixture/status') { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(fixture.stats)); return; }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) if (typeof value === 'string' && !['host','connection','content-length'].includes(name)) headers.set(name, value);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const incoming = new Request(`http://127.0.0.1:4117${request.url}`, { method: request.method, headers, body, signal: controller.signal });
    const result = request.url === '/api/model' ? await handleModelRequest(incoming, fixture.transport) : await fetch(incoming);
    response.writeHead(result.status, Object.fromEntries([...result.headers].filter(([name]) => !['content-encoding','content-length','transfer-encoding'].includes(name))));
    if (result.body) { const reader = result.body.getReader(); try { for (;;) { const chunk = await reader.read(); if (chunk.done || response.destroyed) break; response.write(chunk.value); } } finally { await reader.cancel(); reader.releaseLock(); } }
    response.end();
  } catch { if (!response.destroyed) { if (!response.headersSent) response.writeHead(502); response.end('fixture proxy ended'); } }
});
server.listen(4118, '127.0.0.1', () => console.log('SDK transport fixture at http://127.0.0.1:4118; Next application at :4117'));
process.on('SIGTERM', () => server.close());
