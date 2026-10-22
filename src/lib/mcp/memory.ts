import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpClient } from './client';
import { createSalesMcpServer } from './server';
import { createQueryRunner, type McpSnapshot, type ScopedExecutor } from './query';
export async function createMemoryMcp(snapshot: McpSnapshot, execute: ScopedExecutor) {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createSalesMcpServer(createQueryRunner(snapshot, execute), snapshot.scenario);
    await server.connect(serverTransport);
    return createMcpClient(clientTransport, 'memory', () => server.close(),async()=>{await server.close();return true;});
}
