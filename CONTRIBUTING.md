# Contributing to Agent Lab

Thanks for your interest in contributing to Agent Lab!

## Prerequisites

- **Node.js** `>= 22.13.0`
- **pnpm** `11.7.0`

## Local Setup

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:4000](http://localhost:4000) to preview the site locally.

## Guidelines

- **Terminology**: Follow [`GLOSSARY.md`](GLOSSARY.md) for consistent course terminology.
- **Course content**:
  - Course 1 (`build-agent`) lessons live in `src/lib/lessons/chapters/`.
  - Course 2 (`coding-agent`) lessons and `shop` virtual project runtime live in `src/lib/lessons/coding/`.
  - Course 3 (`agent-harness`) lessons, `billing` virtual project, and harness runtime live in `src/lib/lessons/harness/`.
  - After editing starter or practice code, run `pnpm format:lessons` so Prettier formatting matches test assertions.
- **Translations (6 languages)**:
  - UI dictionaries live in `src/i18n/messages/<locale>.json`.
  - Course, chapter, lesson, and code-comment overlays live in `src/i18n/lessons/<locale>.json`.
  - Runtime & starter/check string packs live in `src/i18n/runtime/<locale>.json`.
  - Run `pnpm exec tsx --test tests/i18n.test.ts` to validate key parity, placeholder tokens, HTML tag balance, code-comment coverage, and runtime packs across all 6 locales.
- **Commits**: Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, etc.).

## Before Opening a Pull Request

Run the full verification gate locally and ensure it passes cleanly:

```sh
pnpm verify
```

For UI changes, also run the narrow-viewport browser smoke check on affected routes:

```sh
pnpm smoke:ui -- /zh-CN/courses/agent-harness /en/learn/agent-harness/load-skill
```
