# Lesson Runtime & Sandbox Gotchas

Consult this guide when changing sandbox code, `public/runtime/lesson-worker.js`, virtual fs/shell, `localStorage` persistence, or real-model execution.

- **Sandbox bundle is not hot-reloaded**: `public/runtime/lesson-worker.js` and `src/lib/lessons/generated/*.ts` are built by `pnpm prepare:runtime` only when `dev`, `build`, or `test` starts. After changing any sandbox, runtime, or shared-prefix code, rerun `pnpm prepare:runtime` and reload the browser page.
- **`cacheComponents` & multi-tab `localStorage`**: Hidden pages stay mounted via `<Activity>`, and multiple browser tabs share `localStorage`. Read progress and settings through reactive subscriptions (`useSyncExternalStore` and the `storage` event), and always read the latest stored value before merging and saving.
- **Simulated shell completeness**: When a real-model trace hits a command the simulated shell lacks, add the whole command family (related git subcommands, redirects, chaining) and keep the virtual project consistent with logs and scripts that reference it.
- **Diagnose `realCap` exhaustion before raising it**: When a real-model run hits `realCap`, inspect why the model kept looping (a guard it is routing around, a missing path, an unclear error) before increasing `realCap`.
- **Browser real-model CORS**: Real-model requests go straight from the browser. OpenAI returns 401 without CORS headers on invalid requests, so the connection check uses `/models`.
- **Course runtime isolation**: Each course runtime (`coding/runtime.ts`, `harness/runtime.ts`) is evaluated only for lessons of that course, sharing fs/shell/test-runner primitives via `shared-coding-runtime.ts`. Keep `transformContext` semantics distinct per ADR 0011 (`coding-agent` mutates persistent `input`; `agent-harness` builds a per-request view).
