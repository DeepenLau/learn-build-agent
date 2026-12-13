# Harness `transformContext` Does Not Overwrite Persistent Input

In `agent-harness`, `agentLoop` passes the persistent `input` array to `options.transformContext(input)` before each model request and sends the returned array only for that single request. The loop never replaces its persistent `input` with the return value of `transformContext`.

This deliberately differs from `coding-agent`, where `agentLoop` assigns `input = await options.transformContext(input)` in place. Both runtimes keep their own semantics and must not be unified during future cleanup.

## Context

`coding-agent` introduced `transformContext` in Lesson 4.3 (`compaction`) and Lesson 4.4 (`compaction-files`) as the hook that summarizes older turns and replaces the conversation array once the token budget is exceeded. Its starter code, reference checks, and provided-function preview cards all depend on `input = await options.transformContext(input)`.

`agent-harness` builds on the real `pi-agent-core` separation between per-request context projection and persistent history mutation:

- Lesson 0.2 (`tail-reminder`) appends an ephemeral `<system-reminder>` reflecting current `harness.state` to the end of each model request while keeping the persistent conversation history free of stale reminders.
- Chapter 2 (`plan-mode`, `update-plan`) and Chapter 4 (`stable-prefix`, `batch-prune`) rely on an append-only persistent `input` so transient tail reminders never accumulate in history and do not invalidate earlier request prefixes on subsequent turns.
- Persistent history replacement (compaction) is handled by a separate `compact` option introduced later in Chapter 4 (`compaction-state`), rather than overloading `transformContext`.

## Decision

1. Keep `coding-agent`'s `agentLoop` unchanged (`input = await options.transformContext(input)`), preserving all existing `coding-agent` lessons, tests, and provided-preview snippets.
2. In `agent-harness`'s `agentLoop`, treat `transformContext` as a pure per-request view:
   `const reqInput = options.transformContext ? await options.transformContext(input) : input;`
   The returned array is sent to `streamResponse`, while tool calls, tool outputs, and assistant messages continue appending to the untouched persistent `input`.
3. Do not merge or "unify" `coding-agent`'s and `agent-harness`'s `agentLoop` implementations around a single `transformContext` contract.

## Considered Options

- **Unify both courses to non-mutating `transformContext`:** Rejected because `coding-agent` Lessons 4.3 and 4.4 explicitly teach and assert in-place replacement via `transformContext`, and modifying existing `coding-agent` lessons is out of scope.
- **Reuse mutating `transformContext` in `agent-harness`:** Rejected because injecting a tail reminder per turn would require stripping prior reminders out of persistent history on every call, obscuring the distinction between request view and stored history taught in Lesson 0.2 and breaking prefix-stability demonstrations in Chapter 4.
