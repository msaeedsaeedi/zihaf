# Toolchain spike (WP-OPS-04)

Run on 6 December 2026, to close OQ-11 and check that the planned toolchain (ADR-017, ADR-018, ADR-021) works together before real code starts. This is a **throwaway** workspace kept as evidence. It is not the start of the real repository layout (WP-OPS-01). The toy matcher in `packages/engine` exists only to give the tools something real to check.

## Run it

```bash
bun install && bun run all
```

`bun run all` runs, in order: the TS7 project build (`tsc -b`), Oxlint (type-aware, warnings fatal), the Oxfmt check, `bun test`, the engine under Node's type stripping, `astro check` and the Astro static build. All pass.

## Versions

| Tool | Version | Notes |
|---|---|---|
| Bun | 1.4.5 | Pinned as a dev dependency and in `packageManager`; a global 1.3 install also works through `node_modules/.bin/bun` |
| TypeScript | 7.0.2 | Native compiler; `tsc -b` over the engine and worker in about 0.6 s cold |
| Oxlint | 1.96.0 + `oxlint-tsgolint` 7.0.2009 | Type-aware rules need the extra `oxlint-tsgolint` package |
| Oxfmt | 0.81.0 | |
| Astro | 7.4.14 with `@astrojs/preact` 6.1.6 | Static output |
| Preact | 11.3.0, `@preact/signals` 2.11.4 | |
| Zod | 4.6.7 | `z.toJSONSchema` built in |
| fast-check | 4.11.0 | |
| Node | 24.20 | Runs the engine sources with no build step |

## Findings

1. **OQ-11: `astro check` refuses TypeScript 7.0.** It stops with "does not currently support TypeScript 7.0. … install TypeScript 6 instead". **What works:** TypeScript 6.0.3 as a dev dependency of `apps/web` only, while the rest of the workspace stays on 7.0.2. Bun installs it nested, `astro check` uses it, and it still catches errors (checked with a planted type error). Astro says `astro check` will be deprecated. Its replacement for TypeScript 7.1+, `@astrojs/ts-content-mapper` (0.2.0), is experimental, and 7.1 is still at release candidate. **Decision:** use TypeScript 6 in `apps/web` for `astro check` until 7.1 ships and the mapper is stable, then revisit.
2. **The ADR-021 type test works and caught a real mismatch on its first run.** Zod's `.optional()` produces `T | undefined`, which conflicts with `exactOptionalPropertyTypes`. **Rule:** engine input types declare optional fields as `field?: T | undefined`.
3. **Type-aware Oxlint needs `oxlint-tsgolint`** next to `oxlint`. It found a real issue: a floating promise from `node:test`.
4. **The property test catches the lattice bug.** A deliberately wrong matcher that merges states by word boundary alone, without the syllable offset, fails within a few dozen random cases (`match.test.ts`). The offset-keyed matcher agrees with the reference matcher on 2,000 cases.
5. **Erasable-syntax TypeScript runs unchanged** in Bun and in Node 24 (`erasableSyntaxOnly`, `.ts` import extensions, `rewriteRelativeImportExtensions` for publishing).
6. **Island JavaScript is small.** The Preact runtime, signals, the Astro client and the island together come to about 10.7 KB gzip.
7. **Not part of this spike, but noticed: the MCP SDK.** The `@modelcontextprotocol/sdk` package is still on 1.x (1.32.2). Version 2 is published as separate packages (`@modelcontextprotocol/server` 2.4.0). Check this at WP-AGT-02.
