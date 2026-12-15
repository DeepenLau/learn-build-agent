<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Working with the maintainer

- Reply in Chinese. Write commit messages, PR text, branch names, and repository docs in English.
- When asked a design question or whether something is suitable ("合不合适", "有什么方案", "先不改代码"), answer with options and a recommendation, then wait. Change code once the maintainer picks one ("按这个方案改", "改吧", "按你的推荐").
- Read operational requests literally: "关闭/移除 4000 端口" means stop the process on that port and leave the code alone.
- Commit, push, merge, or open a PR only when asked. Keep commits small and split unrelated changes into separate commits. Before staging, run `git status`; ask about changes that existed before this session rather than bundling them. Confirm before rewriting pushed history.
- Report UI changes as done after checking them in the browser (`pnpm smoke:ui` or manual browser verification). When you could not check, say so and name what to reload or click.

## Sweep rule

A defect found in one lesson is a class of defect. After fixing it, sweep every lesson in every course, and every locale for site text and titles, for the same pattern. The task is done when the sweep is finished; report how many places changed.

## Implementation research

- When a feature is unfamiliar, research before implementing it from scratch: compare actively maintained, clearly licensed GitHub projects and adapt proven designs rather than copying incompatible code.

## UI and styling

- Reuse Base UI / shadcn primitives in `src/components/ui` first (add new ones via `pnpm exec shadcn add <component>`, keeping system dark-mode defaults and Geist font mappings).
- Style with semantic variables in `src/app/globals.css`, Lucide icons, and `cn`. Give every clickable element `cursor: pointer`, persist draggable panel divider sizes, and keep pages free of horizontal overflow at 320, 390, and 768 px.

## Build and validation

- Before changing CSS bundling or the `shadcn` dependency, check the `@tailwindcss/turbopack` rule in `next.config.ts` and the `shadcn/tailwind.css` reference.
- After changing code, dependencies, or build configuration, run `pnpm verify` (runs `prepare:runtime`, `format:lessons --check`, `lint`, `typecheck`, `test`, and `build`).
- For documentation-only changes, check formatting and relative links/references.

## Reference docs (read on demand)

- **Code review & quality judgement calls**: read `CODING_STANDARDS.md`.
- **Courses, lessons, previews, or translations**: read `docs/agents/course-authoring.md` before adding or editing course content or registering a course.
- **Sandbox runtime, QuickJS worker, shell, `localStorage`, or real-model calls**: read `docs/agents/runtime-gotchas.md`.
- **Tasks in `.scratch/`**: read `docs/agents/issue-tracker.md` before creating, reading, or updating a task.
- **Task triage**: read `docs/agents/triage-labels.md` before triaging a task.
- **Domain terminology & ADRs**: read `docs/agents/domain.md` (plus `GLOSSARY.md` and relevant `docs/adr/` entries) before exploring code.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
