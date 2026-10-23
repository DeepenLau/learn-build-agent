import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectProjectLessons, inspectProjectTypes } from '../scripts/check-project-types';
import type { ProjectSource } from '../src/lib/execution/types';

function project(files: Record<string, string>): ProjectSource {
  return { id: 'type-controls', version: '1', entry: 'src/main.ts', files };
}

test('the project type audit checks real Zod v3, cross-file types and missing imports without host globals', () => {
  const valid = project({
    'src/main.ts': "import { z } from 'zod'; import { value } from './value.js'; import { count } from '../count'; import { extra } from './extra.ts'; export const result: number = z.number().nonnegative().parse(value + count + extra); console.log(result);",
    'src/value.ts': 'export const value = 1;', 'count/index.ts': 'export const count = 2;', 'src/extra.ts': 'export const extra = 3;',
  });
  assert.deepEqual(inspectProjectTypes(valid), []);
  assert.ok(inspectProjectTypes(project({ 'src/main.ts': "import { z } from 'zod'; export const schema = z.iso.datetime();" })).some(error => error.code === 2339));
  const mismatch = inspectProjectTypes(project({ 'src/main.ts': "import { value } from './value';\nexport const result: number = value;", 'src/value.ts': "export const value = 'wrong';" }));
  assert.ok(mismatch.some(error => error.code === 2322 && error.file === 'src/main.ts' && error.line === 2));
  assert.ok(inspectProjectTypes(project({ 'src/main.ts': "import { value } from './missing'; export { value };" })).length > 0);
  for (const source of ['export const value = document.title;', 'export const value = process.pid;', 'export const value = fetch("https://example.com");']) {
    assert.ok(inspectProjectTypes(project({ 'src/main.ts': source })).length > 0, source);
  }
  assert.ok(inspectProjectTypes(project({ ...valid.files, 'unused.ts': 'export const invalid: number = "bad";' })).some(error => error.code === 2322 && error.file === 'unused.ts'));
  for (const specifier of ['./x/../value', '././value', './value/', '../../outside', 'node:fs', 'zod/v3']) {
    const errors = inspectProjectTypes(project({ 'src/main.ts': `import { value } from '${specifier}'; export { value };`, 'src/value.ts': 'export const value = 1;' }));
    if (specifier === './x/../value' || specifier === '././value') assert.deepEqual(errors, [], specifier);
    else assert.ok(errors.length > 0, specifier);
  }
});


test('every lesson variant is reported and reusing a version cannot hide changed source diagnostics', () => {
  const valid = project({ 'src/main.ts': "import { value } from './value'; export const result: number = value;", 'src/value.ts': 'export const value = 1;' });
  const reordered = { ...valid, files: Object.fromEntries(Object.entries(valid.files).reverse()) };
  const changed = { ...valid, files: { ...valid.files, 'src/value.ts': "export const value = 'wrong';" } };
  const report = inspectProjectLessons([
    { id: 'first', title: 'First', status: 'published', starter: valid, reference: reordered },
    { id: 'second', title: 'Second', status: 'published', starter: valid, reference: changed },
  ]);
  assert.equal(report.summary.lessons, 2);
  assert.equal(report.summary.variants, 4);
  assert.equal(report.summary.uniqueSources, 2);
  assert.equal(report.results.length, 4);
  assert.equal(report.results[3].lessonId, 'second');
  assert.ok(report.results[3].diagnostics.some(error => error.code === 2322));
  assert.equal(report.conflicts.length, 1);
  assert.equal(report.conflicts[0].variants.length, 4);
  assert.deepEqual(report.results.slice(0, 3).map(row => row.diagnostics), [[], [], []]);
});

test('shared semantic results never skip the identity or version validation of a later variant', () => {
  const valid = project({ 'src/main.ts': 'export const value = 1;' });
  for (const invalid of [{ ...valid, id: 'bad id' }, { ...valid, version: 'bad version' }]) {
    for (const [starter, reference] of [[valid, invalid], [invalid, valid]]) {
      const report = inspectProjectLessons([{ id: 'metadata', title: 'Metadata', status: 'published', starter, reference }]);
      const validIndex = starter === valid ? 0 : 1, invalidIndex = 1 - validIndex;
      assert.deepEqual(report.results[validIndex].diagnostics, []);
      assert.equal(report.summary.errors, 1);
      assert.equal(report.results[invalidIndex].diagnostics[0].code, 'project');
      assert.match(report.results[invalidIndex].diagnostics[0].message, /工程身份/);
      assert.equal(report.summary.uniqueSources, 1);
    }
  }
});
