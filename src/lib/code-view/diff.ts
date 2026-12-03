import { diffWordsWithSpace, structuredPatch } from 'diff';
import type { ProjectSource } from '../execution/types';
import {
  detectCodeLanguage,
  normalizeLineEndings,
  tokenizeSourceLines,
  type HighlightedLine,
  type HighlightedToken,
  type SupportedCodeLang,
} from './highlighter';

export interface DiffToken extends HighlightedToken {
  emphasized?: boolean;
}

export type UnifiedDiffRow =
  | {
      kind: 'hunk';
      header: string;
      oldStart: number;
      oldLines: number;
      newStart: number;
      newLines: number;
    }
  | {
      kind: 'context' | 'add' | 'del';
      oldLine: number | null;
      newLine: number | null;
      text: string;
      tokens: DiffToken[];
      revealIndex: number;
    };

export interface SplitDiffCell {
  kind: 'context' | 'add' | 'del' | 'empty';
  lineNumber: number | null;
  text: string;
  tokens: DiffToken[];
}

export type SplitDiffRow =
  | {
      kind: 'hunk';
      header: string;
      oldStart: number;
      oldLines: number;
      newStart: number;
      newLines: number;
    }
  | {
      kind: 'pair';
      left: SplitDiffCell;
      right: SplitDiffCell;
      revealIndex: number;
    };

export type FileDiffStatus = 'added' | 'removed' | 'modified' | 'unchanged';

export interface FileDiffModel {
  filePath: string;
  lang: SupportedCodeLang;
  status: FileDiffStatus;
  additions: number;
  deletions: number;
  unifiedRows: UnifiedDiffRow[];
  splitRows: SplitDiffRow[];
  totalRevealableRows: number;
}

export interface ProjectFileDiffSummary {
  path: string;
  status: FileDiffStatus;
  additions: number;
  deletions: number;
}

export interface ProjectDiffSummary {
  files: ProjectFileDiffSummary[];
  changedFiles: ProjectFileDiffSummary[];
  totalAdditions: number;
  totalDeletions: number;
}

interface TextRange {
  start: number;
  end: number;
}

function splitHighlightedLinesForDiff(code: string | undefined, lang: SupportedCodeLang): HighlightedLine[] {
  if (code === undefined || code === '') return [];
  const normalized = normalizeLineEndings(code);
  const allLines = tokenizeSourceLines(normalized, lang);
  // A trailing newline creates an empty sentinel split entry that is not an actual diff line.
  if (normalized.endsWith('\n') && allLines.length > 0 && allLines[allLines.length - 1].text === '') {
    return allLines.slice(0, -1);
  }
  return allLines;
}

function applyEmphasisRanges(tokens: readonly HighlightedToken[], ranges: readonly TextRange[]): DiffToken[] {
  if (ranges.length === 0) return tokens.map(token => ({ ...token }));
  const result: DiffToken[] = [];
  let offset = 0;

  for (const token of tokens) {
    const tokenStart = offset;
    const tokenEnd = offset + token.text.length;
    offset = tokenEnd;

    if (!token.text.length) continue;

    let cursor = tokenStart;
    for (const range of ranges) {
      if (range.end <= cursor || range.start >= tokenEnd) continue;
      if (range.start > cursor) {
        result.push({
          ...token,
          text: token.text.slice(cursor - tokenStart, range.start - tokenStart),
        });
      }
      const overlapStart = Math.max(cursor, range.start);
      const overlapEnd = Math.min(tokenEnd, range.end);
      if (overlapEnd > overlapStart) {
        result.push({
          ...token,
          text: token.text.slice(overlapStart - tokenStart, overlapEnd - tokenStart),
          emphasized: true,
        });
      }
      cursor = overlapEnd;
    }
    if (cursor < tokenEnd) {
      result.push({
        ...token,
        text: token.text.slice(cursor - tokenStart),
      });
    }
  }
  return result;
}

function computeWordEmphasisPair(
  oldLine: HighlightedLine,
  newLine: HighlightedLine,
): { oldTokens: DiffToken[]; newTokens: DiffToken[] } {
  const parts = diffWordsWithSpace(oldLine.text, newLine.text);
  const oldRanges: TextRange[] = [];
  const newRanges: TextRange[] = [];
  let oldOffset = 0;
  let newOffset = 0;

  for (const part of parts) {
    const len = part.value.length;
    if (part.removed) {
      oldRanges.push({ start: oldOffset, end: oldOffset + len });
      oldOffset += len;
    } else if (part.added) {
      newRanges.push({ start: newOffset, end: newOffset + len });
      newOffset += len;
    } else {
      oldOffset += len;
      newOffset += len;
    }
  }

  return {
    oldTokens: applyEmphasisRanges(oldLine.tokens, oldRanges),
    newTokens: applyEmphasisRanges(newLine.tokens, newRanges),
  };
}

