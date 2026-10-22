import type { ExecutionBudget } from '../execution/types';
import type { ModelTarget } from './config';

export const projectModelTarget: ModelTarget = { projectId: 'business-assistant' };
export const projectModelBudget: ExecutionBudget = { timeMs: 5000, outputChars: 16000, memoryBytes: 16777216, maxSteps: 24, maxRequests: 8, maxOutputTokens: 4000 };
