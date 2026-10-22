'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowRight, ArrowUp, Check, CheckCircle2, ChevronRight, CircleAlert, Code2, Database, Download, FileText, GitBranch, LoaderCircle, MessageSquare, Plus, RotateCcw, ShieldCheck, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CourseLink } from './course-link';
import { useModelSettings } from './model-settings';
import { DemoSession, money, type DemoTurn, type ReportFile, type SalesFact } from '@/lib/agent-demo/session';
import { startExecution } from '@/lib/execution/client';
import { salesData } from '@/lib/course/sales-data';
import type { Lesson } from '@/lib/course/types';

const firstQuestion = '比较华东 9 月与 10 月的销售额';
function FactsTable({ facts }: { facts: SalesFact[] }) {
  return <table className="demo-table"><thead><tr><th>月份</th><th>销售额</th><th>来源记录</th></tr></thead><tbody>{facts.map(fact => <tr key={fact.month}><td>{fact.month}</td><td>{fact.sourceIds.length ? `${money(fact.amountCents)} 元` : '无匹配记录'}</td><td>{fact.sourceIds.join(' / ') || '—'}</td></tr>)}</tbody></table>;
}
function recoveryHint(turn: DemoTurn) {
  const months = turn.plan.months.filter(month => !turn.facts.some(fact => fact.month === month));
  return months.length ? `待补查：${months.join('、')} · ${turn.plan.region}。恢复时保留已有结果。` : '所需查询均已完成。继续后重新获取模型答复。';
}
function Evidence({ turn }: { turn: DemoTurn }) {
  const rows = turn.facts.flatMap(fact => fact.rows);
  return <>
    {rows.length > 0 && <details className="demo-sources"><summary><ChevronRight size={14} />核对 {rows.length} 条来源记录</summary><ul>{rows.map(row => <li key={row.id}><span>{row.id} · {row.month} · {row.region}</span><span>{money(row.amountCents)} 元</span></li>)}</ul></details>}
    <details className="demo-trace"><summary><ChevronRight size={14} /><span>查看执行过程</span><small>{turn.events.filter(event => event.kind === 'tool-result').length} 次查询已返回</small></summary>
      <div className="demo-trace-list">{turn.events.map(event => <details key={event.id}><summary>{event.kind === 'error' ? <CircleAlert size={14} /> : <Check size={14} />}<span>{event.label}</span><small>{event.elapsedMs} ms</small></summary><pre>{JSON.stringify({ ...(event.input === undefined ? {} : { input: event.input }), ...(event.output === undefined ? {} : { output: event.output }), ...(event.error ? { error: event.error } : {}), ...(event.callId ? { callId: event.callId } : {}) }, null, 2)}</pre></details>)}</div>
      <p className="demo-course-links"><CourseLink href="/lessons/1.7">第 1 章 · 循环</CourseLink><CourseLink href="/lessons/2.11">第 2 章 · 数据依据</CourseLink></p>
    </details>
  </>;
}
function downloadFile(file: ReportFile) {
  const url = URL.createObjectURL(new Blob([file.content], { type: 'text/markdown;charset=utf-8' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.fileName;
  try { document.body.append(anchor); anchor.click(); } finally { anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

export function AgentDemo({ lesson, onViewCode }: { lesson: Lesson; onViewCode: () => void }) {
  const [session] = useState(() => new DemoSession(salesData, (request, options) => startExecution(request, options).result));
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const models = useModelSettings();
  const [input, setInput] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [downloaded, setDownloaded] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const latest = snapshot.turns.at(-1);
  const busy = latest?.status === 'running';
  const report = snapshot.report?.status !== 'declined' ? snapshot.report : undefined;
  const reportTurn = snapshot.turns.find(turn => turn.id === report?.turnId);
  const pendingApproval = report?.status === 'pending';

  useEffect(() => {
    const stop = () => session.stop();
    window.addEventListener('course-before-navigation', stop);
    window.addEventListener('pagehide', stop);
    return () => { window.removeEventListener('course-before-navigation', stop); window.removeEventListener('pagehide', stop); session.stop(); };
  }, [session]);
  useEffect(() => {
    const element = scroll.current;
    if (!element) return;
    if (!latest?.id) { element.scrollTop = 0; return; }
    const preview = report?.id ? element.querySelector('.demo-report') : null;
    if (preview) element.scrollTop += preview.getBoundingClientRect().top - element.getBoundingClientRect().top - 12;
    else element.scrollTop = element.scrollHeight;
  }, [latest?.id, latest?.status, report?.id]);

  async function send(question = input, failureDemo = false) {
    const before = session.getSnapshot();
    const pending = session.send(question, { ...models.capture(lesson), failureDemo });
    // Accepted input is visible in the new turn immediately; unsupported input stays editable.
    const after = session.getSnapshot();
    if (after.turns.length > before.turns.length || after.report?.id !== before.report?.id) setInput('');
    setDownloadError('');
    await pending;
  }
  function exportReport(retry = false) {
    if (!report) return;
    const file = retry ? session.reportFile(report.id) : session.approveReport(report.id);
    if (!file) return;
    try { downloadFile(file); setDownloaded(report.id); setDownloadError(''); }
    catch { setDownloadError('下载未能开始，报告仍保留。请重试下载。'); }
  }
  function reset() { session.reset(); setInput(''); setDownloadError(''); setDownloaded(''); }

  return <section className="agent-demo" aria-label="业务助理成品体验">
    <div className="demo-top"><strong><MessageSquare size={17} />业务助理</strong><div className="demo-session-controls"><label className="demo-mode"><span className="sr-only">成品体验运行模式</span><select aria-label="成品体验运行模式" value={models.mode} disabled={busy} onChange={event => models.setMode(event.target.value as 'simulated' | 'real')}><option value="simulated">模拟模式</option><option value="real" disabled={!models.config}>真实模式{!models.config ? '（先配置模型）' : ''}</option></select></label><Button variant="ghost" size="icon-sm" aria-label="开始新对话" title="开始新对话" onClick={reset}><Plus size={17} /></Button></div></div>
    <div className="demo-messages" ref={scroll}>
      {!latest && <div className="demo-welcome"><div className="demo-welcome-icon"><GitBranch size={24} /></div><h2>从一个问题，<br />走到一份有依据的报告。</h2><p>先用一次业务助理：查询销售数据，接着追问，再批准报告导出。</p><div className="demo-tasks"><button className="demo-task start-query" onClick={() => void send(firstQuestion)}><span><strong>比较华东 9 月与 10 月的销售额</strong><small>查询数据，核对增幅，再整理成报告</small></span><ArrowRight size={17} /></button>{models.mode === 'simulated' && <button className="demo-task start-failure" onClick={() => void send(firstQuestion, true)}><span><strong>看看查询中断后会怎样</strong><small>保留已完成的结果，从失败处继续</small></span><ArrowRight size={17} /></button>}</div><p className="demo-welcome-note"><Database size={15} />课程已准备好销售数据{models.mode === 'simulated' ? '，无需 API Key' : '；模型调用使用你的配置'}</p></div>}
      {snapshot.turns.map((turn, index) => <div className="demo-turn" key={turn.id} data-demo-turn={turn.id} data-status={turn.status}>
        <div className="demo-user"><p>{turn.question}</p></div><div className="demo-response-heading"><GitBranch size={17} /><strong>业务助理</strong><small>{turn.mode === 'real' ? `真实调用 · ${turn.identity?.model ?? '已配置模型'}` : '模拟响应'}</small></div>
        {turn.status === 'running' && <p className="demo-running" role="status"><LoaderCircle className="demo-spinner" size={17} />正在{turn.recovered ? '补查缺失记录' : '查询销售记录'}…</p>}
        {turn.recovered && turn.status === 'completed' && <p className="demo-recovered"><CheckCircle2 size={15} />已从中断处继续，已有查询结果保持不变。</p>}
        {turn.status === 'completed' && <p className="demo-answer">{turn.answer}</p>}
        {turn.facts.length > 0 && <FactsTable facts={turn.facts} />}
        {turn.status !== 'running' && turn.status !== 'completed' && <div className="demo-error"><h3><CircleAlert size={17} />{turn.status === 'stopped' ? '本次任务已停止' : turn.status === 'limited' ? '已达到本次运行上限' : '查询尚未完成'}</h3><p>{turn.failureDemo && !turn.recovered ? '这是课程注入的查询中断。已完成的结果保留在上方，继续后只补查缺失月份。' : '已取得的数据和查询条件仍保留。可以继续本次任务，或开始新对话。'}</p><p className="demo-recovery-position">{recoveryHint(turn)}</p><details><summary>查看错误信息</summary><pre>{turn.error}</pre></details></div>}
        {turn.status === 'completed' && <p className="demo-boundary">查询限定 {turn.plan.region}、全部渠道；结果来自课程样例，不推断未来增长。</p>}
        {turn.mode === 'real' && turn.modelAnswer && <details className="demo-model-answer"><summary>查看模型答复（请与查询结果核对）</summary><p>{turn.modelAnswer}</p></details>}
        <Evidence turn={turn} />
        {index === snapshot.turns.length - 1 && !busy && !pendingApproval && <div className="demo-next-actions">
          {turn.status === 'completed' ? <><Button className="demo-primary make-report" disabled={turn.facts.some(fact => !fact.sourceIds.length)} onClick={() => { session.requestReport(); setDownloadError(''); }}><FileText size={15} />整理成报告</Button><Button className="ask-follow" variant="outline" onClick={() => void send(`那${turn.plan.region === '华东' ? '华南' : '华东'}呢？`)}>那{turn.plan.region === '华东' ? '华南' : '华东'}呢？</Button><CourseLink href="/lessons/3.5">第 3 章 · 连续追问</CourseLink></> : <><Button className="demo-primary resume-query" onClick={() => void session.resume(models.capture(lesson))}><RotateCcw size={15} />从中断处继续</Button><Button variant="ghost" onClick={reset}>开始新对话</Button><CourseLink href="/lessons/5.6">第 5 章 · 任务恢复</CourseLink></>}
        </div>}
      </div>)}
      {report && reportTurn && <div className="demo-report" data-report-status={report.status}><div className="demo-report-heading"><FileText size={19} /><div><h3>{report.title}</h3><p>{reportTurn.plan.months.join(' 与 ')} · 全部渠道</p></div></div><div className="demo-report-body"><FactsTable facts={reportTurn.facts} /><p>{reportTurn.answer}</p><p className="demo-boundary">数据来源：{reportTurn.facts.flatMap(fact => fact.sourceIds).join('、')}。结果仅说明课程样例，不推断未来增长。</p></div><div className="demo-report-approval"><strong><ShieldCheck size={17} />{pendingApproval ? '等待你的批准' : '已批准当前报告'}</strong>{!pendingApproval && <p>报告仅下载到你的设备，不发送给其他人。</p>}<CourseLink href="/lessons/11.8">第 11 章 · 人工审批</CourseLink>{report.status === 'approved' && <div className="demo-next-actions"><Button variant="outline" onClick={() => exportReport(true)}><Download size={15} />{downloadError ? '重试下载' : '再次下载'}</Button><Button className="demo-primary inspect-code" onClick={onViewCode}><Code2 size={15} />看看它怎么实现</Button></div>}{downloaded === report.id && <p className="demo-download-state" role="status"><CheckCircle2 size={15} />已生成下载文件，请查看浏览器下载记录。</p>}</div></div>}
    </div>
    {(snapshot.notice || downloadError) && <p className="demo-notice" role="alert">{downloadError || snapshot.notice}</p>}
    {pendingApproval ? <div className="demo-decision-bar"><div><strong>导出当前报告</strong><small>Markdown · 仅下载到你的设备，不发送给其他人。</small></div><div><Button variant="ghost" className="decline-export" onClick={() => session.rejectReport(report.id)}>暂不导出</Button><Button className="demo-primary approve-export" onClick={() => exportReport()}><Download size={15} />批准并导出</Button></div></div> : <div className="demo-composer-wrap"><form className="demo-composer" onSubmit={event => { event.preventDefault(); void send(); }}><textarea aria-label="向业务助理提问" maxLength={300} rows={2} placeholder="例如「2026-10 华东销售额是多少？」" value={input} disabled={busy} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} /><div><span><Database size={14} />课程销售记录 · 2026 年</span>{busy ? <Button type="button" className="demo-primary" size="icon" aria-label="停止成品体验运行" onClick={() => session.stop()}><Square size={15} /></Button> : <Button type="submit" className="demo-primary" size="icon" aria-label="发送问题" disabled={!input.trim()}><ArrowUp size={17} /></Button>}</div></form><div className="demo-composer-foot"><span>对话保留在当前页面，刷新清空。</span><button onClick={onViewCode}>查看成品代码</button></div></div>}
  </section>;
}
