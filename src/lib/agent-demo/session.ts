import type { salesData } from '../course/sales-data';
import type { ExecutionOptions, ModelHandler, SandboxRequest, SandboxResult, TraceEvent } from '../execution/types';
import { demoRequest } from './program';
import { resolveDemoQuestion } from './question';

export type Sale = (typeof salesData)[number];
export interface DemoPlan { region: string; months: string[] }
export interface SalesFact { month: string; region: string; amountCents: number; sourceIds: string[]; rows: Sale[]; unit: '分' }
export interface DemoRunOptions { mode?: 'simulated' | 'real'; model?: ModelHandler; identity?: { provider: string; model: string }; failureDemo?: boolean }
export interface DemoTurn {
  id: string; question: string; plan: DemoPlan; status: 'running' | 'completed' | 'failed' | 'stopped' | 'limited'; recovered?: boolean;
  mode: 'simulated' | 'real'; identity?: { provider: string; model: string }; failureDemo?: boolean;
  facts: SalesFact[]; answer: string; events: TraceEvent[]; modelAnswer?: string; error?: string;
}
export interface ReportFile { fileName: string; content: string }
export interface DemoReport extends ReportFile { id: string; turnId: string; title: string; status: 'pending' | 'approved' | 'declined' }
export interface DemoSnapshot { turns: DemoTurn[]; notice: string; report?: DemoReport }
export type DemoExecutor = (request: SandboxRequest, options?: ExecutionOptions) => Promise<SandboxResult>;
export const money = (cents: number) => (cents / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 });

function answerFor(plan: DemoPlan, facts: SalesFact[]) {
  if (facts.some(fact => fact.sourceIds.length === 0)) return '课程记录中有月份没有匹配数据，无法据此判断现实销售额或计算增幅。';
  const [before, after] = facts;
  if (!after) return `${plan.region} ${before.month} 销售额为 ${money(before.amountCents)} 元。`;
  const change = after.amountCents - before.amountCents;
  return `${plan.region} ${after.month} 销售额为 ${money(after.amountCents)} 元，比 ${before.month} ${change >= 0 ? '增加' : '减少'} ${money(Math.abs(change))} 元，${before.amountCents === 0 ? '基期为 0，无法计算增幅' : `增幅为 ${Number((change / before.amountCents * 100).toFixed(2))}%`}。`;
}

