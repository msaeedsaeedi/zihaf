---
id: ADR-032
title: "Per-package tooling, run by Turborepo"
status: accepted
---

**Context.** By December 2026 the workspace had five packages, but only `apps/web` had scripts of its own. The root `package.json` did everything:

- Lint and format took hand-kept path lists of about twenty entries, edited each time a package gained a folder.
- `build` chained three commands.
- `check` ran every check over every package, about two minutes even when one file had changed.
- Tests imported other packages by relative path (`../../../packages/data/src/…`).
- The twenty data scripts in `packages/data/scripts` were run by path, so finding one meant reading the folder.
- The JSON Schema generator lived in `tools/schema`, away from the Zod schemas it reads.

Contributors and agents ran chains of commands to do one thing.

**Decision.** Each package owns its tooling, and Turborepo runs it.

- Every package has the same task names: `typecheck`, `lint`, `format`, `format:check`, `test`, and `build` where it builds something. Its other jobs are named scripts in its own `package.json`, such as `parity:weights` in `packages/data` or `schema` in `apps/worker`. Run one with `bun run --cwd <package> <script>`.
- Root scripts only delegate. `bun run check` is `turbo run typecheck lint format:check format:root:check test lint:data`; `bun run build` is `turbo run build`.
- `turbo.json` declares each task's dependencies and inputs. A package's own `turbo.json` adds what is particular to it, such as the repository's `data/` and `docs/` for the data package's tests. Turborepo caches results, so a task whose inputs did not change is replayed, and a change to the engine reruns the tasks of the packages that depend on it.
- Oxlint and Oxfmt read one shared configuration each (`.oxlintrc.json`, `.oxfmtrc.json`) and are run per package on `.`, so a new folder needs no edit at the root.
- Packages import each other by name through `exports` (`@zihaf/data/lexicon`), never by relative path.

**Consequences.**
- One command per job.
- Packages can be checked alone.
- A rerun with nothing changed takes well under a second instead of two minutes.
- Tests run in parallel across packages, so slow tests need real timeouts. The data package's test script raises Bun's per-test limit, and the CLI's setup hook has its own limit.
- Turborepo is one more development dependency, pinned like the others.
- The cache is local; CI runs everything, as before.
- If a task's declared inputs miss a file it reads, the cache could replay a stale result. The data package's `turbo.json` lists `data/` and `docs/`; a new kind of input needs a line there.

**Rejected.**
- Bun's `--filter` alone: no cache and no dependency graph, so every check still runs everything.
- Nx: more than this workspace needs.
- Keeping the root scripts and only tidying them: the path lists and chains would come back with the next package.
