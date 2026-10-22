import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import './prepare-zod.mjs';
const require = createRequire(import.meta.url);
const runtime = await build({ entryPoints: ['src/lib/project-course/standalone/runtime.ts'], bundle: true, platform: 'node', format: 'esm', write: false, minify: true, external: ['typescript', 'quickjs-emscripten', '@modelcontextprotocol/sdk'] });
const client = await build({ entryPoints: ['src/lib/project-course/standalone/client.tsx'], bundle: true, platform: 'browser', format: 'esm', write: false, minify: true, define: { 'process.env.NODE_ENV': '"production"' } });
const model = await build({ entryPoints: ['src/lib/project-course/standalone/model.ts'], bundle: true, platform: 'node', format: 'esm', write: false, minify: true, external: ['openai'] });
const source = await build({ entryPoints: ['src/lib/project-course/source.ts'], bundle: true, platform: 'node', format: 'esm', write: false, minify: true });
const assets = { 'source.mjs': source.outputFiles[0].text, 'model.mjs': model.outputFiles[0].text, 'runtime.mjs': runtime.outputFiles[0].text, 'app.js': client.outputFiles[0].text };
for (const [name, entry] of [['mcp.mjs','mcp.ts'],['mcp-server.mjs','mcp-server.ts'],['mcp-http-server.mjs','mcp-http-server.ts']]) { const result = await build({ entryPoints: [`src/lib/project-course/standalone/${entry}`], bundle: true, platform: 'node', format: 'esm', write: false, external: ['@modelcontextprotocol/sdk'] }); assets[name] = result.outputFiles[0].text; }
for (const name of ['mcp-query-worker.mjs', 'server.mjs', 'worker.mjs', 'index.html', 'styles.css', 'README.md']) assets[name] = await readFile(`src/lib/project-course/standalone/${name}`, 'utf8');
for (const name of ['gateway.ts', 'client.ts', 'validation.ts']) assets[`scaffold/models/${name}`] = await readFile(`src/lib/models/${name}`, 'utf8');
for (const name of ['client.ts','server.ts','http-client.ts','http-server.ts','query.ts','query-entry.ts','types.ts','isolated.ts','scope.ts']) assets[`scaffold/mcp/${name}`] = await readFile(`src/lib/mcp/${name}`, 'utf8');
for (const name of ['mcp.ts','mcp-http.ts','mcp-http-server.ts','mcp-server.ts','mcp-query-worker.mjs']) assets[`scaffold/mcp/${name}`] = await readFile(`src/lib/project-course/standalone/${name}`, 'utf8');
assets['package.json'] = JSON.stringify({ name: 'my-business-assistant', version: '1.0.0', private: true, type: 'module', packageManager: 'pnpm@11.7.0', engines: { node: '>=22.13.0' }, scripts: { start: 'node server.mjs', 'start:configured': 'node --env-file=.env server.mjs' }, dependencies: { '@modelcontextprotocol/sdk': JSON.parse(await readFile('node_modules/@modelcontextprotocol/sdk/package.json', 'utf8')).version, zod: require('zod/package.json').version, 'quickjs-emscripten': require('quickjs-emscripten/package.json').version, typescript: require('typescript/package.json').version, openai: JSON.parse(await readFile('node_modules/openai/package.json', 'utf8')).version } }, null, 2);
assets['.env.example'] = '# 可选：PORT=4102 pnpm start\n# 默认模拟，无需密钥。真实模式仅由本地服务读取以下环境变量。\nMODEL_PROVIDER=openai\nMODEL_NAME=\nOPENAI_API_KEY=\nDEEPSEEK_API_KEY=\n';
await mkdir('src/lib/project-course/generated', { recursive: true });
await writeFile('src/lib/project-course/generated/export-assets.ts', `export const exportAssets: Record<string, string> = ${JSON.stringify(assets)};\n`);
