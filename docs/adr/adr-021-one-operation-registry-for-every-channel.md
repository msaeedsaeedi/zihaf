---
id: ADR-021
title: "One operation registry for every channel"
status: accepted
---

**Context.** Scan, islah and metre queries are offered through the worker, HTTP, MCP and the CLI. Four hand-written definitions would drift.

**Decision.** Each operation is defined once: name, input schema (Zod), limits, handler that calls the engine, result type. HTTP routes, MCP tools, CLI commands, worker messages, OpenAPI and JSON Schema are generated from the registry. A type test checks that schema and engine types agree.

**Consequences.** Adding an operation is one change; channels stay identical (QR-07).

**Amended 6 December 2026: package boundary.** The engine has no dependencies (rule 1 in [§@sec-repo]), so the registry has two layers. The engine owns the *operation table* as plain data: name, handler, result type, default settings and each channel's ceilings. The Zod schemas live in `apps/worker`, the one place that validates untrusted input; OpenAPI, the MCP tool schemas and the published JSON Schema are generated from them at build time by a script in `tools/`, and the JSON Schema ships as a data file in `@zihaf/engine`. The web worker and the CLI call the operation table with typed values and check ceilings from it. A type test checks that every Zod schema matches the engine's types. Approved by the maintainer, 6 December 2026.

**Amended 11 December 2026.** By ADR-032: the script that generates the JSON Schema is `apps/worker/scripts/build-schema.ts` (`bun run --cwd apps/worker schema`), not one in `tools/`.
