import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeFileDiff,
  computeProjectDiffSummary,
  detectCodeLanguage,
  getCodeHighlighter,
  tokenizeSourceLines,
} from '../src/lib/code-view';
import type { ProjectSource } from '../src/lib/execution/types';

test('shiki JS engine singleton reuses one instance and preserves multiline comment state across hunks', () => {
  const first = getCodeHighlighter();
  const second = getCodeHighlighter();
  assert.equal(first, second);

  const before = [
    '/*',
    ' * Header comment line 2',
    ' * Header comment line 3',
    ' * Header comment line 4',
    ' * Header comment line 5',
    ' * export const notReallyCode = 1;',
    ' * Header comment line 7',
    ' */',
    'export const active = true;',
  ].join('\n');

  const after = [
    '/*',
    ' * Header comment line 2',
    ' * Header comment line 3',
    ' * Header comment line 4',
    ' * Header comment line 5',
    ' * export const stillInsideComment = 2;',
    ' * Header comment line 7',
    ' */',
    'export const active = true;',
  ].join('\n');

  const fullTokens = tokenizeSourceLines(after, 'typescript');
  const commentLine = fullTokens[5];
  const codeLine = fullTokens[8];
  assert.equal(commentLine.lineNumber, 6);
  const commentColor = commentLine.tokens.find(token => token.text.includes('export'))?.lightColor;
  const keywordColor = codeLine.tokens.find(token => token.text === 'export')?.lightColor;
  assert.ok(commentColor && keywordColor);
  assert.notEqual(commentColor, keywordColor, 'commented export must keep comment syntax color');

  // With context=1, hunk excludes line 1 ("/*"), yet full-file pre-tokenization must keep line 6 as a comment.
  const diff = computeFileDiff(before, after, 'src/example.ts', { context: 1 });
  assert.equal(diff.status, 'modified');
  assert.equal(diff.additions, 1);
  assert.equal(diff.deletions, 1);

  const addedRow = diff.unifiedRows.find(row => row.kind === 'add');
  assert.ok(addedRow && addedRow.kind === 'add');
  assert.equal(addedRow.newLine, 6);
  const hunkExportToken = addedRow.tokens.find(token => token.text.includes('export'));
  assert.equal(hunkExportToken?.lightColor, commentColor);
  assert.notEqual(hunkExportToken?.lightColor, keywordColor);
});

test('computeFileDiff annotates word-level emphasis and aligns split rows accurately', () => {
  const before = 'export const limit = 3;\nexport const mode = "draft";\n';
  const after = 'export const limit = 5;\nexport const mode = "draft";\nexport const strict = true;\n';

  const diff = computeFileDiff(before, after, 'src/config.ts');
  assert.equal(diff.status, 'modified');
  assert.equal(diff.additions, 2);
  assert.equal(diff.deletions, 1);

  const delRow = diff.unifiedRows.find(row => row.kind === 'del');
  const addLimitRow = diff.unifiedRows.find(row => row.kind === 'add' && row.newLine === 1);
  assert.ok(delRow && delRow.kind === 'del');
  assert.ok(addLimitRow && addLimitRow.kind === 'add');

  const delEmphasized = delRow.tokens.filter(t => t.emphasized).map(t => t.text).join('');
  const addEmphasized = addLimitRow.tokens.filter(t => t.emphasized).map(t => t.text).join('');
  assert.equal(delEmphasized, '3');
  assert.equal(addEmphasized, '5');

  const pairs = diff.splitRows.filter(row => row.kind === 'pair');
  assert.equal(pairs[0].left.kind, 'del');
  assert.equal(pairs[0].left.lineNumber, 1);
  assert.equal(pairs[0].right.kind, 'add');
  assert.equal(pairs[0].right.lineNumber, 1);

  const addedOnlyPair = pairs.find(pair => pair.right.lineNumber === 3);
  assert.ok(addedOnlyPair);
  assert.equal(addedOnlyPair.left.kind, 'empty');
  assert.equal(addedOnlyPair.right.kind, 'add');
});

test('computeFileDiff handles added, removed, and unchanged files plus project diff summary', () => {
  const added = computeFileDiff(undefined, 'export const a = 1;\nexport const b = 2;', 'src/new.ts');
  assert.equal(added.status, 'added');
  assert.equal(added.additions, 2);
  assert.equal(added.deletions, 0);

  const removed = computeFileDiff('export const old = 1;', undefined, 'src/old.ts');
  assert.equal(removed.status, 'removed');
  assert.equal(removed.additions, 0);
  assert.equal(removed.deletions, 1);

  const unchanged = computeFileDiff('const x = 1;', 'const x = 1;', 'src/same.ts');
  assert.equal(unchanged.status, 'unchanged');
  assert.equal(unchanged.additions, 0);
  assert.equal(unchanged.deletions, 0);

  const before: ProjectSource = {
    id: 'business-assistant',
    version: '1.0.0',
    entry: 'src/main.ts',
    files: {
      'src/main.ts': 'export const v = 1;\n',
      'src/shared.ts': 'export const same = true;\n',
      'src/legacy.ts': 'export const drop = true;\n',
    },
  };
  const after: ProjectSource = {
    id: 'business-assistant',
    version: '1.1.0',
    entry: 'src/main.ts',
    files: {
      'src/main.ts': 'export const v = 2;\nexport const extra = true;\n',
      'src/shared.ts': 'export const same = true;\n',
      'src/guard.ts': 'export function guard() { return true; }\n',
    },
  };

  const summary = computeProjectDiffSummary(before, after);
  assert.deepEqual(
    summary.changedFiles.map(file => [file.path, file.status, file.additions, file.deletions]),
    [
      ['src/guard.ts', 'added', 1, 0],
      ['src/legacy.ts', 'removed', 0, 1],
      ['src/main.ts', 'modified', 2, 1],
    ],
  );
  assert.equal(summary.totalAdditions, 3);
  assert.equal(summary.totalDeletions, 2);
  assert.equal(detectCodeLanguage('src/ui.tsx'), 'tsx');
  assert.equal(detectCodeLanguage('manifest.json'), 'json');
  assert.equal(detectCodeLanguage('README.md'), 'markdown');
  assert.equal(detectCodeLanguage('run.sh'), 'bash');
  assert.equal(detectCodeLanguage('notes.txt'), 'text');
});
