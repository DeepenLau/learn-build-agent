'use client';

import { CodeSnippet } from './code-snippet';
import { useId } from 'react';
import { AlertCircle, CheckCircle2, Clock3, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Exercise } from '@/lib/course/types';
import type { ExecutionSnapshot, SourceLocation } from '@/lib/execution/types';
import type { CheckReport } from '@/lib/execution/check';
import './exercise-feedback.css';

export interface CheckSession { snapshot: ExecutionSnapshot; revision: number; report: CheckReport }
const labels = { checking: '检查中', passed: '通过', failed: '未通过', stopped: '已停止', error: '检查异常' };

export function ExerciseFeedback({ session, stale, onLocate }: { session: CheckSession | null; stale: boolean; onLocate: (source: SourceLocation) => void }) {
  if (!session) return <div className="empty-result"><CheckCircle2 size={25} /><p>尚未检查。检查练习会重新执行当前代码。</p><p>运行完成、规则检查通过与手动完成标记分别记录。</p></div>;
  const { report, snapshot } = session;
  const Icon = stale || report.status === 'failed' || report.status === 'error' ? AlertCircle : report.status === 'checking' ? Clock3 : report.status === 'stopped' ? Square : CheckCircle2;
  return <div className="exercise-feedback">
    <div className="result-title"><Icon size={17} />{stale ? '结果过期，需重新检查' : labels[report.status]}</div>
    <p className="result-meta">模拟检查 · 课时 {snapshot.lessonId} v{snapshot.lessonVersion} · 练习 v{report.exerciseVersion} · 规则 v{report.checksVersion} · {snapshot.id.slice(0, 8)}</p>
    <p>仅验证本课规则与模拟输入下的程序行为，不证明真实模型质量，也不自动标记学习完成。</p>
    {stale && <p className="stale-result">代码或课时规则已变化（包括重置和应用参考实现）。以下结果属于检查时的代码快照（{labels[report.status]}）。</p>}
    {report.message && <p className="error-message">{report.message}</p>}
    {report.rows.map(row => <div className="check-row" key={row.id}>
      <strong>{row.state === 'passed' ? '✓ 已通过' : row.state === 'failed' ? '× 未通过' : row.state === 'stopped' ? '□ 已停止' : row.state === 'error' ? '! 检查异常' : report.status === 'checking' ? '○ 待检查' : '○ 未执行'} · {row.label}</strong>
      {row.state !== 'pending' && !row.passed && <>
        <pre>{row.error ?? `返回结果不符合要求。\n实际：${JSON.stringify(row.actual) ?? 'undefined'}\n预期：${JSON.stringify(row.expected) ?? 'undefined'}`}</pre>
        {row.source ? <Button variant="outline" size="sm" disabled={stale} onClick={() => onLocate(row.source!)}>定位到第 {row.source.line} 行{stale ? '（代码已修改）' : ''}</Button> : row.state === 'failed' && <p className="feedback-note">无可靠源码位置，请对照本次快照和预期结果排查。</p>}
      </>}
    </div>)}
    <details><summary>查看本次检查的代码快照</summary><pre><CodeSnippet code={report.code} /></pre></details>
  </div>;
}

export function ExerciseHelp({ exercise, desktop, preview, onPreview, onApply }: { exercise: Exercise; desktop: boolean; preview: boolean; onPreview: () => void; onApply: () => void }) {
  const referenceId = useId();
  const quality = exercise.modelQuality ?? (exercise.simulation ? {
    criteria: ['事实与计算是否准确，是否和输入数据一致？', '结论是否提供可核对的数据依据？', '是否完成用户问题，并明确说明不确定性或工具错误？'],
    examples: [{ answer: exercise.sampleOutput, assessment: '这是课程参考样例。对真实输出逐项判断，不因模拟规则通过而直接给模型质量打分。' }],
  } : undefined);
  return <section className="exercise-help">
    <h2><CheckCircle2 size={18} />本节完成条件</h2>
    <ul>{exercise.checks.map(rule => <li key={rule.id}>{rule.label}</li>)}</ul>
    <p className="feedback-note">规则验收与手动完成标记分别记录。</p>
    <details><summary>查看提示</summary>{exercise.hints.map((hint, index) => <details key={hint}><summary>提示 {index + 1}</summary><p>{hint}</p></details>)}</details>
    <Button variant="outline" onClick={onPreview} aria-expanded={preview} aria-controls={referenceId}>{preview ? '收起参考实现' : '查看参考实现'}</Button>
    {preview && <div className="reference-preview" id={referenceId}><p>参考实现预览（尚未替换草稿）</p><pre><CodeSnippet code={exercise.reference} /></pre>{desktop ? <Button onClick={onApply}>应用参考实现</Button> : <p>手机提供只读参考，请在电脑上应用并检查。</p>}</div>}
    {quality && <details className="model-quality"><summary>模型质量评分清单与样例</summary><p>模拟规则检查不能证明真实模型质量。真实调用后，请为每项记录「满足／部分满足／未满足」及对应证据。</p><ul>{quality.criteria.map(criterion => <li key={criterion}>{criterion}</li>)}</ul>{quality.examples.map(example => <div key={example.answer}><pre>{example.answer}</pre><p>{example.assessment}</p></div>)}</details>}
  </section>;
}
