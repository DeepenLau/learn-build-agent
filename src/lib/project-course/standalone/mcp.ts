import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import {createStandaloneHttpMcp} from './mcp-http';
import {readMcpRequest} from '../../mcp/types';
import { createMcpClient } from '../../mcp/client';
import { mcpScenario } from '../../mcp/types';
import { readProjectSource } from '../source';
import type { McpSnapshot } from '../../mcp/query';
export { mcpErrorCode } from '../../mcp/types';
export async function createStandaloneMcp(value: McpSnapshot, initial?: unknown) {
    const requested=initial===undefined?undefined:readMcpRequest(initial);
    const kind=requested?.method==='initialize'?requested.transport??'stdio':'stdio';
    const snapshot = { project: readProjectSource(value.project), hasData: value.hasData, scenario: mcpScenario(value.scenario), ...(value.hasData ? { data: structuredClone(value.data) } : {}) };
    const temporary = await mkdtemp(join(tmpdir(), 'course-mcp-'));
    const path = join(temporary, 'snapshot.json');
    await writeFile(path, JSON.stringify(snapshot), { mode: 0o600 });
    if(kind==='http')return createStandaloneHttpMcp(path,()=>rm(temporary,{recursive:true,force:true}));
    // SDK stdio adds its documented safe default environment; no process.env spread or model credentials.
    const transport = new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('mcp-server.mjs', import.meta.url)), path], cwd: fileURLToPath(new URL('.', import.meta.url)), env: {}, stderr: 'pipe', maxBufferSize: 128000 });
    transport.stderr?.on('data', () => { });
    let started = false, resolveExit!: () => void;
    const exited = new Promise<void>(resolve => { resolveExit = resolve; });
    transport.onclose = () => resolveExit();
    const start = transport.start.bind(transport);
    transport.start = async () => { await start(); started = true; };
    return createMcpClient(transport, 'stdio', async () => { if (started)
        await exited; await rm(temporary, { recursive: true, force: true }); });
}
