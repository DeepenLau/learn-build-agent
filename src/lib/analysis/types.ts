import type { ExecutionStatus, SourceLocation } from '../execution/types';
export interface AnalysisData {
  dataset: string;
  filters: { month: string; region?: string; channel?: 'online' | 'offline' };
  rows: { id: string; month: string; region: string; channel: 'online' | 'offline'; product: string; amountCents: number; quantity: number }[];
}
export interface AnalysisRepairBase { id: string; baseDigest: string }
export interface AnalysisRequest { code: string; data: AnalysisData; name: string; regressions?: AnalysisData[]; repairOf?: AnalysisRepairBase }
export interface AnalysisSnapshot { id: string; file: 'analysis.ts'; code: string; sourceDigest: string; dataDigest: string; dataset: string; filters: AnalysisData['filters']; rowCount: number; regressions?: { dataset: string; filters: AnalysisData['filters']; rowCount: number }[]; repairOf?: AnalysisRepairBase }
export interface AnalysisFailure { kind: 'compile' | 'runtime' | 'resource' | 'cancel'; code: string; message: string; source?: SourceLocation }
export interface AnalysisArtifact { id: string; name: string; mediaType: 'application/json'; content: string; sha256: string }
export interface AnalysisResult { snapshot: AnalysisSnapshot; status: ExecutionStatus; artifact?: AnalysisArtifact; failure?: AnalysisFailure }
