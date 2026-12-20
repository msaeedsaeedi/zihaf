# Architecture overview {#sec-architecture}

## System context

::: {#fig-context}
![](../figures/context.typ)

System context. Dashed boxes are external systems.
:::

## Solution strategy

| Goal | Approach | Where |
|------------------------------|------------------------------------------------------------------------------------------------------|------------------------|
| Correctness | Numbered rule specification; legacy engine as differential oracle; golden and generated corpora; behaviour diff on every PR. | [§@sec-rulefamilies], [Ch. @sec-verification] |
| Refusing what is broken | Metre prior and *not sure* result level; Hindi-metre negative tests; islah against the poem's or a pinned metre. | [§@sec-ranking], [§@sec-islah] |
| Explainability | Rule IDs on every lattice edge; explanations generated from them; islah in poem context. | [§@sec-explanations] |
| Interactive speed | Engine in a Web Worker; zero-parse binary lexicon; all metres matched in one bit-parallel pass; per-line cache. | [§@sec-matcher] |
| Small, fast toolchain | TypeScript 7 native compiler; Bun for install, scripts, tests and CLI; Rust-based lint, format and bundling. | ADR-017, ADR-018 |
| Frugality | One Worker serving a bounded static site and a small API on the free plan; data built in CI; no database for prosody data. | ADR-003, ADR-019, ADR-020 |
| Contributability | One language, one toolchain; data as reviewed text; small optimised kernel, readable shell; each operation defined once; automated gates. | ADR-021, [Ch. @sec-standards] |

## Containers

::: {#fig-containers}
![](../figures/containers.typ)

Containers. Scanning runs entirely on the user's device. One Worker serves the static site and, for `/api` and `/mcp` only, runs its script. Blue arrow: deployment.
:::

| Container | Responsibility | Technology |
|------------------------------|----------------------------------------------------------------------------------------------|--------------------------------|
| Site UI | Taqti, islah and metre pages; editor and keyboard; report form. Pre-rendered; interactive parts are islands. | Astro 7, Preact |
| Engine worker | Runs the engine off the main thread; loads artefacts; caches line results. | Web Worker |
| `@zihaf/engine` | Pure scansion library: normalise, build lattice, match, rank, islah, explain. No I/O; web-standard APIs only, so it runs unchanged in browsers, Workers, Bun and Node. | TypeScript, no dependencies |
| Artefacts | Lexicon, catalogue and model files built from `data/`; content-hashed. | `@zihaf/data` |
| Worker script | Public API, MCP endpoint, report intake, hourly triage job; same engine as the browser, artefacts bundled as data modules. | Hono, MCP SDK v2 |
| D1 | Operational data only: reports and audit log. | Cloudflare D1 (SQLite) |
| Repository and CI | Source of truth for code and data; data pipeline; gates; deploys. | GitHub |
| Oracle harness | Runs the 2015 engine to produce expected results. Never deployed. | Docker, Mono, MySQL 5.6 |

## Technology choices {#sec-tech}

Versions are the current major lines as of December 2026 (basis in document control); exact versions are pinned in the lockfile and updated by a monthly automated pull request.

| Concern | Choice | Why, and what was rejected |
|------------------------|------------------------------------------|------------------------------------------------------------------------------------------|
| Language | TypeScript 7 (native compiler), strictest settings | One language for browser, Worker and tools; the Go-based compiler makes type-checking fast enough to run on every save. Go or Rust to WASM rejected (ADR-002). |
| Toolchain | Bun 1.4: install, workspaces, scripts, tests, CLI runtime | One tool instead of pnpm, Node, tsx and Vitest; runs TypeScript directly, so internal packages need no build step (ADR-017). |
| Lint, format | Oxlint (type-aware through `oxlint-tsgolint`), Oxfmt | Fast Rust tools with one small config each; typescript-eslint does not yet support TypeScript 7. |
| Site | Astro 7 (Vite 8, Rolldown), static output; Preact islands with signals; `astro check` on TypeScript 6 until it supports 7 (OQ-11) | No JavaScript on content pages; island runtime of a few kilobytes instead of React's tens (ADR-018). |
| Hosting | One Cloudflare Worker with static assets | Site, API and MCP deploy and roll back together (ADR-019). |
| API | Hono 5 | Small typed router; runs in Workers and in Bun for tests. |
| MCP | MCP TypeScript SDK v2, spec 2026-07-28 | The protocol is now stateless, matching a stateless Worker. Version 2 ships as split packages (`@modelcontextprotocol/server`); the old `sdk` package is still 1.x. Checked at WP-AGT-02. |
| Validation | Zod 4 at the API boundary | One schema per operation gives input checks, JSON Schema, OpenAPI and MCP tool schemas (ADR-021). The engine itself stays dependency-free. |
| Operational data | Cloudflare D1 | Free tier sufficient; SQL migrations in the repo; plain prepared statements, no ORM. |
| Bot protection | Turnstile, rate limiting | No puzzles; free. |
| Testing | `bun test` with fast-check; Playwright with axe planned, not built yet (#112) | One unit runner; real browsers only for end-to-end, accessibility and cross-runtime runs. |
| Benchmarks | The suite in `@zihaf/data` on Bun; headless Chrome over the DevTools protocol | Work counters and times in one run (ADR-028); interactive measures with no automation library ([Ch. @sec-verification]). |
| Oracle | Docker, Mono, MySQL 5.6 | Reproduces the legacy engine and its collation (ADR-010). |

## Code structure {#sec-repo}

One Bun workspace with five packages and a tools folder. Fewer packages mean fewer manifests, builds and release steps; the benchmark suite lives with the data models, because it runs the engine on the corpora. `docs` and `research` are workspaces too (ADR-032).

::: {#fig-packages}
![](../figures/packages.typ)

Packages and allowed dependencies; arrows point from user to dependency. Dashed from `apps/web`: applications load artefacts from `@zihaf/data`.
:::

Dependency rules. `bun run check` enforces them through `lint:deps` (the package `tools/deps`, `bun run --cwd tools/deps lint:deps`). The check reads the manifests of every workspace and every import in its TypeScript, JavaScript and Astro files, and fails on an edge the rules below do not allow. It also fails on a workspace that is not classified in the table in `tools/deps/src/rules.ts`, so a new package is classified when it is added. Each rule the check covers (1 to 4 and 6) has a test in `tools/deps/test/`. The check does not follow globals or values computed at run time, does not run the code, and does not read a type-only import that is not the first thing on its line. Packages import each other by name, never by relative path (AGENTS.md).

1. The engine depends on nothing: no runtime packages, no I/O, no globals beyond web-standard APIs (globals are not checked). Inside it, the readable *shell* may use the optimised *kernel*, never the reverse: the check fails on a kernel file that imports a file outside the kernel. The engine's tests may import `bun:test`, `fast-check` and `node:` modules.
2. The build scripts in `@zihaf/data` reuse the engine's shell, so keys are normalised and weights computed by the same code that reads them. `@zihaf/data` depends on the engine and on nothing else.
3. Applications (`web`, `worker`, `cli`) depend on the engine and data, never on each other. One exception is named: a test in `apps/web` may import `@zihaf/worker/report` (a devDependency), to check the form's payload against the Worker's own schema. Runtime code may not.
4. Nothing depends on `tools/*` or `apps/*`, and tools depend on the engine and data only. The original C\# code is not vendored: the oracle image fetches it from upstream at the pinned commit (`058fcd6`), so the repository holds no Aruuz source (`NOTICE`).
   Shared code that a tool and an application both need goes in a package they may use, as the DevTools client did: it is `@zihaf/data/cdp`, used by `apps/web` (performance runs) and `tools/review` (print).
5. Sources use only erasable TypeScript syntax, so Bun and Node run them without a build. Published packages are compiled once to ESM with declarations.
6. `research` depends on `@zihaf/docs` only, for its Docker helper (`docs/docker`). `docs` depends on nothing.
