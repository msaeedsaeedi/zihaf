---
id: ADR-052
title: "Public and internal commands and entry points"
status: accepted
---

**Context.** Preparing the npm packages (WP-OPS-06) gave two names two meanings each. The `zihaf` command looked for the repository's scripts when it started, and had more commands and another help text where it found them. `@zihaf/engine` was 13 names on npm and more than 140 in the workspace, from two files, so code that worked here could fail for a user. What a package is stood in a second list in the release tool, apart from its `package.json`. Published names are hard to change later.

**Decision.** The maintainer decided, on 31 December 2026: one command for users and one for the repository.

- `zihaf` (`apps/cli`, published) scans, diagnoses, lists metres and prints versions. It behaves the same everywhere.
- `zihaf-dev` (`tools/dev`, never published) builds the data, lints it, compares behaviour and runs the benchmarks. One table maps each command to scripts of `packages/data`.
- `@zihaf/engine` is the public API, in the workspace and on npm. `@zihaf/engine/internal` is every part of the engine, for the data build, evaluation, tools, site and tests. It is not published, and what is published may not import it (§5 rule 5, checked by `lint:deps`).
- A package's description, keywords, entry point and command are in its own `package.json`. The release tool reads them, and publishes the entry point `.` only.

**Consequences.** An import says whether it relies on the public API. A new public name is a change to `packages/engine/src/index.ts`, and a test holds the published names to a list. `bun run zihaf bench`, `diff`, `lint` and `build-data` no longer exist; the same words after `zihaf-dev` do the same. When artefacts are missing, `zihaf` no longer says how to build them, since a user cannot; the readme does.

**Rejected.** Hiding the repository's commands in the published build: one command would still have two behaviours, and only a test of the package would see the second. The package scripts alone, with no `zihaf-dev`: the jobs are used by hand and in CI, and one command with a help text is easier to find.
