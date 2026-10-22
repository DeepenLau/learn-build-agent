import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
export interface McpSource {
    path: string;
    title: string;
    code: string;
}
export async function getMcpSources(): Promise<McpSource[]> {
    'use cache';
    const files = [
        { path: 'src/lib/mcp/client.ts', title: 'SDK Client：初始化、发现、调用与关闭' },
        { path: 'src/lib/mcp/server.ts', title: 'SDK Server：协议能力与工具注册' },
        { path: 'src/lib/project-course/standalone/mcp.ts', title: '固定 stdio 命令与环境边界' },
        { path: 'src/lib/project-course/standalone/mcp-server.ts', title: 'stdio 服务进程与隔离查询入口' },
        { path: 'src/lib/mcp/query.ts', title: '捕获当前查询源码与运行预算' },
        { path: 'src/lib/mcp/query-entry.ts', title: '在 QuickJS 中加载你的注册与查询模块' },
    ];
    return Promise.all(files.map(async (file) => ({ ...file, code: await readFile(file.path.includes('/standalone/') ? join(process.cwd(), 'src/lib/project-course/standalone', file.path.split('/').at(-1)!) : join(process.cwd(), 'src/lib/mcp', file.path.split('/').at(-1)!), 'utf8') })));
}
