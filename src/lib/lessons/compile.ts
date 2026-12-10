import tsBlankSpace from 'ts-blank-space';
import ts from 'typescript';

export type CompileResult = { ok: true; js: string } | { ok: false; message: string; line?: number };

/** 课时代码可以 import 的包：网页里换成沙箱提供的模拟实现，写法和本地项目一致。 */
const IMPORT_OPENAI = /^import\s+OpenAI\s+from\s+["']openai["'];?[ \t]*$/m;
/** z 由沙箱作为参数传给课时代码（课时 provides 含 'z'）。两种写法都是 Zod 4 文档里的标准引入方式。 */
const IMPORT_ZOD = /^import\s+(?:\{\s*z\s*\}|\*\s+as\s+z)\s+from\s+["']zod["'];?[ \t]*$/m;
/** 换成一行检查：这一课没有提供 Zod 时，给出明确提示，而不是之后报 z 是 undefined。 */
const ZOD_GUARD = 'typeof z === "undefined" && (() => { throw new Error("这一课没有提供 Zod，删掉 import zod 这一行。"); })();';
/** MCP 官方 SDK v2 的客户端、服务端和各自的 stdio 入口，由沙箱作为参数传给课时代码（课时 provides 含同名项）。 */
const MCP_IMPORTS: [RegExp, string][] = [
  [/^import\s+\{\s*Client\s*\}\s+from\s+["']@modelcontextprotocol\/client["'];?[ \t]*$/m, 'Client'],
  [/^import\s+\{\s*StdioClientTransport\s*\}\s+from\s+["']@modelcontextprotocol\/client\/stdio["'];?[ \t]*$/m, 'StdioClientTransport'],
  [/^import\s+\{\s*McpServer\s*\}\s+from\s+["']@modelcontextprotocol\/server["'];?[ \t]*$/m, 'McpServer'],
  [/^import\s+\{\s*serveStdio\s*\}\s+from\s+["']@modelcontextprotocol\/server\/stdio["'];?[ \t]*$/m, 'serveStdio'],
  // coding agent 课：Node 的 fs 和 path，沙箱里换成操作内存中小项目的实现
  [/^import\s+(?:\*\s+as\s+)?fs\s+from\s+["'](?:node:)?fs["'];?[ \t]*$/m, 'fs'],
  [/^import\s+(?:\*\s+as\s+)?path\s+from\s+["'](?:node:)?path["'];?[ \t]*$/m, 'path'],
];
const guard = (name: string) => `typeof ${name} === "undefined" && (() => { throw new Error("这一课没有提供 ${name}，删掉 import ${name} 这一行。"); })();`;

/** 把课时的 TypeScript 转成沙箱能执行的 JavaScript，只擦除类型，不做类型检查。 */
export function compileLesson(source: string): CompileResult {
  // 原地替换成一行声明，保持行号不变
  const prepared = MCP_IMPORTS.reduce(
    (code, [pattern, name]) => code.replace(pattern, guard(name)),
    source.replace(IMPORT_OPENAI, 'const OpenAI = globalThis.__OpenAI;').replace(IMPORT_ZOD, ZOD_GUARD),
  );
  const other = /^[ \t]*import\s/m.exec(prepared);
  if (other) {
    const line = prepared.slice(0, other.index).split('\n').length;
    return { ok: false, message: '这里只能 import OpenAI、Zod、MCP SDK（Client、StdioClientTransport、McpServer、serveStdio），以及 coding agent 课里的 node:fs 和 node:path。其他函数和工具平台已经提供，不用 import。', line };
  }
  const out = ts.transpileModule(prepared, {
    fileName: 'lesson.ts',
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  });
  const diagnostic = out.diagnostics?.[0];
  if (diagnostic) {
    const line = diagnostic.file && diagnostic.start != null ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1 : undefined;
    return { ok: false, message: '语法错误：' + ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '), line };
  }
  // transpileModule 会删空行、拆长语句，运行时报错的行号就和编辑器对不上。
  // 优先用 ts-blank-space 把类型换成空格，行列都不变；遇到 enum 这类没法原地擦除的语法，再退回 transpileModule。
  let unsupported = false;
  const blanked = tsBlankSpace(prepared, () => { unsupported = true; });
  return { ok: true, js: unsupported ? out.outputText.replace(/^export \{\};?\s*$/m, '') : blanked };
}
