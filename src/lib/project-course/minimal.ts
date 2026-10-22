import type { ProjectSource } from '../execution/types';

export const minimalProject: ProjectSource = {
  id: 'business-assistant',
  version: 'minimal-v1',
  entry: 'src/main.ts',
  files: {
    'src/main.ts': `import { greet } from './greeting';

export function run(name: string) {
  const message = greet(name);
  console.log(message);
  return { message };
}
`,
    'src/greeting.ts': `export function greet(name: string) {
  return '你好，' + name + '。';
}
`,
  },
};
