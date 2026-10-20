export type ExecutionStatus = 'completed' | 'failed' | 'limited' | 'stopped';
export interface ExecutionBudget { timeMs: number; outputChars: number; memoryBytes: number }
export interface SandboxRequest { code: string; data?: unknown; budget?: Partial<ExecutionBudget> }
export interface SandboxResult { status: ExecutionStatus; logs: string[]; value?: unknown; error?: string; elapsedMs: number }
export interface ExecutionSnapshot { id: string; lessonId: string; lessonVersion: string; code: string; purpose: 'run' | 'check'; mode: 'simulated' }
export interface ExecutionResult extends SandboxResult { snapshot: ExecutionSnapshot }
export interface CheckResult { id: string; label: string; passed: boolean; actual?: unknown; expected?: unknown; error?: string }
