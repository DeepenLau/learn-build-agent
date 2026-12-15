# Course & Lesson Authoring Guide

Consult this guide when adding a course, authoring or editing lessons, updating provided-function previews, or localizing course content.

## Pedagogical & content rules

- **Run first, then implement**: Starter code must run cleanly and exhibit the concrete failure on screen (output, trace, or Harness tab) before the learner edits anything.
- **Prerequisites & scope**: Point prerequisites to a specific skill or lesson. Required lessons never depend on optional/elective setup. When untaught scaffolding appears, mark what is provided, what this lesson changes, and which later lesson teaches the rest.
- **Real project APIs**: Teach with official APIs (`openai`, `@modelcontextprotocol/sdk`, `zod`, `node:fs`, `node:path`) with explicit imports so learner code runs locally when copied out.
- **Shown code is run code**: Preview cards, traces, and lesson prose use the exact names and signatures of the runtime. When the platform adds an optional parameter in a later lesson, add it directly to the card code with a comment naming the lesson that introduces it. For platform-provided helpers (stores, tool factories, test runners), show a short real implementation.
- **Mock vs real model**: Keep learner code free of model-steering tricks. Run starter and reference with the mock model (and a real model when a key is available). When a real model takes a different path, keep the mock script, explain the difference in prose, and set `modelTip` (with matching `modelTipWhy` in all 5 target locales). Never replay scripted turns in real-model runs. Prose that a learner reads after running their own code with a real model (body steps, `after`, `tryNext`) must not hard-code mock turn numbers or counts ("turn 3", "all 8 turns"): say "the last turn", "every turn", or "turn 2 and later", or state that the number comes from the mock model. This does not apply to starter runs (always mock), to turn 1, to counts fixed by the code itself (e.g. two explicit `ask()` calls), or to lessons whose `modelTip.prefer` is `mock`.
- **Chapter goals**: Each chapter `goal` in `curriculum.ts` names the problem the chapter solves, in plain words a learner would feel, not the techniques (lesson titles already list those). Keep it within 35 characters (English words count as one), with no closing punctuation, and use only terms already taught. The capstone and elective chapters may list requirements or topics instead. The goal appears on the catalog page and above the goal box of the first lesson of each chapter; the chapter's later lessons show it in a popover from an icon next to the breadcrumb. The capstone and electives show neither.
- **Prose review**: Review all learner-facing text with the `humanizer` skill and read the whole lesson through once to verify consistency across prose, starter, practice, hints, checks, and reference output. Keep paragraphs short; use lists for parallel items.
- **Lesson size (ADR 0010)**: Aim for 10–30 learner-typed (`@@`/`@?`) lines and keep total single-file scaffolding concise (ideally under ~120 lines outside synthesis/capstone/eval lessons).
- **Sweep rule**: A defect found in one lesson is a class of defect. After fixing it, sweep every lesson in every course (and all 6 locales for site/translated text) and report how many places changed.

## Adding or registering a course (touchpoint map)

When introducing a new course id, update every site where courses are registered:

1. **Course types & catalog**: `src/lib/lessons/types.ts` (`CourseId`, `ProvidedName`), `src/lib/lessons/catalog.ts`, `src/lib/courses.ts`.
2. **Lesson modules & formatter**: `src/lib/lessons/<course>/` (`curriculum.ts`, `chapter-*.ts`, `provided.ts`, `runtime.ts`, `project.ts`, `project-files.ts`) and `DIRS` in `scripts/format-lessons.mjs`.
3. **Runtime & workspace integration**: `src/lib/lessons/runner.ts`, `src/lib/lessons/guest-runtime.ts`, `src/lib/lessons/project-files.ts`, `src/lib/lessons/coding/project-view.ts`, `src/lib/lessons/provided.ts`, `src/components/lessons/lesson-workspace.tsx`.
4. **Legacy URL redirect whitelists** (all three must stay in sync): `src/proxy.ts`, `next.config.ts`, `cloudflare/worker.ts`.
5. **Site pages & navigation**: `src/app/[locale]/(site)/page.tsx`, `src/app/[locale]/(site)/courses/<course>/page.tsx`, `src/components/site/chrome.tsx`.
6. **Localization (6 locales: `zh-CN`, `zh-TW`, `en`, `ja`, `ko`, `es`)**:
   - UI dictionaries: `src/i18n/messages/<locale>.json`.
   - Lesson/comment/preview overlays: `src/i18n/lessons/<locale>.json` and `src/i18n/lessons.ts`.
   - Runtime packs: `src/i18n/runtime/types.ts`, `src/i18n/runtime/index.ts`, `src/i18n/runtime/<locale>.json`.
7. **Tests**: `tests/lessons.test.ts` (files-since, runtime isolation, previews), `tests/i18n.test.ts` (pack parity, completeness, end-to-end sandbox runs), `tests/cloudflare-worker.test.ts`.
8. **Docs**: `GLOSSARY.md`, `PRODUCT.md`, `CONTRIBUTING.md`, and all 6 `README*.md` files.

## Fast iteration & verification commands

- Format starter/practice blocks: `pnpm format:lessons`
- Single-course TDD loop: `COURSE=agent-harness pnpm exec tsx --test tests/lessons.test.ts`
- Narrow-viewport & console smoke check: `pnpm smoke:ui -- /zh-CN/courses/agent-harness /en/learn/agent-harness/load-skill`
- Full verification gate before commit: `pnpm verify`
