import type { ProjectSource } from '../execution/types';
import { instructionProject } from './stage-one';

const contracts = `export interface ModelRequest {
  input: string;
  instructions?: string;
  max_output_tokens: number;
  stream?: boolean;
}
export interface ModelResponse {
  output_text: string;
  output: unknown[];
  usage?: { output_tokens: number };
}
export interface Adapters {
  model(request: ModelRequest): Promise<ModelResponse>;
  stream(request: ModelRequest): AsyncIterator<string, ModelResponse>;
}
`;

export const streamingStarter: ProjectSource = {
  ...instructionProject, version: 'stream-start-v1',
  files: { ...instructionProject.files, 'src/contracts.ts': contracts,
    'src/model.ts': `import type { Adapters, ModelRequest } from './contracts';

export async function streamAnswer(request: ModelRequest, adapters: Adapters) {
  return adapters.model(request);
}
`,
    'src/main.ts': `import type { Adapters } from './contracts';
import { instructions } from './prompt';
import { streamAnswer } from './model';

export async function run(input: string, adapters: Adapters) {
  if (!input.trim()) throw new Error('请输入问题');
  const response = await streamAnswer({ input, instructions, max_output_tokens: 512 }, adapters);
  return { answer: response.output_text };
}
`,
  },
};

export const streamingProject: ProjectSource = {
  ...streamingStarter, version: 'stream-v1',
  files: { ...streamingStarter.files, 'src/model.ts': `import type { Adapters, ModelRequest, ModelResponse } from './contracts';

export async function streamAnswer(request: ModelRequest, adapters: Adapters): Promise<ModelResponse> {
  const stream = adapters.stream({ ...request, stream: true });
  let text = '';
  try {
    for (;;) {
      const chunk = await stream.next();
      if (chunk.done) {
        if (chunk.value.output_text !== text) throw new Error('流式正文与最终响应不一致');
        return chunk.value;
      }
      text += chunk.value;
    }
  } finally {
    await stream.return?.();
  }
}
` },
};

export const streamingRecoveryInitialProject: ProjectSource = {
  ...streamingProject, version: 'stream-errors-v1-initial',
  files: { ...streamingProject.files, 'src/model.ts': streamingProject.files['src/model.ts'].replace('  } finally {', `  } catch (error) {
    throw new Error('stream_interrupted：' + (error instanceof Error ? error.message : String(error)));
  } finally {`) },
};

export const streamingRecoveryProject: ProjectSource = {
  ...streamingProject, version: 'stream-errors-v1',
  files: { ...streamingProject.files, 'src/model.ts': streamingProject.files['src/model.ts'].replace('  } finally {', `  } catch (error) {
    const stage = text ? 'stream_interrupted' : 'stream_start_failed';
    throw new Error(stage + '：' + (error instanceof Error ? error.message : String(error)));
  } finally {`) },
};
