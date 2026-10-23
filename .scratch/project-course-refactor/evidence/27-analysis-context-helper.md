# 27 analysis history helper

Worktree: `/Users/deepen/.codex/worktrees/project-course-27-experience/learn-build-agent`.
Base: merge of parent S6 commit `7a79e9e`; only new `src/lib/project-course/analysis-context-source.ts` and `tests/project-analysis-context.test.ts` are owned by this helper.

## Public composition

`withAnalysisContext(files: ProjectSource['files']): ProjectSource['files']` preserves all files, extends the supplied `context-summary.ts` and `context-compact.ts`, and adds ordinary editable `src/analysis-history.ts`. Reapplication is idempotent. No earlier 14 source, runtime, model, task core, permissions, or source limits changed.

- Analysis facts retain actual call IDs, scope, amounts, units and provenance; the summary drops analysis fragment code.
- Repair evidence binds the original failed call in the same turn, original analysis ID/base digest, original expected fact, actual accepted review, new artifact ID, and original patch. Failed repair consumes its known target; malformed JSON never invents a target.
- Original error codes remain in audit `unresolved`; a verified repair clears only its original unresolved call for the current historical anchor. Historical facts always retain `needsRequery: true` and `certainty: historical`.
- Current `analyze_sales`/`repair_analysis` receipts remain intact through compaction, including artifact, failure, repair goal and review. Existing sales receipt compaction is unchanged.

## Validation

- Three captured public red→green slices: actual analysis→summary; actual repair→captured/reloaded task scope; failure consumes the repair target. Logs `/tmp/27-analysis-context-{red1,green1,red2,green2,red3,green3}.txt`.
- Final seven public tests pass (`/tmp/27-analysis-context-final-seven.txt`): actual analysis; actual repair with retained audit; consumed targets; eleven mutated scope/identity/digest/review/receipt pair cases; current model receipt preservation; ordinary sales and incomplete analysis; malformed repair JSON.
- Combined seven new + ten existing context-budget tests pass (`/tmp/27-analysis-context-final-tests.txt`), before the final two-line projection canonicalization. Seven affected tests were rerun after that adjustment.
- Supported guest TypeScript + generated Zod v3 declarations: 25-file minimal public project, 48,153 source bytes, zero diagnostics (`/tmp/27-analysis-context-types.txt`; harness `/tmp/project-course-27-analysis-context-types.mjs`). It does not claim the cumulative S7 project fits the previous limit.
- Final `pnpm lint`: exit 0 (`/tmp/27-analysis-context-lint.txt`).
- Final `pnpm build`: exit 0 (`/tmp/27-analysis-context-build.txt`).

No browser/UI, final cumulative source, or real provider validation was attempted. Actual analysis code ran in the existing restricted execution runtime; its model decisions used the existing explicitly simulated provider.
