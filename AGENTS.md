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
- Report UI changes as done after checking them in the browser. When you could not check, say so and name what to reload or click.

## Sweep rule

A defect found in one lesson is a class of defect. After fixing it, sweep every lesson in every course, and every locale for site text and titles, for the same pattern. The task is done when the sweep is finished; report how many places changed.

## UI preferences

- Keep the interface minimal. Use shadcn components for tooltips, dialogs, comboboxes, and similar pieces instead of hand-built ones.
- Give every clickable element `cursor: pointer`. Panel dividers are draggable and remember their size.
- Lesson pages fit phone widths (320, 390, 768) without horizontal scrolling; long code lines scroll inside the editor.

## Implementation research

- When a feature is unfamiliar, research before implementing it from scratch. Find actively maintained open-source projects on GitHub with clear licenses that solve the same problem, and compare their approaches, dependencies, and known issues. Prefer proven designs; adapt them to this project rather than copying incompatible code or code of unclear origin.

## Package management

- Use the Node.js and pnpm versions declared in `package.json`. When dependencies change, update `pnpm-lock.yaml` in the same change.
- Run project scripts with `pnpm <script>`, installed tools with `pnpm exec <command>`, and one-off tools with `pnpm dlx <package>`.

## UI and styling

- Reuse base components from `src/components/ui` first. Add new components with `pnpm exec shadcn add <component>`, following `components.json`. The current components are built on Base UI, so compose them according to its API.
- Style the UI with the semantic variables in `src/app/globals.css` first. Use Lucide for icons and the existing `cn` helper to merge class names.
- The theme follows the system dark mode by default; keep the Geist font variable mappings. After updating through the shadcn CLI, recheck the theme behavior and font mappings.

## Build and validation

- Before changing how CSS is built or bundled, check the `@tailwindcss/turbopack` rule in `next.config.ts` and verify the affected styles.
- Global styles depend on `shadcn/tailwind.css`; when changing the `shadcn` dependency, check this build reference too.
- After changing code, dependencies, or build configuration, run `pnpm lint` and `pnpm build`.
- For documentation-only changes, check only formatting and references.

## Agent skills

### Course content

- When adding, changing, or reviewing any learner-facing course text, review and revise it with the `humanizer` skill. This covers catalog goals, lesson body, prerequisites, exercise instructions, hints, check text, and reference explanations. Before delivering, read the whole text through and confirm it reads naturally, means exactly what it should, and keeps code, data, API names, and references consistent.
- Structure learning as "run and observe first, then break it down and implement". Exercises require only knowledge already taught. When code appears before it is taught, mark what is provided, what this lesson changes, and which later lesson covers the rest. Prerequisites point to a specific skill or lesson, and required lessons never depend on optional-lesson setup.
- Use highlighting for key decisions and actions. Keep necessary term explanations, supporting data, and the boundaries of the simulation. Keep the lesson body consistent with the starter code, hints, and checks.
- Teach with the APIs real projects use: the official OpenAI SDK, the MCP SDK, `zod` with its import shown. Learner code should run locally once copied out.
- Learner code stays free of anything that steers the model. Handle differences between the simulated and real model in the platform UI and in lesson text.
- Shown code is run code. Preview cards, traces, and lesson text use the same names and signatures as the runtime. When the platform adds a field or parameter, show it in the card's code with a comment naming the lesson that introduces it. For platform-provided pieces such as stores, show a short implementation.
- A taught phenomenon has to appear on screen. For each lesson, run the starter code and the finished code with the simulated model; with a real model too when a key is available. When the real model takes a different path, keep the simulated script as is, explain the difference in the lesson, and set `modelTip`. Replaying scripted turns inside a real-model run is rejected.
- Keep lesson text short. Use lists for parallel items.

### Lesson runtime gotchas

- `public/runtime/lesson-worker.js` is bundled by `pnpm prepare:runtime` only when `dev`, `build`, or `test` starts; hot reload skips it. After changing sandbox or runtime code, rerun `pnpm prepare:runtime` and reload the page.
- `cacheComponents` keeps hidden pages mounted through `<Activity>`, and several tabs share `localStorage`. Read progress and settings through subscriptions (`useSyncExternalStore`, the `storage` event), and read the latest stored value before merging and saving.
- When a real-model trace hits a command the simulated shell lacks, add the whole family (related git subcommands, redirects, chaining) and keep the virtual project consistent with the logs and scripts that mention it.
- When a real-model run exhausts `realCap`, find why the model kept going (a guard it is routing around, a missing file path) before raising the cap.
- Real-model calls go straight from the browser. OpenAI returns 401 without CORS headers, so the connection test uses `/models`.

### Issue tracker

Tasks are tracked as local Markdown files. Before creating, reading, or updating a task, read `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels. Before triaging a task, read `docs/agents/triage-labels.md`.

### Domain docs

This repo uses a single-context layout. Before exploring the code, read `docs/agents/domain.md`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
