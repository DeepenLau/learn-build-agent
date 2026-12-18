import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const CACHE_PATH = 'node_modules/.cache/learn-build-agent/prepare-runtime.json';
const CACHE_VERSION = 1;

const OUTPUTS = [
  'src/lib/lessons/generated/zod-source.ts',
  'src/lib/lessons/generated/shared-prefix-source.ts',
  'public/runtime/quickjs.wasm',
  'public/runtime/lesson-worker.js',
];

const GENERATED_INPUTS = new Set([
  'src/lib/lessons/generated/zod-source.ts',
  'src/lib/lessons/generated/shared-prefix-source.ts',
]);

async function fingerprintFile(filePath) {
  const [st, data] = await Promise.all([stat(filePath), readFile(filePath)]);
  const sha256 = createHash('sha256').update(data).digest('hex');
  return { size: st.size, mtimeMs: st.mtimeMs, sha256 };
}

async function fileMatches(filePath, expected) {
  let st;
  try {
    st = await stat(filePath);
  } catch {
    return false;
  }
  if (st.size !== expected.size) return false;
  if (st.mtimeMs === expected.mtimeMs) return true;
  const data = await readFile(filePath);
  return createHash('sha256').update(data).digest('hex') === expected.sha256;
}

async function isUpToDate() {
  if (process.argv.includes('--force') || process.env.FORCE_PREPARE_RUNTIME === '1') {
    return false;
  }
  let manifest;
  try {
    manifest = JSON.parse(await readFile(CACHE_PATH, 'utf8'));
  } catch {
    return false;
  }
  if (manifest?.version !== CACHE_VERSION || !manifest.inputs || !manifest.outputs) {
    return false;
  }
  const checks = [
    ...OUTPUTS.map((out) => (manifest.outputs[out] ? fileMatches(out, manifest.outputs[out]) : Promise.resolve(false))),
    ...Object.entries(manifest.inputs).map(([file, fp]) => fileMatches(file, fp)),
  ];
  const results = await Promise.all(checks);
  return results.every(Boolean);
}

if (!(await isUpToDate())) {
  const { build } = await import('esbuild');
  await Promise.all([
    mkdir('public/runtime', { recursive: true }),
    mkdir('src/lib/lessons/generated', { recursive: true }),
  ]);

  // Bundle the locked Zod package for QuickJS injection (Chapter 4.2/4.3).
  // Stub z.locales so the bundle shrinks from ~490KB to ~200KB while keeping default English errors.
  const stubLocales = {
    name: 'stub-zod-locales',
    setup(b) {
      b.onResolve({ filter: /locales\/index\.js$/ }, () => ({ path: 'zod-locales', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export {}', loader: 'js' }));
    },
  };

  const quickRequire = createRequire(require.resolve('quickjs-emscripten'));
  const wasmSrc = quickRequire.resolve('@jitl/quickjs-wasmfile-release-sync/wasm');

  const [zodBundle, sharedPrefixBundle] = await Promise.all([
    build({
      stdin: { contents: 'import { z } from "zod"; globalThis.__courseZod = z;', resolveDir: process.cwd() },
      bundle: true,
      write: false,
      metafile: true,
      format: 'iife',
      platform: 'neutral',
      minify: true,
      plugins: [stubLocales],
    }),
    build({
      stdin: {
        contents:
          'import * as sp from "./src/lib/lessons/shared-prefix"; globalThis.__sharedPrefix = sp;',
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      metafile: true,
      format: 'iife',
      platform: 'neutral',
      minify: true,
    }),
    cp(wasmSrc, 'public/runtime/quickjs.wasm'),
  ]);

  await Promise.all([
    writeFile(
      'src/lib/lessons/generated/zod-source.ts',
      `// Generated from the locked Zod package by prepare-runtime.mjs.\nexport const zodSource = ${JSON.stringify(zodBundle.outputFiles[0].text)};\n`,
    ),
    writeFile(
      'src/lib/lessons/generated/shared-prefix-source.ts',
      `// Generated from src/lib/lessons/shared-prefix.ts by prepare-runtime.mjs.\nexport const sharedPrefixSource = ${JSON.stringify(sharedPrefixBundle.outputFiles[0].text)};\n`,
    ),
  ]);

  const workerExternals = ['node:fs', 'node:path', 'node:module', 'fs', 'path', 'os', 'perf_hooks', 'inspector'];
  const workerBundle = await build({
    entryPoints: ['src/lib/lessons/worker.ts'],
    outfile: 'public/runtime/lesson-worker.js',
    bundle: true,
    metafile: true,
    platform: 'browser',
    format: 'esm',
    minify: true,
    external: workerExternals,
    define: { 'process.env.NODE_ENV': '"production"' },
  });

  const inputPaths = new Set(['scripts/prepare-runtime.mjs', wasmSrc]);
  for (const meta of [zodBundle.metafile, sharedPrefixBundle.metafile, workerBundle.metafile]) {
    if (!meta?.inputs) continue;
    for (const key of Object.keys(meta.inputs)) {
      if (key.includes(':') || key.startsWith('<')) continue;
      const normalized = key.replace(/^\.\//, '');
      if (GENERATED_INPUTS.has(normalized)) continue;
      inputPaths.add(normalized);
    }
  }

  const [inputEntries, outputEntries] = await Promise.all([
    Promise.all([...inputPaths].sort().map(async (p) => [p, await fingerprintFile(resolve(p))])),
    Promise.all(OUTPUTS.map(async (p) => [p, await fingerprintFile(resolve(p))])),
  ]);

  await mkdir(dirname(CACHE_PATH), { recursive: true });
  await writeFile(
    CACHE_PATH,
    JSON.stringify({
      version: CACHE_VERSION,
      inputs: Object.fromEntries(inputEntries),
      outputs: Object.fromEntries(outputEntries),
    }),
  );
}
