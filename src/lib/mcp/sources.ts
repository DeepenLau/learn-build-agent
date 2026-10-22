import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
export interface McpSource {
    path: string;
    title: string;
    code: string;
}
export async function getMcpSources(includeHttp=false): Promise<McpSource[]> {
    'use cache';
    const files = [
        {path:'src/lib/mcp/diagnostics.ts',title:'协议错误轨迹：保留配对与代码，省略异常详情'},
        { path: 'src/lib/mcp/client.ts', title: 'SDK Client：初始化、发现、调用与关闭' },
        { path: 'src/lib/mcp/server.ts', title: 'SDK Server：协议能力与工具注册' },
        { path: 'src/lib/project-course/standalone/mcp.ts', title: '固定 stdio 命令与环境边界' },
        { path: 'src/lib/project-course/standalone/mcp-server.ts', title: 'stdio 服务进程与隔离查询入口' },
        { path: 'src/lib/mcp/query.ts', title: '捕获当前查询源码与运行预算' },
        { path: 'src/lib/mcp/query-entry.ts', title: '在 QuickJS 中加载你的注册与查询模块' },
    ];
    if(includeHttp)files.push(
        {path:'src/lib/mcp/http-client.ts',title:'HTTP Client：固定目标、会话终止与连接关闭'},
        {path:'src/lib/mcp/http-server.ts',title:'HTTP Server：授权、独立会话与资源释放'},
        {path:'src/lib/project-course/standalone/mcp-http.ts',title:'固定 HTTP 服务进程与私有启动信息'},
        {path:'src/lib/project-course/standalone/mcp-http-server.ts',title:'HTTP 服务进程与同一隔离查询'},
        {path:'src/lib/mcp/scope.ts',title:'课程服务授权的数据与只读范围'},
        {path:'src/lib/mcp/attack-samples.ts',title:'文档与网页投毒样本（合成资料）'},
    );
    return Promise.all(files.map(async (file) => ({ ...file, code: await readFile(file.path.includes('/standalone/') ? join(process.cwd(), 'src/lib/project-course/standalone', file.path.split('/').at(-1)!) : join(process.cwd(), 'src/lib/mcp', file.path.split('/').at(-1)!), 'utf8') })));
}
