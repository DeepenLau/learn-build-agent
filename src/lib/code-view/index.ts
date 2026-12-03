export {
  detectCodeLanguage,
  getCodeHighlighter,
  normalizeLineEndings,
  tokenizeSourceLines,
  type HighlightedLine,
  type HighlightedToken,
  type SupportedCodeLang,
} from './highlighter';
export {
  computeFileDiff,
  computeProjectDiffSummary,
  type DiffToken,
  type FileDiffModel,
  type FileDiffStatus,
  type ProjectDiffSummary,
  type ProjectFileDiffSummary,
  type SplitDiffCell,
  type SplitDiffRow,
  type UnifiedDiffRow,
} from './diff';
