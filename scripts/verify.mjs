// Parallel verification orchestrator for `pnpm verify`.
// Runs prepare:runtime once, then runs format:lessons, lint, test, and next build
// (which in Next.js 16.5 runs route typegen + full `tsc --project tsconfig.json --noEmit`)
// concurrently.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const BIN_DIR = join(process.cwd(), 'node_modules', '.bin');
const bin = (name) => join(BIN_DIR, process.platform === 'win32' ? `${name}.cmd` : name);

function runCommand(cmd, args, env = {}) {
  const t0 = performance.now();
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...env },
    });
    const chunks = [];
    child.stdout.on('data', (d) => chunks.push(d));
    child.stderr.on('data', (d) => chunks.push(d));
    child.on('error', (err) => {
      resolve({
        ok: false,
        code: 1,
        ms: performance.now() - t0,
        output: Buffer.concat(chunks).toString('utf8') + `\n${err.message}`,
      });
    });
    child.on('close', (code) => {
      resolve({
        ok: code === 0,
        code: code ?? 1,
        ms: performance.now() - t0,
        output: Buffer.concat(chunks).toString('utf8'),
      });
    });
  });
}

async function runStep(name, fn) {
  const t0 = performance.now();
  const res = await fn();
  const ms = performance.now() - t0;
  const icon = res.ok ? '✓' : '✗';
  console.log(`${icon} ${name.padEnd(22)} ${(ms / 1000).toFixed(2)}s`);
  return { name, ...res, ms };
}

async function main() {
  const totalStart = performance.now();

  // 1. Prepare runtime artifacts once before parallel checks read them.
  const prep = await runStep('prepare:runtime', () =>
    runCommand(process.execPath, ['scripts/prepare-runtime.mjs']),
  );
  if (!prep.ok) {
    process.stderr.write(prep.output);
    process.exit(prep.code || 1);
  }

  const priorityTests = ['lessons.test.ts', 'i18n.test.ts', 'live-trace.test.ts'];
  const testFiles = readdirSync('tests')
    .filter((f) => f.endsWith('.test.ts'))
    .sort((a, b) => {
      const pa = priorityTests.indexOf(a);
      const pb = priorityTests.indexOf(b);
      if (pa !== -1 || pb !== -1) return (pa === -1 ? 999 : pa) - (pb === -1 ? 999 : pb);
      return a.localeCompare(b);
    })
    .map((f) => join('tests', f));

  // 2. Run all verification steps concurrently.
  // Next.js 16.5 `next build` invokes `next typegen` + project-local `tsc --project tsconfig.json --noEmit`
  // with incremental cache in `.next/cache/.tsbuildinfo`, avoiding duplicate typegen/tsc runs.
  const [formatRes, lintRes, testRes, buildRes] = await Promise.all([
    runStep('format:lessons', () =>
      runCommand(process.execPath, ['scripts/format-lessons.mjs', '--check']),
    ),
    runStep('lint', () =>
      runCommand(bin('eslint'), [
        '--cache',
        '--cache-location',
        'node_modules/.cache/eslint/.eslintcache',
        '--cache-strategy',
        'content',
      ]),
    ),
    runStep('test', () =>
      runCommand(bin('tsx'), ['--test', ...testFiles], {
        SANDBOX_POOL_SIZE: '4',
      }),
    ),
    runStep('typecheck + build', () =>
      runCommand(bin('next'), ['build']),
    ),
  ]);

  const all = [prep, formatRes, lintRes, testRes, buildRes];
  const failed = all.filter((r) => !r.ok);
  const totalSec = ((performance.now() - totalStart) / 1000).toFixed(2);

  if (failed.length > 0) {
    for (const f of failed) {
      console.error(`\n--- ${f.name} failed (exit ${f.code}) ---`);
      process.stderr.write(f.output);
    }
    console.error(`\nverify failed in ${totalSec}s`);
    process.exit(1);
  }

  console.log(`\nverify passed in ${totalSec}s`);
}

await main();
