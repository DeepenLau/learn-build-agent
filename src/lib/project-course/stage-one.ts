import type { ProjectSource } from '../execution/types';
import { minimalProject } from './minimal';

const contracts = `export interface ModelRequest {
  input: string;
  instructions?: string;
  max_output_tokens: number;
}
export interface ModelResponse { output_text: string }
export interface Adapters {
  model(request: ModelRequest): Promise<ModelResponse>;
}
`;

export const firstModelStarter: ProjectSource = {
  ...minimalProject, version: 'request-start-v1',
  files: { ...minimalProject.files, 'src/contracts.ts': contracts },
};

export const firstModelProject: ProjectSource = {
  ...firstModelStarter, version: 'request-v1',
  files: { ...firstModelStarter.files, 'src/main.ts': `import type { Adapters } from './contracts';

export async function run(input: string, adapters: Adapters) {
  if (!input.trim()) throw new Error('请输入问题');
  const response = await adapters.model({ input, max_output_tokens: 512 });
  return { answer: response.output_text };
}
` },
};

export const instructionStarter: ProjectSource = {
  ...firstModelProject, version: 'instructions-start-v1',
  files: { ...firstModelProject.files, 'src/prompt.ts': `export const instructions = '你是业务助理，用一句话回答。';\n` },
};

export const instructionProject: ProjectSource = {
  ...instructionStarter, version: 'instructions-v1',
  files: { ...instructionStarter.files, 'src/prompt.ts': `export const instructions = '你是业务助理，只根据给定记录，用列表回答。';\n`, 'src/main.ts': `import type { Adapters } from './contracts';
import { instructions } from './prompt';

export async function run(input: string, adapters: Adapters) {
  if (!input.trim()) throw new Error('请输入问题');
  const response = await adapters.model({ input, instructions, max_output_tokens: 512 });
  return { answer: response.output_text };
}
` },
};
