// Format starter and practice code blocks inside lesson chapter files using Prettier,
// matching the editor's Format button options while preserving @@ / @? markers on split lines.
// Usage: pnpm format:lessons (check only: pnpm format:lessons --check)
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

// Keep in sync with PRETTIER_OPTIONS in src/lib/lessons/format.ts
const PRETTIER_OPTIONS = { parser: 'typescript', printWidth: 80 };
// Lesson chapter directories for all three courses
const DIRS = ['src/lib/lessons/chapters', 'src/lib/lessons/coding', 'src/lib/lessons/harness'];
// Match starter / practice template literals, allowing escaped backticks \` and backslashes
export const BLOCK = /^( {4}(starter|practice): `)((?:\\.|[^`\\])*)(`,)$/gm;
const MARK = /^@[@?]/;

const CACHE_PATH = 'node_modules/.cache/learn-build-agent/format-lessons.json';
const CACHE_VERSION = 1;

let prettierFormatPromise;
function getPrettierFormat() {
  prettierFormatPromise ??= import('prettier').then((m) => m.format);
  return prettierFormatPromise;
}

const cook = (raw) => new Function(`return \`${raw}\`;`)();
const uncook = (value) => value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

function lcsPairs(a, b) {
  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const t = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      t[i * w + j] =
        a[i] === b[j]
          ? t[(i + 1) * w + j + 1] + 1
          : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
    }
  }
  const pairs = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (t[(i + 1) * w + j] >= t[i * w + j + 1]) i++;
    else j++;
  }
  return pairs;
}

function squash(lines) {
  const chars = [];
  const owner = [];
  lines.forEach((line, i) => {
    for (const c of line) {
      if (!/\s/.test(c)) {
        chars.push(c);
        owner.push(i);
      }
    }
  });
  return { chars, owner };
}

async function formatPractice(source, where) {
  const format = await getPrettierFormat();
  const marks = [];
  const plain = [];
  for (const line of source.split('\n')) {
    const m = line.match(MARK);
    marks.push(m ? m[0] : null);
    plain.push(m ? line.slice(2) : line);
  }
  const out = (await format(plain.join('\n'), PRETTIER_OPTIONS)).split('\n');
  const before = squash(plain);
  const after = squash(out);
  const kinds = out.map(() => new Set());
  for (const [i, j] of lcsPairs(before.chars, after.chars)) {
    kinds[after.owner[j]].add(marks[before.owner[i]] ?? 'plain');
  }

  const problems = [];
  let prev = null;
  const lines = out.map((line, k) => {
    if (line.trim() === '') return line;
    const set = kinds[k];
    let mark;
    if (set.size === 0) mark = prev;
    else if (set.has('plain') && set.size > 1) {
      problems.push(`${where} 第 ${k + 1} 行把灰色行和已提供的代码排到了一起：${line.trim()}`);
      mark = '@@';
    } else if (set.has('plain')) mark = null;
    else mark = set.has('@@') ? '@@' : '@?';
    prev = mark;
    return (mark ?? '') + line;
  });
  return { text: lines.join('\n'), problems };
}

