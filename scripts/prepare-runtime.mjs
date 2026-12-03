import { cp, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import './prepare-project-export.mjs';
const require = createRequire(import.meta.url);
await mkdir('public/runtime', { recursive: true });
const quickRequire = createRequire(require.resolve('quickjs-emscripten'));
await cp(quickRequire.resolve('@jitl/quickjs-wasmfile-release-sync/wasm'), 'public/runtime/quickjs.wasm');
await build({ entryPoints: ['src/lib/execution/worker.ts'], outfile: 'public/runtime/exercise-worker.js', bundle: true, platform: 'browser', format: 'esm', minify: true, external: ['node:fs', 'node:path', 'node:module', 'fs', 'path', 'os', 'perf_hooks', 'inspector'], define: { 'process.env.NODE_ENV': '"production"' } });
