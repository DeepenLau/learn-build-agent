import { projectSourceLimits } from '../src/lib/project-course/source';
import type { ProjectSource, ExecutionStatus } from '../src/lib/execution/types';

export const boundaryEntry = 'src/main.ts';
export const boundarySource = 'export function run() { return "ok"; }';
const project = (code = boundarySource): ProjectSource => ({ id: 'business-assistant', version: 'v1', entry: boundaryEntry, files: { [boundaryEntry]: code } });
function padded(bytes: number, multibyte: boolean) {
  const space = bytes - Buffer.byteLength(boundarySource) - 4;
  return '/*' + (multibyte ? '中'.repeat(Math.floor(space / 3)) + ' '.repeat(space % 3) : ' '.repeat(space)) + '*/' + boundarySource;
}
const atPath = (path: string): ProjectSource => ({ ...project(), entry: path, files: { [path]: boundarySource } });
export const sourceBoundaryCases: { name: string; project: ProjectSource; status: ExecutionStatus }[] = [
  { name: 'UTF-8 over limit', project: project('/*' + '中'.repeat(Math.ceil(projectSourceLimits.codeBytes/3)) + '*/\n' + boundarySource), status: 'limited' },
  { name: 'combined UTF-8 over limit', project: { ...project(), files: { [boundaryEntry]: boundarySource, 'src/extra.ts': padded(projectSourceLimits.codeBytes+1 - Buffer.byteLength(boundarySource), true) } }, status: 'limited' },
  { name: 'ASCII over limit', project: project(padded(projectSourceLimits.codeBytes+1, false)), status: 'limited' },
  { name: 'invalid identity', project: { ...project(), id: 'bad space' }, status: 'failed' },
  { name: 'empty identity', project: { ...project(), id: '' }, status: 'failed' },
  { name: 'long identity', project: { ...project(), id: 'a'.repeat(81) }, status: 'failed' },
  { name: 'invalid version', project: { ...project(), version: '../v1' }, status: 'failed' },
  { name: 'long version', project: { ...project(), version: 'a'.repeat(81) }, status: 'failed' },
  { name: 'missing entry', project: { ...project(), entry: 'src/absent.ts' }, status: 'failed' },
  { name: 'empty files', project: { ...project(), files: {} }, status: 'failed' },
  { name: 'file count over limit', project: { ...project(), files: { [boundaryEntry]: boundarySource, ...Object.fromEntries(Array.from({ length: projectSourceLimits.files }, (_, i) => [`src/file${i}.ts`, 'export {};'])) } }, status: 'failed' },
  ...['../outside.ts', '/outside.ts', 'https://example.com/main.ts', 'src/types.d.ts', 'src/' + 'x'.repeat(234) + '.ts', 'x'.repeat(98) + '.ts'].map(path => ({ name: `invalid path ${path}`, project: atPath(path), status: 'failed' as const })),
  ...[
    ['file case collision', 'src/I.ts', 'src/i.ts'],
    ['directory case collision', 'src/Parts/value.ts', 'src/parts/value.ts'],
    ['directory alias with distinct files', 'src/Parts/upper.ts', 'src/parts/lower.ts'],
    ['entry directory case collision', 'src/other.ts', 'SRC/other.ts'],
  ].map(([name, upper, lower]) => ({ name, project: { ...project(), files: { [boundaryEntry]: boundarySource, [upper]: 'export const value = "upper";', [lower]: 'export const value = "lower";' } }, status: 'failed' as const })),
  { name: 'case-fold unique filenames', project: { ...project(), files: { [boundaryEntry]: boundarySource, 'src/I-upper.ts': 'export const value = "upper";', 'src/i-lower.ts': 'export const value = "lower";', 'src/Parts/value.ts': 'export const value = "part";', 'src/Parts/Other.ts': 'export const value = "other";' } }, status: 'completed' },
  { name: 'UTF-8 exact limit', project: project(padded(projectSourceLimits.codeBytes, true)), status: 'completed' },
  { name: 'ASCII exact limit', project: project(padded(projectSourceLimits.codeBytes, false)), status: 'completed' },
  { name: 'identity and version exact limit', project: { ...project(), id: 'a'.repeat(80), version: 'v'.repeat(80) }, status: 'completed' },
  { name: 'file count exact limit', project: { ...project(), files: { [boundaryEntry]: boundarySource, ...Object.fromEntries(Array.from({ length: projectSourceLimits.files-1 }, (_, i) => [`src/file${i}.ts`, 'export {};'])) } }, status: 'completed' },
  { name: '240 character archive path', project: atPath('a'.repeat(70) + '/' + 'b'.repeat(70) + '/' + 'c'.repeat(95) + '.ts'), status: 'completed' },
];
