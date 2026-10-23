import { writeFile } from 'node:fs/promises';
import { executeStandaloneEvaluation } from './evaluation-transport';
import type { ProjectEvaluation } from '../evaluation';

async function main() {
  const address = new URL(process.argv[2] ?? 'http://127.0.0.1:4102');
  if (address.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(address.hostname) || address.username || address.password || address.pathname !== '/' || address.search || address.hash) throw new Error('请使用 pnpm start 显示的本机 HTTP 地址。');
  const destination = process.argv[3] ?? `evaluation-${Date.now()}.json`;
  const controller = new AbortController(), originalFetch = globalThis.fetch;
  let latest: ProjectEvaluation | undefined;
  const stop = () => controller.abort();
  process.once('SIGINT', stop);
  globalThis.fetch = (input, init) => originalFetch(typeof input === 'string' && input.startsWith('/') ? new URL(input, address) : input, init);
  try {
    const report = await executeStandaloneEvaluation({ signal: controller.signal, onProgress: value => { latest = value; } });
    console.log(`评测状态：${report.status}；固定模拟，没有使用真实模型 Key。`);
    for (const source of report.sources) {
      const rows = report.rows.filter(row => row.candidate === source.label);
      const outcomes = Object.fromEntries(['success', 'partial', 'failed', 'cancelled', 'skipped', 'infrastructure'].map(outcome => [outcome, rows.filter(row => row.outcome === outcome).length]));
      console.log(`${source.label}：规则通过 ${rows.filter(row => row.passed).length}/${rows.length}；${JSON.stringify(outcomes)}`);
    }
    const current = report.rows.filter(row => row.candidate === report.sources.at(-1)?.label);
    if (report.status !== 'complete' || !current.length || current.some(row => !row.passed)) process.exitCode = 1;
  } finally {
    globalThis.fetch = originalFetch;
    process.removeListener('SIGINT', stop);
    if (latest) {
      await writeFile(destination, JSON.stringify(latest, null, 2) + '\n', { flag: 'wx' });
      console.log(`已保存 ${destination}；已有同名文件不会覆盖。未完成记录须按原状态解释。`);
    }
  }
}
void main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
