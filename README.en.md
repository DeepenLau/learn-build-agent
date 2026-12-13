<div align="center">

<img src="public/favicon.svg" alt="Agent Lab" width="52" height="52" />

# Agent Lab

**Write a working Agent line by line in your browser — interactive hands-on Agent engineering courses for TypeScript developers**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-111111?logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Sandbox-QuickJS_WASM-1f7a4d" alt="QuickJS WASM" />
  <img src="https://img.shields.io/badge/Courses-2_courses_%2F_78_lessons-1a4be0" alt="2 Courses / 78 Lessons" />
  <img src="https://img.shields.io/badge/i18n-20_Languages-5a4be0" alt="20 Languages" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1f7a4d" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <strong>English</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.nl.md">Nederlands</a> ·
  <a href="README.pl.md">Polski</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.uk.md">Українська</a>
</p>

<p>
  <a href="#course-overview">Course Overview</a> ·
  <a href="#preview">Preview</a> ·
  <a href="#key-features">Key Features</a> ·
  <a href="#multilingual-support">Multilingual Support</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#common-commands">Common Commands</a> ·
  <a href="#project-structure">Project Structure</a> ·
  <a href="#documentation-and-adrs">Documentation &amp; ADRs</a>
</p>

<br />

<img src="docs/images/en/home.jpg" alt="Agent Lab homepage: course overview and lesson workspace preview" width="840" />

</div>

---

## What It Is

**Agent Lab** is a browser-based interactive course for building AI Agents. Each lesson is a 15–40 line single-file TypeScript exercise focused on one concrete problem, following a fixed three-step rhythm:

1. **Run the starter code**: Start by running code that executes but gets the wrong result, so you see the problem firsthand.
2. **Type over the ghost code**: Lines to write appear as gray ghost code—matching characters light up, typos turn red. Press `Tab` to complete a line, or hide the gray hints to write from scratch.
3. **Submit for checks and inspect the trace**: The runner calls your exported function with varied inputs and asserts on behavior rather than code style. Every run records the full `input` sent to the model per round, the returned `output`, tool calls, file changes, and session logs.

> **Mock model vs. real API calls**  
> Core lessons default to a deterministic **mock model** matching the OpenAI Responses API request and response schema: no API key is needed, and the same input always yields the same response for reliable checks. The mock model only follows lesson rules and does not reflect real model capabilities. When you enable "Real model" in the lesson top bar and enter a base URL, model name, and API key, clicking **Run** sends requests directly from your browser to OpenAI, DeepSeek, or any Responses API–compatible service; **Submit** checks always run against the mock model.

---

## Course Overview

The site currently includes **2 standalone courses totaling 78 lessons** (5–10 minutes each, executed directly in an in-browser QuickJS sandbox):

| Course | Course ID | Required | Electives | Key Outcome & Practice Environment |
| --- | --- | --- | --- | --- |
| **Build an Agent from Scratch** | `build-agent` | 9 ch · 39 lessons | 8 lessons (E1–E8) | Progress from a single model call to tools, loops, context, structured output, retries, safety boundaries, and evals; pass capstone 8.1 to download `my-mini-agent.zip` (~150 lines) and run locally with Bun / Node.js 24 |
| **Build a Coding Agent from Scratch** | `coding-agent` | 8 ch · 28 lessons | 3 lessons (E1–E3) | Modeled on open-source `pi` (MIT), run real `npm test` in the in-memory virtual repo `shop`, implement `read`/`write`/`edit`/`bash`, system prompts, `AGENTS.md`, compaction, safety hooks, and a JSONL session tree, culminating in `mini pi` |

<details>
<summary>Expand full chapter outlines for both courses</summary>

### 1. Build an Agent from Scratch (`build-agent`)

