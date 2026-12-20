---
id: ADR-017
title: "Bun as the single development toolchain"
status: accepted
---

**Context.** The previous plan used pnpm, Node, a TypeScript runner, Vitest, ESLint and Prettier: six tools with their own configuration and start-up cost. Production runs in browsers and in Cloudflare's runtime, never in Node.

**Decision.** Bun for install, workspaces, scripts, unit and property tests, benchmarks, the data build and the CLI runtime. Production runtimes are unchanged. The engine uses only web-standard APIs, so it also runs in Node; published packages are plain ESM with declarations.

**Consequences.** One tool and one lockfile; TypeScript runs without a build step; fast installs and test start-up. The Worker is tested in-process through Hono under Bun and end to end against its preview deployment, since Cloudflare's Vitest pool is not used.

**Rejected.** pnpm with Node and Vitest (more tools); Deno (second package ecosystem and publishing path).

**Amended 20 December 2026.** One exception: the dependency check runs in Node (ADR-039).
