# Coding Standards (Review Judgement Calls)

This document lists **judgement calls** for code review. Deterministic checks (imports, lesson formatting, preview free-variable checks, cross-course lesson numbers, `harnessTab`/`modelTip` wiring, i18n parity, no-CJK checks, trace isolation) are enforced by `pnpm verify` (`tests/lessons.test.ts`, `tests/i18n.test.ts`, `tests/trace-view.test.ts`, `tests/format-lessons.test.ts`) and are not repeated here.

## Cross-course isolation

- Changes for one course must leave the other courses' lessons, trace rendering, tabs, runtime semantics, and sandbox bundle payload unchanged unless the task explicitly spans multiple courses.
- Respect documented architectural boundaries across courses (for example, `docs/adr/0011-harness-transform-context-non-mutating.md` deliberately keeps `coding-agent` and `agent-harness` `transformContext` semantics separate — do not unify them).
- Keep course persona, system prompts, and virtual-project naming aligned with the active course (`mini pi` / `shop` for `coding-agent`; `mini-harness` / `billing` for `agent-harness`).

## Course content & learner experience

- **Prose quality**: Learner-facing text (catalog goals, lesson body, prerequisites, tasks, hints, check labels, explanations, `modelTip`) reads naturally after a `humanizer` pass, stays concise, uses lists for parallel items, and matches the terminology in `GLOSSARY.md`.
- **Pedagogy**: Every lesson runs and exposes a concrete phenomenon first, then guides the learner to fix it using only concepts already taught. Where earlier scaffolding appears, comments clearly mark what is provided, what this lesson changes, and which later lesson teaches the rest.
- **No model-steering hacks**: Learner code stays clean and runnable locally once copied out. Handle simulated-versus-real model differences in lesson text, platform UI, and `modelTip` — never by replaying scripted turns inside a real-model run.
- **Faithful preview cards**: Platform sketches in `provided.ts` show concise, real logic matching runtime behavior (not empty stubs or mismatched signatures).
- **Single-file lesson budget (ADR 0010)**: Target **10–30 learner-typed (`@@`/`@?`) lines** per lesson. Keep total file length tight so the taught mechanism stays obvious; flag scaffolding above ~120 total lines unless the extra setup is justified by a synthesis, capstone, or multi-task evaluation lesson.

## UI & styling

- Keep the workspace minimal. Compose from Base UI / shadcn primitives in `src/components/ui` and semantic tokens in `src/app/globals.css`; use Lucide icons and `cn`.
- Every clickable element uses `cursor: pointer`. Draggable panel dividers persist their size.
- Lesson and site pages fit 320, 390, and 768 px without horizontal page scrolling; long code lines scroll inside the editor.
- Verify UI changes in a real browser (`pnpm smoke:ui` plus manual visual check where needed) before reporting done; state clearly what could not be checked and what to reload or click.
