'use client';

import { Button } from '@/components/ui/button';
import type { CheckReport, CheckRow } from '@/lib/execution/check';

const status = { checking: '模拟行为检查中', passed: '模拟行为检查通过', failed: '模拟行为检查未通过', stopped: '检查已停止', error: '检查执行器不可用' };
const rowStatus = { pending: '尚未执行', passed: '通过', failed: '未通过', stopped: '已停止', error: '执行器错误' };
export function ProjectCheckResults({ report, stale, onLocate }: { report: CheckReport; stale: boolean; onLocate: (row: CheckRow) => void }) {
  return <div className="project-check-report" data-check-status={report.status} data-check-run={report.snapshot?.id} data-check-stale={stale || undefined}>
    <p role="status">{stale ? '工程或规则已变化，检查结果已过期。' : status[report.status]}</p>
    <p className="text-sm">模拟模式 · 规则 {report.checksVersion} · 工程 {report.snapshot?.project.version} · 修订 {report.snapshot?.revision} · {report.rows.filter(row => row.state === 'passed').length}/{report.rows.length} 项通过</p>
    {report.message && <p>{report.message}</p>}
    <ol className="space-y-3">{report.rows.map(row => <li key={row.id} data-check-id={row.id} data-check-state={row.state}>
      <strong>{rowStatus[row.state]}：{row.label}</strong><p>{row.evidence ?? row.error ?? '这项尚未执行，不计为通过。'}</p>
      {row.runId && <details><summary>查看实际运行证据</summary><p>运行：{row.runId} · 执行状态：{row.resultStatus ?? '未返回'}</p><pre>{JSON.stringify({ actual: row.actual, events: row.events }, null, 2)}</pre></details>}
      {row.source?.file && <Button variant="outline" size="sm" onClick={() => onLocate(row)}>定位检查：{row.source.file}:{row.source.line}:{row.source.column}</Button>}
    </li>)}</ol>
  </div>;
}
