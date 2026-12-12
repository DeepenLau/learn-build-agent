# Security Policy

## Client-Side Execution & API Key Isolation

Agent Lab executes learner code inside a sandboxed QuickJS WebAssembly runtime (`quickjs-emscripten`) running in a Web Worker with memory, stack, and execution-time limits.

When a learner optionally configures a real model endpoint (OpenAI, DeepSeek, or another Responses API-compatible provider):

- Requests are sent directly from the learner's browser to the configured endpoint and never pass through an Agent Lab server.
- API keys are kept outside the QuickJS sandbox and attached only in the Worker host bridge (see [ADR 0003](docs/adr/0003-transient-model-credentials.md)).
- By default, API keys are stored only in `sessionStorage` and cleared when the browser tab closes (opting in to "Remember key on this device" stores it in `localStorage`).
- Only `https://` endpoints are accepted (with `http://` allowed exclusively for `localhost`, `127.0.0.1`, and `[::1]`).

## Reporting a Vulnerability

If you discover a security issue (such as a sandbox escape, XSS vulnerability, or credential leak), please **do not** open a public issue. Instead, report it privately via GitHub Security Advisories on this repository so it can be investigated and patched before disclosure.
