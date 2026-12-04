---
id: ADR-021
title: "One operation registry for every channel"
status: accepted
---

**Context.** Scan, islah and metre queries are offered through the worker, HTTP, MCP and the CLI. Four hand-written definitions would drift.

**Decision.** Each operation is defined once: name, input schema (Zod), limits, handler that calls the engine, result type. HTTP routes, MCP tools, CLI commands, worker messages, OpenAPI and JSON Schema are generated from the registry. A type test checks that schema and engine types agree.

**Consequences.** Adding an operation is one change; channels stay identical (QR-07).
