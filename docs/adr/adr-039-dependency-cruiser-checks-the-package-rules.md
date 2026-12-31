---
id: ADR-039
title: "dependency-cruiser checks the package rules"
status: accepted
---

**Context.** [§@sec-repo] lists which package may depend on which and said CI enforced it. Nothing did, and two imports broke the rules (#192). The check has to read imports of every form, the dependencies in each `package.json`, and the imports in Astro files.

**Decision.** dependency-cruiser checks the imports in TypeScript and JavaScript. It does not read Astro files, and does not check what a manifest declares, so a script in `tools/deps` checks those two and that every workspace is classified. Both take their rules from one table, `tools/deps/src/rules.ts`. They run as `lint:deps` in `bun run check`.

dependency-cruiser runs in Node, 22.18 or later. This is an exception to ADR-017. It reads TypeScript through the API of TypeScript 7.1, and with that version it did not finish under Bun 1.4.5 (tried 20 December 2026: stopped after six minutes; in Node it takes about a second). The rest of the toolchain stays on Bun.

**Consequences.** Resolving imports, type-only ones included, is left to a maintained tool. A contributor needs Node as well as Bun; `astro check` already names Node as its interpreter. The check is not cached, because it reads every package. When dependency-cruiser finishes under Bun, the exception goes.

**Approved.** By the maintainer, 20 December 2026.

**Rejected.** A checker of our own for everything: it needs no new dependency, but the version written first missed some type-only imports. Oxlint's `no-restricted-imports`: the rules would sit in two places, and the manifests would still need a script. dependency-cruiser with swc as its parser: it works under Bun, at the price of a second TypeScript parser.

**Amended 24 December 2026.** The site has no Astro files any more (ADR-043), so the script in `tools/deps` reads the manifests only.