| Ch | Topic | Goal | Lessons |
| :-: | --- | --- | :-: |
| 0 | A Model Is a Function | Call a model and understand what it can see | 4 |
| 1 | Let the Model Request Tools | When the model requests a tool, execute it in code and return the result | 6 |
| 2 | The Agent Loop | Put the back-and-forth into a loop and keep it bounded and observable | 6 |
| 3 | Context | Estimate length, trim with a sliding window, and compact with summaries as conversations grow | 5 |
| 4 | Structured Output | JSON Schema, Zod validation, failure repair, and programmatic arithmetic | 4 |
| 5 | Errors and Retries | Error classification, exponential backoff, idempotency, and resilient loops | 4 |
| 6 | Safety Boundaries | Tool allowlists, confirmation for risky actions, prompt-injection defense, and least privilege | 5 |
| 7 | Evaluation | Behavioral eval cases, trace inspection, LLM-as-a-Judge, and prompt regression testing | 4 |
| 8 | Capstone | Requirements and checks only: wire custom tools into the minimal Agent and export a local bundle | 1 |
| E | Electives (E1–E8) | Streaming output, MCP client & server, Plan-and-Execute, Sub-Agents, checkpoints, cross-session memory, and comparisons with LangGraph / Agents SDK | 8 |

### 2. Build a Coding Agent from Scratch (`coding-agent`)

| Ch | Topic | Goal | Lessons |
| :-: | --- | --- | :-: |
| 0 | From Chat to Coding Agent | Hand files to the model, let it request files on demand, and loop until done | 3 |
| 1 | Read: Inspecting the Project | Build `ls`, `read` (chunked reading), `grep` read-only tools, and a read-only assistant | 4 |
| 2 | Edit: write and edit | Create files, exact-match replacement, uniqueness checks, and atomic multi-edits | 5 |
| 3 | Run: bash and Tests | Run commands and return output/exit codes, tail truncation, timeout aborts, and fixing failing tests | 4 |
| 4 | Prompts and Context | Generate system prompts from tool definitions, walk up for `AGENTS.md`, and compact via summaries | 4 |
| 5 | Hooks and Control | Pre-tool interception hooks, dangerous command confirmation, protected paths, and mid-run user steering | 4 |
| 6 | Sessions | Persist JSONL sessions, resume after disconnects, and switch branches in a session tree | 3 |
| 7 | Capstone | Requirements and checks only: assemble `mini pi` to fix the entire `shop` project | 1 |
| E | Electives (E1–E3) | Loop progress events, human-only diffs, and confirmation policies in headless mode | 3 |

</details>

---

## Preview

| Inspect checks line by line after submitting | Expand the execution trace for every run |
| --- | --- |
| <img src="docs/images/en/lesson-checks.jpg" alt="Lesson page: submitting after completing ghost code with all 4 checks passing" /> | <img src="docs/images/en/lesson-trace.jpg" alt="Lesson trace panel: model requests, get_weather tool call, and result" /> |

<img src="docs/images/en/coding-agent.jpg" alt="Build a Coding Agent from Scratch course page: mini pi fixing failing tests in the shop project" width="840" />

---

## Key Features