export class DemoSession {
  private state: DemoSnapshot = { turns: [], notice: '' };
  private active?: { turnId: string; controller: AbortController };
  private listeners = new Set<() => void>();
  constructor(private rows: Sale[], private execute: DemoExecutor) { this.rows = structuredClone(rows); }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish() { for (const listener of this.listeners) listener(); }
  private update(turn: DemoTurn) {
    this.state = { ...this.state, turns: this.state.turns.map(previous => previous.id === turn.id ? turn : previous) };
    this.publish();
  }
  requestReport(): DemoReport | null {
    const turn = this.state.turns.at(-1);
    if (!turn || turn.status !== 'completed' || !turn.facts.length || turn.facts.some(fact => !fact.sourceIds.length)) return null;
    const title = `${turn.plan.region}销售${turn.facts.length > 1 ? '对比' : '查询'}报告`;
    const content = `# ${title}\n\n数据：课程模拟销售记录 · 全部渠道\n\n| 月份 | 销售额（元） | 来源 |\n| --- | ---: | --- |\n${turn.facts.map(fact => `| ${fact.month} | ${money(fact.amountCents)} | ${fact.sourceIds.join('、')} |`).join('\n')}\n\n${turn.answer}\n\n数据来源：${turn.facts.flatMap(fact => fact.sourceIds).join('、')}\n\n结果仅说明课程样例，不推断未来增长。\n`;
    const report: DemoReport = { id: crypto.randomUUID(), turnId: turn.id, title, fileName: `${title}.md`, content, status: 'pending' };
    this.state = { ...this.state, notice: '', report }; this.publish();
    return { ...report };
  }
  rejectReport(id: string) {
    if (this.state.report?.id !== id || this.state.report.status !== 'pending') return;
    this.state = { ...this.state, report: { ...this.state.report, status: 'declined' } }; this.publish();
  }
  approveReport(id: string): ReportFile | null {
    const report = this.state.report;
    if (!report || report.id !== id || report.status !== 'pending' || this.state.turns.at(-1)?.id !== report.turnId) return null;
    this.state = { ...this.state, report: { ...report, status: 'approved' } }; this.publish();
    return { fileName: report.fileName, content: report.content };
  }
  reportFile(id: string): ReportFile | null {
    const report = this.state.report;
    return report?.id === id && report.status === 'approved' ? { fileName: report.fileName, content: report.content } : null;
  }
  stop() {
    const active = this.active;
    if (!active) return;
    this.active = undefined;
    active.controller.abort();
    const turn = this.state.turns.find(item => item.id === active.turnId)!;
    this.update({ ...turn, status: 'stopped', error: '已停止，已完成的查询结果仍保留。' });
  }
  reset() { this.stop(); this.state = { turns: [], notice: '' }; this.publish(); }
  async send(question: string, options: DemoRunOptions = {}) {
    if (this.active) return false;
    if ((options.mode === 'real' && !options.model) || (options.mode === 'real' && options.failureDemo)) {
      this.state = { ...this.state, notice: '真实调用需要有效模型配置；故障体验仅在模拟模式提供。' }; this.publish(); return false;
    }
    if (/^(?:请)?(?:整理成报告|生成报告|生成一份报告|导出报告|把结果整理成报告)[。？?]?$/.test(question.trim())) {
      if (this.requestReport()) return true;
      this.state = { ...this.state, notice: '请先完成一次有数据依据的查询，再整理报告。' }; this.publish(); return false;
    }
    const plan = resolveDemoQuestion(question, this.state.turns.at(-1)?.plan);
    if (!plan) {
      this.state = { ...this.state, notice: '请按引导提问，例如「比较华东 9 月与 10 月的销售额」或「那华南呢」。支持华东、华南、华北，每次最多比较两个月。' };
      this.publish();
      return false;
    }
    const turn: DemoTurn = { id: crypto.randomUUID(), question, plan, status: 'running', mode: options.mode ?? 'simulated', identity: options.identity, failureDemo: options.failureDemo, facts: [], answer: '', events: [] };
    this.state = { ...this.state, notice: '', report: undefined, turns: [...this.state.turns, turn] };
    this.update(turn);
    await this.run(turn, options, options.failureDemo ? plan.months[0] : undefined);
    return true;
  }
  async resume(options: DemoRunOptions = {}) {
    const turn = this.state.turns.at(-1);
    if (this.active || !turn || !['failed', 'stopped', 'limited'].includes(turn.status)) return false;
    if ((options.mode ?? 'simulated') !== turn.mode || JSON.stringify(options.identity) !== JSON.stringify(turn.identity) || (turn.mode === 'real' && !options.model)) {
      this.state = { ...this.state, notice: '请保持原任务的运行模式和模型后再继续，或开始新对话。' }; this.publish(); return false;
    }
    await this.run({ ...turn, status: 'running', error: undefined, recovered: true }, options);
    return true;
  }
  private async run(turn: DemoTurn, options: DemoRunOptions, failMonth?: string) {
    const active = { turnId: turn.id, controller: new AbortController() };
    this.active = active;
    this.update(turn);
    let result: SandboxResult;
    try { result = await this.execute({ ...demoRequest(turn.question, turn.plan, this.rows, turn.facts, failMonth), mode: turn.mode }, {
      model: options.model,
      signal: active.controller.signal,
      onEvent: event => {
        if (this.active !== active) return;
        const current = this.state.turns.find(item => item.id === turn.id)!;
        let facts = current.facts;
        if (event.kind === 'tool-result' && event.label === 'query_sales 返回') {
          const fact = event.output as SalesFact;
          facts = [...facts.filter(item => item.month !== fact.month), fact].sort((a, b) => a.month.localeCompare(b.month));
        }
        this.update({ ...current, facts, events: [...current.events, event] });
      },
    }); } catch { result = { status: 'failed', error: '执行器未能完成请求，请重新尝试。', logs: [], elapsedMs: 0 }; }
    if (this.active !== active) return;
    this.active = undefined;
    const current = this.state.turns.find(item => item.id === turn.id)!;
    if (result.status !== 'completed') { this.update({ ...current, status: result.status, error: result.error }); return; }
    const value = result.value as { facts: SalesFact[]; modelAnswer: string };
    const facts = value.facts.sort((a, b) => a.month.localeCompare(b.month));
    this.update({ ...current, status: 'completed', facts, answer: answerFor(turn.plan, facts), modelAnswer: value.modelAnswer });
  }
}
