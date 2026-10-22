import type { ExecutionStatus, SourceLocation } from '../execution/types';
export interface AnalysisData {
  dataset: string;
  filters: { month: string; region?: string; channel?: 'online' | 'offline' };
  rows: { id: string; month: string; region: string; channel: 'online' | 'offline'; product: string; amountCents: number; quantity: number }[];
}
export interface AnalysisRequest { code: string; data: AnalysisData; name: string }
export interface AnalysisSnapshot { id: string; file: 'analysis.ts'; code: string; sourceDigest: string; dataDigest: string; dataset: string; filters: AnalysisData['filters']; rowCount: number }
export interface AnalysisFailure { kind: 'compile' | 'runtime' | 'resource' | 'cancel'; code: string; message: string; source?: SourceLocation }
export interface AnalysisArtifact { id: string; name: string; mediaType: 'application/json'; content: string; sha256: string }
export interface AnalysisResult { snapshot: AnalysisSnapshot; status: ExecutionStatus; artifact?: AnalysisArtifact; failure?: AnalysisFailure }
