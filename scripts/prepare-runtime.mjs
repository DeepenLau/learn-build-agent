import { cp, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
await mkdir('public/runtime', { recursive: true });
await mkdir('src/lib/lessons/generated', { recursive: true });

// 把锁定的 Zod 打包成可注入 QuickJS 沙箱的源码（第 4 章 4.2/4.3 使用）
const zodBundle = await build({
  stdin: { contents: 'import { z } from "zod/v3"; globalThis.__courseZod = z;', resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'neutral',
  minify: true,
});
await writeFile(
  'src/lib/lessons/generated/zod-source.ts',
  `// Generated from the locked Zod package by prepare-runtime.mjs.\nexport const zodSource = ${JSON.stringify(zodBundle.outputFiles[0].text)};\n`,
);

const quickRequire = createRequire(require.resolve('quickjs-emscripten'));
await cp(quickRequire.resolve('@jitl/quickjs-wasmfile-release-sync/wasm'), 'public/runtime/quickjs.wasm');
const workerExternals = ['node:fs', 'node:path', 'node:module', 'fs', 'path', 'os', 'perf_hooks', 'inspector'];
await build({
  entryPoints: ['src/lib/lessons/worker.ts'],
  outfile: 'public/runtime/lesson-worker.js',
  bundle: true,
  platform: 'browser',
  format: 'esm',
  minify: true,
  external: workerExternals,
  define: { 'process.env.NODE_ENV': '"production"' },
});