function ensureTrailingNewline(code: string | undefined): string {
  if (!code) return '';
  const normalized = normalizeLineEndings(code);
  return normalized.endsWith('\n') ? normalized : `${normalized}\n`;
}

function lineFallback(lineNumber: number, text: string): HighlightedLine {
  return {
    lineNumber,
    text,
    tokens: text ? [{ text, lightColor: '#111820', darkColor: '#ECF1F7' }] : [],
  };
}

export function computeFileDiff(
  oldCode: string | undefined,
  newCode: string | undefined,
  filePath: string,
  options?: { context?: number; fullFile?: boolean },
): FileDiffModel {
  const lang = detectCodeLanguage(filePath);
  const oldLines = splitHighlightedLinesForDiff(oldCode, lang);
  const newLines = splitHighlightedLinesForDiff(newCode, lang);

  const normalizedOld = oldCode === undefined ? undefined : normalizeLineEndings(oldCode);
  const normalizedNew = newCode === undefined ? undefined : normalizeLineEndings(newCode);

  if (normalizedOld === normalizedNew) {
    const unifiedRows: UnifiedDiffRow[] = [];
    const splitRows: SplitDiffRow[] = [];
    if (options?.fullFile) {
      for (let i = 0; i < newLines.length; i++) {
        const line = newLines[i];
        const tokens = line.tokens.map(token => ({ ...token }));
        unifiedRows.push({
          kind: 'context',
          oldLine: line.lineNumber,
          newLine: line.lineNumber,
          text: line.text,
          tokens,
          revealIndex: i,
        });
        splitRows.push({
          kind: 'pair',
          left: { kind: 'context', lineNumber: line.lineNumber, text: line.text, tokens },
          right: { kind: 'context', lineNumber: line.lineNumber, text: line.text, tokens },
          revealIndex: i,
        });
      }
    }
    return {
      filePath,
      lang,
      status: 'unchanged',
      additions: 0,
      deletions: 0,
      unifiedRows,
      splitRows,
      totalRevealableRows: unifiedRows.length,
    };
  }

  const status: FileDiffStatus =
    oldCode === undefined ? 'added' : newCode === undefined ? 'removed' : 'modified';

  const context = options?.fullFile ? Number.MAX_SAFE_INTEGER : (options?.context ?? 3);
  const patch = structuredPatch(
    filePath,
    filePath,
    ensureTrailingNewline(oldCode),
    ensureTrailingNewline(newCode),
    undefined,
    undefined,
    { context },
  );

  const unifiedRows: UnifiedDiffRow[] = [];
  const splitRows: SplitDiffRow[] = [];
  let additions = 0;
  let deletions = 0;
  let unifiedRevealIndex = 0;
  let splitRevealIndex = 0;

  for (const hunk of patch.hunks) {
    const header = `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`;
    const hunkHeader = {
      kind: 'hunk' as const,
      header,
      oldStart: hunk.oldStart,
      oldLines: hunk.oldLines,
      newStart: hunk.newStart,
      newLines: hunk.newLines,
    };
    if (!options?.fullFile) {
      unifiedRows.push(hunkHeader);
      splitRows.push(hunkHeader);
    }

    let oldCursor = hunk.oldStart;
    let newCursor = hunk.newStart;

    let idx = 0;
    while (idx < hunk.lines.length) {
      const rawLine = hunk.lines[idx];
      if (rawLine.startsWith('\\')) {
        idx++;
        continue;
      }

      if (rawLine.startsWith(' ')) {
        const text = rawLine.slice(1);
        const lineData = newLines[newCursor - 1] ?? oldLines[oldCursor - 1] ?? lineFallback(newCursor, text);
        const tokens = lineData.tokens.map(token => ({ ...token }));
        unifiedRows.push({
          kind: 'context',
          oldLine: oldCursor,
          newLine: newCursor,
          text: lineData.text,
          tokens,
          revealIndex: unifiedRevealIndex++,
        });
        splitRows.push({
          kind: 'pair',
          left: { kind: 'context', lineNumber: oldCursor, text: lineData.text, tokens },
          right: { kind: 'context', lineNumber: newCursor, text: lineData.text, tokens },
          revealIndex: splitRevealIndex++,
        });
        oldCursor++;
        newCursor++;
        idx++;
        continue;
      }

      // Collect contiguous block of deletions followed by additions so we can pair word diffs and split rows.
      const delBlock: { lineNumber: number; data: HighlightedLine }[] = [];
      const addBlock: { lineNumber: number; data: HighlightedLine }[] = [];

      while (idx < hunk.lines.length && (hunk.lines[idx].startsWith('-') || hunk.lines[idx].startsWith('\\'))) {
        if (hunk.lines[idx].startsWith('-')) {
          const text = hunk.lines[idx].slice(1);
          delBlock.push({
            lineNumber: oldCursor,
            data: oldLines[oldCursor - 1] ?? lineFallback(oldCursor, text),
          });
          oldCursor++;
          deletions++;
        }
        idx++;
      }

      while (idx < hunk.lines.length && (hunk.lines[idx].startsWith('+') || hunk.lines[idx].startsWith('\\'))) {
        if (hunk.lines[idx].startsWith('+')) {
          const text = hunk.lines[idx].slice(1);
          addBlock.push({
            lineNumber: newCursor,
            data: newLines[newCursor - 1] ?? lineFallback(newCursor, text),
          });
          newCursor++;
          additions++;
        }
        idx++;
      }

      const pairCount = Math.min(delBlock.length, addBlock.length);
      const delTokensList: DiffToken[][] = [];
      const addTokensList: DiffToken[][] = [];

      for (let i = 0; i < delBlock.length; i++) {
        if (i < pairCount) {
          const paired = computeWordEmphasisPair(delBlock[i].data, addBlock[i].data);
          delTokensList.push(paired.oldTokens);
          addTokensList.push(paired.newTokens);
        } else {
          delTokensList.push(delBlock[i].data.tokens.map(token => ({ ...token })));
        }
      }
      for (let i = pairCount; i < addBlock.length; i++) {
        addTokensList.push(addBlock[i].data.tokens.map(token => ({ ...token })));
      }

      for (let i = 0; i < delBlock.length; i++) {
        unifiedRows.push({
          kind: 'del',
          oldLine: delBlock[i].lineNumber,
          newLine: null,
          text: delBlock[i].data.text,
          tokens: delTokensList[i],
          revealIndex: unifiedRevealIndex++,
        });
      }
      for (let i = 0; i < addBlock.length; i++) {
        unifiedRows.push({
          kind: 'add',
          oldLine: null,
          newLine: addBlock[i].lineNumber,
          text: addBlock[i].data.text,
          tokens: addTokensList[i],
          revealIndex: unifiedRevealIndex++,
        });
      }

      const maxBlock = Math.max(delBlock.length, addBlock.length);
      for (let i = 0; i < maxBlock; i++) {
        const left: SplitDiffCell =
          i < delBlock.length
            ? {
                kind: 'del',
                lineNumber: delBlock[i].lineNumber,
                text: delBlock[i].data.text,
                tokens: delTokensList[i],
              }
            : { kind: 'empty', lineNumber: null, text: '', tokens: [] };

        const right: SplitDiffCell =
          i < addBlock.length
            ? {
                kind: 'add',
                lineNumber: addBlock[i].lineNumber,
                text: addBlock[i].data.text,
                tokens: addTokensList[i],
              }
            : { kind: 'empty', lineNumber: null, text: '', tokens: [] };

        splitRows.push({
          kind: 'pair',
          left,
          right,
          revealIndex: splitRevealIndex++,
        });
      }
    }
  }

  return {
    filePath,
    lang,
    status,
    additions,
    deletions,
    unifiedRows,
    splitRows,
    totalRevealableRows: unifiedRevealIndex,
  };
}

export function computeProjectDiffSummary(before: ProjectSource, after: ProjectSource): ProjectDiffSummary {
  const allPaths = [...new Set([...Object.keys(before.files), ...Object.keys(after.files)])].sort();
  const files: ProjectFileDiffSummary[] = [];
  let totalAdditions = 0;
  let totalDeletions = 0;

  for (const path of allPaths) {
    const oldCode = before.files[path];
    const newCode = after.files[path];
    const diff = computeFileDiff(oldCode, newCode, path);
    files.push({
      path,
      status: diff.status,
      additions: diff.additions,
      deletions: diff.deletions,
    });
    totalAdditions += diff.additions;
    totalDeletions += diff.deletions;
  }

  const changedFiles = files.filter(file => file.status !== 'unchanged');
  return {
    files,
    changedFiles,
    totalAdditions,
    totalDeletions,
  };
}
