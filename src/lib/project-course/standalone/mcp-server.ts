import { readFile } from 'node:fs/promises';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createSalesMcpServer } from '../../mcp/server';
import { createQueryRunner, type McpSnapshot } from '../../mcp/query';
import { createIsolatedQueryExecutor } from '../../mcp/isolated';
async function main() {
    const snapshot: McpSnapshot = JSON.parse(await readFile(process.argv[2], 'utf8'));
    const executor = createIsolatedQueryExecutor(new URL('.', import.meta.url));
    const server = createSalesMcpServer(createQueryRunner(snapshot, executor.execute), snapshot.scenario);
    let closing: Promise<void> | undefined;
    const close = () => closing ??= (async () => { await server.close(); await executor.close(); process.exit(0); })();
    process.stdin.once('end', () => { void close(); });
    process.once('SIGTERM', () => { void close(); });
    process.once('SIGINT', () => { void close(); });
    await server.connect(new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: 128000 }));
}
void main().catch(() => { process.exitCode = 1; });