export async function formatLessonSource(source, file) {
  const format = await getPrettierFormat();
  const parts = [];
  const changed = [];
  const problems = [];
  let last = 0;
  for (const m of source.matchAll(BLOCK)) {
    const [, open, kind, code, close] = m;
    const where = `${file}:${source.slice(0, m.index).split('\n').length} ${kind}`;
    let value;
    if (kind === 'starter') value = await format(cook(code), PRETTIER_OPTIONS);
    else {
      const r = await formatPractice(cook(code), where);
      value = r.text;
      problems.push(...r.problems);
    }
    const next = uncook(value);
    if (next !== code) changed.push(where);
    parts.push(source.slice(last, m.index), open, next, close);
    last = m.index + m[0].length;
  }
  parts.push(source.slice(last));
  return { output: parts.join(''), changed, problems };
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

function computeCacheKey() {
  const require = createRequire(import.meta.url);
  const prettierVersion = require('prettier/package.json').version;
  const selfSource = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  return sha256(`${CACHE_VERSION}\0${prettierVersion}\0${JSON.stringify(PRETTIER_OPTIONS)}\0${selfSource}`);
}

function readCache(key) {
  try {
    const parsed = JSON.parse(readFileSync(CACHE_PATH, 'utf8'));
    if (parsed?.version === CACHE_VERSION && parsed.key === key && parsed.cleanFiles) {
      return parsed.cleanFiles;
    }
  } catch {
    // Ignore missing or corrupt cache
  }
  return {};
}

function writeCache(key, cleanFiles) {
  try {
    mkdirSync(dirname(CACHE_PATH), { recursive: true });
    writeFileSync(CACHE_PATH, JSON.stringify({ version: CACHE_VERSION, key, cleanFiles }));
  } catch {
    // Non-fatal if cache cannot be written
  }
}

async function processFilesInWorkers(entries, check) {
  const workerCount = Math.min(entries.length, Math.max(1, availableParallelism() - 1));
  if (workerCount <= 1 || entries.length < 4) {
    const results = [];
    for (const entry of entries) {
      const r = await formatLessonSource(entry.source, entry.path);
      if (!check && r.changed.length) writeFileSync(entry.path, r.output);
      results.push({ path: entry.path, hash: entry.hash, output: r.output, changed: r.changed, problems: r.problems });
    }
    return results;
  }

  const buckets = Array.from({ length: workerCount }, () => []);
  entries.forEach((entry, i) => buckets[i % workerCount].push(entry));
  const scriptUrl = new URL(import.meta.url);

  const chunks = await Promise.all(
    buckets.map(
      (batch) =>
        new Promise((resolvePromise, rejectPromise) => {
          const worker = new Worker(scriptUrl, {
            workerData: { batch, check },
          });
          let settled = false;
          worker.once('message', (msg) => {
            settled = true;
            resolvePromise(msg);
          });
          worker.once('error', (err) => {
            settled = true;
            rejectPromise(err);
          });
          worker.once('exit', (code) => {
            if (!settled && code !== 0) {
              rejectPromise(new Error(`format-lessons worker exited with code ${code}`));
            }
          });
        }),
    ),
  );

  const byPath = new Map();
  for (const chunk of chunks) {
    for (const item of chunk) byPath.set(item.path, item);
  }
  return entries.map((e) => byPath.get(e.path));
}

async function main() {
  const check = process.argv.includes('--check');
  const cacheKey = computeCacheKey();
  const prevClean = check ? readCache(cacheKey) : {};
  const nextClean = {};

  const paths = DIRS.flatMap((dir) =>
    readdirSync(dir)
      .filter((f) => f.startsWith('chapter-') && f.endsWith('.ts'))
      .sort()
      .map((f) => join(dir, f)),
  );

  const toProcess = [];
  for (const path of paths) {
    const source = readFileSync(path, 'utf8');
    const hash = sha256(source);
    if (check && prevClean[path] === hash) {
      nextClean[path] = hash;
      continue;
    }
    toProcess.push({ path, source, hash });
  }

  const problems = [];
  const changed = [];
  if (toProcess.length > 0) {
    const results = await processFilesInWorkers(toProcess, check);
    for (const r of results) {
      changed.push(...r.changed);
      problems.push(...r.problems);
      if (r.problems.length === 0 && (r.changed.length === 0 || !check)) {
        nextClean[r.path] = check ? r.hash : sha256(r.output);
      }
    }
  }

  writeCache(cacheKey, nextClean);

  for (const p of problems) console.error(p);
  console.log(`${check ? '需要格式化' : '已格式化'}：${changed.length} 段代码`);
  if (check && changed.length) {
    for (const c of changed) console.log('  ' + c);
    process.exitCode = 1;
  }
  if (problems.length) process.exitCode = 1;
}

if (!isMainThread && workerData?.batch) {
  (async () => {
    const out = [];
    for (const entry of workerData.batch) {
      const r = await formatLessonSource(entry.source, entry.path);
      if (!workerData.check && r.changed.length) writeFileSync(entry.path, r.output);
      out.push({
        path: entry.path,
        hash: entry.hash,
        output: workerData.check ? '' : r.output,
        changed: r.changed,
        problems: r.problems,
      });
    }
    parentPort.postMessage(out);
  })();
} else {
  const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  if (isCli) void main();
}
