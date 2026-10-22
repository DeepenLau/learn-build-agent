import type { ModelConfig } from '../../models/config';
import { configValid, ModelError, modelErrorCode, modelErrorTiming, providers } from '../../models/config';
import { createModelHandler } from '../../models/client';
import { handleProviderRequest } from '../../models/gateway';
import { projectModelBudget, projectModelTarget } from '../../models/project';

export { ModelError, modelErrorCode, modelErrorTiming, projectModelBudget };
export function readModelConfig(environment: Record<string, string | undefined>): ModelConfig | null {
  const provider = environment.MODEL_PROVIDER;
  if (provider !== 'openai' && provider !== 'deepseek') return null;
  const config: ModelConfig = { provider, model: environment.MODEL_NAME || providers[provider].defaultModel, apiKey: environment[provider === 'openai' ? 'OPENAI_API_KEY' : 'DEEPSEEK_API_KEY'] || '' };
  return configValid(config) ? config : null;
}
export function createStandaloneModel(config: ModelConfig, transport: typeof fetch = fetch) {
  return createModelHandler(config, projectModelTarget, projectModelBudget, (_url, init) => {
    const envelope = JSON.parse(String(init?.body));
    return handleProviderRequest(envelope.request, config, projectModelBudget, init?.signal ?? new AbortController().signal, transport);
  });
}
