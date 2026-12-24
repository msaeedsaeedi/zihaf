---
id: ADR-032
title: "Per-package tooling in TypeScript, run by Turborepo"
status: accepted
---

**Context.** By December 2026 the repository's tooling had grown by accretion.

- Only `apps/web` of five packages had scripts of its own. The root `package.json` did everything. Lint and format took hand-kept path lists of about twenty entries. `build` and `check` chained commands, and `check` ran every check over every package, about two minutes even when one file had changed.
- Tests imported other packages by relative path (`../../../packages/data/src/…`).
- Twenty scripts in `packages/data/scripts` were run by file path. They mixed four jobs: the artefact build, the legacy migration and oracle parity, corpus fetching, and evaluation. The lexicon's own row model lived in `src/legacy/migrate.ts`.
- Fourteen shell and Python scripts sat outside any package:
  - the site build wrapper (`apps/web/build.sh`), in place of Astro's own build;
  - the file budget and its test;
  - the font subsetter (Python fonttools);
  - the commit-message hook;
  - the PDF builds of `docs/` and `paper/`;
  - the oracle runner and validator;
  - the paused opencode review gate;
  - the research phase's one-off Python scripts.

Contributors and agents chained several commands to do one thing, and the scripts sat outside the tools the rest of the code used.

**Decision.** Tooling belongs to a package, is written in TypeScript or is an ecosystem tool, and Turborepo runs it.

- **Workspaces.** `packages/*`, `apps/*`, `tools/*`, `docs` and `research` are all workspaces. Every package with code has `typecheck`, `lint`, `format` and `format:check` scripts, `test` where it has tests (all but `docs`, `research` and `tools/corpus`), and `build` where it builds. Its other jobs are named scripts in its own `package.json`, run with `bun run --cwd <package> <script>`. Examples: `parity:weights` in `tools/oracle`, `fetch` in `tools/corpus`, `schema` in `apps/worker`, `fonts` in `apps/web`, `pdf` in `docs` and `research`.
- **Root.** Root scripts only delegate: `bun run check` is `turbo run typecheck lint format:check format:root:check test lint:data`, and `bun run build` is `turbo run build`. `turbo.json` declares each task's dependencies and inputs, and a package's own `turbo.json` adds what is particular to it: the repository's `data/` and `docs/` for the data package's tests. Turborepo caches results by those inputs.
- **Configuration.** Oxlint and Oxfmt read one shared configuration each and run per package on `.`.
- **Imports.** Packages import each other by name through `exports` (`@zihaf/data/lexicon`).
- **Split by purpose.**
  - `packages/data` keeps the data models, the artefact build, the data lint and evaluation.
  - `tools/oracle` holds the legacy code (dump reader, migration, oracle client), the parity generators, the catalogue export, the broken-set maker, the oracle runner and the validator.
  - `tools/corpus` holds the corpus fetchers.
  - The lexicon's row model moves to `packages/data/src/lexicon/model.ts`, so the data package no longer depends on legacy code.
- **Framework-native builds.**
  - The site is built by `astro build` and served by `astro dev`. An Astro integration (`apps/web/integrations/data-artefacts.ts`) serves the data artefacts in development and, after a build, copies them in and runs the site check. The site check now includes the 400-file budget.
  - The fonts are subset by HarfBuzz through `subset-font`, with no Python.
- **Ecosystem tools for the rest.**
  - Commit messages are checked by commitlint (`commitlint.config.ts`): locally through Lefthook, which `bun install` sets up, and on the PR title in CI.
  - The PDF builds are TypeScript scripts in the `docs` and `research` workspaces that run the same Docker images.
  - `paper/` becomes `research/`, so more papers can follow: one folder per paper under `research/papers/`, with the layout, fonts and bibliography they share in `research/shared/`. `bun run --cwd research pdf <paper>` builds one.
- **Removed.**
  - The opencode review gate, paused since 10 December in favour of the reviewer agent.
  - The research phase's Python scripts. They are kept in git at commit `7f0c65a`, which the evidence files cite. The urdubahr.com runner (`docs/evidence/tools/ub_*.mjs`) stays, because the evaluation protocol uses it.

**Consequences.**
- One command per job, discoverable in the package's `package.json`.
- Packages can be checked alone, and a rerun with nothing changed takes well under a second instead of two minutes.
- Tests run in parallel across packages, so slow tests need real timeouts: the data package's test script raises Bun's per-test limit, and the CLI's setup hook has its own.
- `bun install` now installs Turborepo, commitlint, Lefthook and subset-font as development dependencies. CI installs dependencies on every run, including docs-only ones, because the title check needs commitlint.
- If a task's declared inputs miss a file it reads, the cache could replay a stale result. A new kind of input needs a line in `turbo.json`.
- The cache is local; CI runs everything.
- Generated files from one-off migrations that cannot be rerun (the lexicon migration report, the catalogue anomalies) still name the old script paths in their headers.
- The Astro configuration runs under Node, so modules it imports avoid Bun-only APIs (`@zihaf/data/version` uses `node:fs`).

**Rejected.**
- Bun's `--filter` alone: no cache and no dependency graph.
- Nx: more than this workspace needs.
- Porting the shell scripts to TypeScript one for one while leaving them at the root: the path lists and chains would return.
- Husky for hooks: Lefthook is a single binary with a YAML file and no shell scripts in the repository.

**Amended 24 December 2026.** The site is built by `vite build` and served by `vite` (ADR-043). `data-artefacts.ts` is a Vite plugin with the same work, and the configuration still runs under Node.