- **In-browser QuickJS WASM sandbox**: Strips TypeScript types with `ts-blank-space` inside a Web Worker and executes inside a `quickjs-emscripten` sandbox, supporting infinite-loop interruption, timeout protection, streaming output, live execution traces, and interactive `confirm()` dialogs.
- **End-to-end inspection panels**: The lesson workspace includes six built-in panels: **Output**, **Trace**, **Checks**, **Session** (JSONL tree), **Project** (file tree & line-by-line diff), and **Provided** (helper source code).
- **Aligned with the OpenAI Responses API**: Write `client.responses.create(...)`, `input`, `function_call`, and `function_call_output` directly so lesson code ports cleanly to the official SDK. When using a real model, requests go straight from the browser to the target endpoint without passing through our servers (see [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- **Runnable local capstone export**: After passing `build-agent` capstone 8.1, download `my-mini-agent.zip` (containing `mini-agent.ts`, `runtime.ts`, `checks.ts`, and `README.md`) in one click and run it locally with `bun` or `node` (Node.js 24+).
- **Zero-signup local-only storage**: Progress, code drafts, split-pane widths, and hint states stay in browser `localStorage` and are never uploaded to a server.
- **Native multilingual support**: Built on [`next-intl`](https://next-intl.dev) (MIT) and Next.js 16 `proxy.ts`, covering both the site UI and all 78 lessons across 20 major languages, with automatic locale negotiation, persistent manual switching, `hreflang` metadata, and Arabic RTL layout.

---

## Multilingual Support

The project supports **20 major languages** and **automatically follows the user's browser language** by default (`src/proxy.ts` parses `Accept-Language` and redirects to `/<locale>`, falling back to `en` if unsupported). A preference is stored in the `agent-lab-locale` cookie only when the user manually switches via the language switcher; opening a shared link in another language does not overwrite the browser default.

<details>
<summary>View all 20 supported languages and route prefixes</summary>

| Code | Language (Native Name) | Example Route | Direction |
| --- | --- | --- | :-: |
| `zh-CN` | 简体中文 | `/zh-CN` | LTR |
| `zh-TW` | 繁體中文 | `/zh-TW` | LTR |
| `en` | English (fallback) | `/en` | LTR |
| `ja` | 日本語 | `/ja` | LTR |
| `ko` | 한국어 | `/ko` | LTR |
| `es` | Español | `/es` | LTR |
| `fr` | Français | `/fr` | LTR |
| `de` | Deutsch | `/de` | LTR |
| `pt` | Português | `/pt` | LTR |
| `ru` | Русский | `/ru` | LTR |
| `ar` | العربية | `/ar` | **RTL** |
| `hi` | हिन्दी | `/hi` | LTR |
| `it` | Italiano | `/it` | LTR |
| `nl` | Nederlands | `/nl` | LTR |
| `pl` | Polski | `/pl` | LTR |
| `tr` | Türkçe | `/tr` | LTR |
| `vi` | Tiếng Việt | `/vi` | LTR |
| `th` | ไทย | `/th` | LTR |
| `id` | Bahasa Indonesia | `/id` | LTR |
| `uk` | Українська | `/uk` | LTR |

</details>

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0` (see `packageManager` in [`package.json`](package.json))

### Install and Run

```sh
git clone https://github.com/DeepenLau/learn-build-agent.git
cd learn-build-agent
pnpm install --frozen-lockfile
pnpm dev
```

Once running, open [http://localhost:4000](http://localhost:4000) (automatically redirects to `/<locale>` based on your browser language).

> Both `pnpm dev` and `pnpm build` automatically run `pnpm prepare:runtime` first, bundling the Web Worker, QuickJS WASM, and the in-sandbox Zod runtime into `public/runtime/` and `src/lib/lessons/generated/`.

### Routes

| Route | Description |
| --- | --- |
| `/[locale]` | Homepage (learning method, live visual previews, and course entry points) |
| `/[locale]/courses/[courseId]` | Course landing page and full outline (`build-agent` / `coding-agent`) |
| `/[locale]/learn/[courseId]` | Course catalog (chapter list and local pass progress) |
| `/[locale]/learn/[courseId]/[lessonId]` | Lesson workspace (lesson text, code editor, Run/Submit, and inspection panels) |

Legacy routes (such as `/learn/<lessonId>`, `/lessons`, and `/curriculum`) remain as redirects that automatically forward to the new URLs with the locale prefix.

---

## Common Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Prepare the sandbox runtime and start the dev server on port `4000` |
| `pnpm build` | Prepare the sandbox runtime and build for production (including static prerendering for 20 languages) |
| `pnpm start` | Start the production server |
| `pnpm test` | Run the full test suite (all 78 lesson sandboxes, mock shell, traces, sessions, real-model bridge, export bundle, and 20-language i18n checks) |
| `pnpm lint` | Run ESLint checks |
| `pnpm typecheck` | Generate Next.js route types and run strict TypeScript type checking |
| `pnpm format:lessons` | Format starter code and reference solutions for all lessons with Prettier |
| `pnpm prepare:runtime` | Rebuild the QuickJS WASM and Worker runtime standalone |

Run targeted tests on demand:

```sh
# Verify all lessons in the coding-agent course only
COURSE=coding-agent pnpm exec tsx --test tests/lessons.test.ts

# Verify dictionaries, lesson translation structure, and locale negotiation for all 20 languages
pnpm exec tsx --test tests/i18n.test.ts
```

---

## Tech Stack

| Category | Choice |
| --- | --- |
| Framework & Routing | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`, `proxy.ts`), React 19 |
| Internationalization | `next-intl` v4 (20-locale routing, on-demand message loading, RTL support) |
| Styling & Components | Tailwind CSS v4 (`@tailwindcss/turbopack`), Base UI + shadcn components, Lucide icons, `react-resizable-panels` |
| Sandbox & Execution | `quickjs-emscripten` (Web Worker WASM), `ts-blank-space`, Zod v4, Prettier, `diff` |
| Testing & Build | Node.js built-in test runner (`tsx --test`), esbuild, TypeScript 5, ESLint 9 |

---

## Project Structure

```text
.
├── src/
│   ├── proxy.ts                      # Next.js 16 Proxy (next-intl locale negotiation & legacy redirects)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (site)/               # Homepage & course landing pages (standalone root layout)
│   │   │   └── (app)/                # Course catalog & lesson workspace (Tailwind + shadcn root layout)
│   │   ├── global-not-found.tsx      # Global 404 fallback page
│   │   └── globals.css               # Semantic design tokens & light/dark theme
│   ├── components/
│   │   ├── ui/                       # Base UI / shadcn primitives
│   │   ├── site/                     # Marketing nav, visual preview cards, and language switcher
│   │   └── lessons/                  # Workspace, editor, trace/project/session panels, real-model settings
│   ├── i18n/
│   │   ├── config.ts                 # Metadata & text direction for all 20 languages
│   │   ├── routing.ts                # next-intl routing config, negotiation, and hreflang generation
│   │   ├── request.ts                # next-intl server request configuration
│   │   ├── messages/<locale>.json    # UI & site dictionaries for all 20 languages
│   │   └── lessons/<locale>.json     # Course/chapter/lesson translation overlays for 19 target languages
│   └── lib/
│       ├── courses.ts                # Site course registry
│       └── lessons/
│           ├── catalog.ts            # Main entry point for lesson data
│           ├── chapters/             # Build an Agent from Scratch chapters 0–8 & electives E1–E8
│           ├── coding/               # Build a Coding Agent from Scratch chapters & virtual repo runtime
│           ├── export/               # Capstone zip generator (mini-agent.ts / runtime.ts / checks.ts)
│           ├── guest-runtime.ts      # Shared sandbox runtime & deterministic mock model
│           ├── real-model.ts         # Browser-direct real-model bridge & SSE parser
│           └── runner.ts / worker.ts # QuickJS WASM sandbox & Web Worker messaging
├── scripts/
│   ├── prepare-runtime.mjs           # Bundles Worker, QuickJS WASM, and sandbox Zod
│   └── format-lessons.mjs            # Batch-formats lesson code
├── tests/                            # Lesson, sandbox, trace, session, real-model, export, and i18n tests
└── docs/                             # Screenshots, agent workflow guides, and Architecture Decision Records (ADRs)
```

---

## Contributing and Adding Courses

- **Editing or adding lessons**:
  1. Lesson content lives in [`src/lib/lessons/chapters/`](src/lib/lessons/chapters) (`build-agent`) and [`src/lib/lessons/coding/`](src/lib/lessons/coding) (`coding-agent`), registered in [`src/lib/lessons/catalog.ts`](src/lib/lessons/catalog.ts) and [`src/lib/courses.ts`](src/lib/courses.ts).
  2. After changing starter or exercise code, run `pnpm format:lessons` to keep code formatting consistent.
  3. Update `src/i18n/lessons/<locale>.json` (or `src/i18n/messages/<locale>.json` for UI copy) accordingly.
- **Pre-submission verification**: Make sure `pnpm test`, `pnpm lint`, `pnpm typecheck`, and `pnpm build` all pass.
- **Conventions**: See [`CONTRIBUTING.md`](CONTRIBUTING.md) for contribution guidelines, [`SECURITY.md`](SECURITY.md) for security notes, [`GLOSSARY.md`](GLOSSARY.md) for terminology, and [`AGENTS.md`](AGENTS.md) for engineering and content standards.

---

## License

This project is open-sourced under the [MIT License](LICENSE). Third-party open-source component and asset attributions are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Documentation and ADRs

- **Product & Design**: [PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)
- **Architecture Decision Records (ADRs)**:
  - [ADR 0001: Local Course Practice](docs/adr/0001-local-course-practice.md)
  - [ADR 0002: In-Browser Course Practice](docs/adr/0002-browser-course-practice.md)
  - [ADR 0003: Transient Model Credentials & Browser-Direct Calls](docs/adr/0003-transient-model-credentials.md)
  - [ADR 0006: Model Decisions & Program Validation](docs/adr/0006-model-decisions-and-program-validation.md)
  - [ADR 0007: Durable Task Checkpoints](docs/adr/0007-durable-task-checkpoints.md)
  - [ADR 0010: Single-File Type-Along Lessons](docs/adr/0010-single-file-type-along-lessons.md)
