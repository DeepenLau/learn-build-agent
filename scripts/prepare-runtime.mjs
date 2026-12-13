import { cp, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
await mkdir('public/runtime', { recursive: true });
await mkdir('src/lib/lessons/generated', { recursive: true });

// 把锁定的 Zod 打包成可注入 QuickJS 沙箱的源码（第 4 章 4.2/4.3 使用）。
// 用和 package.json 一致的 Zod 4，学员代码里的 import { z } from "zod" 在本地也是同一个版本。
// z.locales 里的几十种报错语言用不到，换成空模块，体积从约 490KB 降到约 200KB；默认的英文报错不受影响。
const stubLocales = {
  name: 'stub-zod-locales',
  setup(b) {
    b.onResolve({ filter: /locales\/index\.js$/ }, () => ({ path: 'zod-locales', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export {}', loader: 'js' }));
  },
};
const zodBundle = await build({
  stdin: { contents: 'import { z } from "zod"; globalThis.__courseZod = z;', resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'neutral',
  minify: true,
  plugins: [stubLocales],
});
await writeFile(
  'src/lib/lessons/generated/zod-source.ts',
  `// Generated from the locked Zod package by prepare-runtime.mjs.\nexport const zodSource = ${JSON.stringify(zodBundle.outputFiles[0].text)};\n`,
);

// 把宿主和沙箱共用的相同前缀字节数纯函数打包进 QuickJS（agent-harness 课程使用）。
const sharedPrefixBundle = await build({
  stdin: {
    contents:
      'import * as sp from "./src/lib/lessons/shared-prefix"; globalThis.__sharedPrefix = sp;',
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'neutral',
  minify: true,
});
await writeFile(
  'src/lib/lessons/generated/shared-prefix-source.ts',
  `// Generated from src/lib/lessons/shared-prefix.ts by prepare-runtime.mjs.\nexport const sharedPrefixSource = ${JSON.stringify(sharedPrefixBundle.outputFiles[0].text)};\n`,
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
