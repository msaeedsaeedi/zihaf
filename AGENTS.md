# AGENTS.md

Instructions for AI coding agents working in this repository. People read [CONTRIBUTING.md](CONTRIBUTING.md); everything there applies to agents too. This file states the non-negotiables (architecture document §12, "AI-assisted contributions").

## What Zihaf is

An engine and site for Urdu taqti' (metrical scansion) and islah, rebuilt from the 2015 Aruuz engine. The architecture document in [`docs/`](docs/) is the source of truth; [`docs/prosody/rules.md`](docs/prosody/rules.md) is the normative source for engine behaviour.

## Setup and checks

```bash
bun install && bun run check
```

`bun run check` runs, through Turborepo, each package's type check, Oxlint, Oxfmt check and tests, and the data lint (`bun run lint:data`). Unchanged packages are replayed from the cache. CI runs the same through the required `ci` check. Run `bun run format` to format.

Tooling is per package (ADR-032). Every package has `typecheck`, `lint`, `format`, `format:check` and `test` scripts, and `build` where it builds something. Its other jobs are named scripts in its own `package.json`: list them with `bun run --cwd <package>`, and run one with `bun run --cwd <package> <script>`. Do not add path lists or command chains to the root `package.json`; give the package a script and, if Turborepo should run it, a task in `turbo.json`. Packages import each other by name (`@zihaf/data/lexicon`), never by relative path. The legacy oracle (`tools/oracle/`, needs Docker) is the executable definition of parity; see its README.

| Path | What |
|---|---|
| `packages/engine` | The engine: text stage, weights, matcher kernel. No dependencies. |
| `packages/data` | Data tools: legacy migration, catalogue export, lint. |
| `apps/web`, `apps/worker` | The Astro site (Preact islands, ADR-018; its `typecheck` runs `astro check` with the package's own TypeScript 6) and the Worker: its configuration, the operation registry's Zod schemas (ADR-021) and the JSON Schema generator (`schema`); `bun run build`. |
| `apps/cli` | The `zihaf` command (INT-08): `bun run zihaf scan poem.txt`; reads the artefacts `zihaf build-data` writes. |
| `data/` | Lexicon, metre catalogue and corpora (TSV), committed and linted. |
| `docs/` | Architecture document (Markdown → PDF), ADRs, rule specification, evidence. |
| `paper/` | Research paper draft (LaTeX → PDF, `paper/build.sh`, WP-RES-04); results only from `docs/evidence/`. |
| `tools/oracle` | The 2015 engine run unchanged, for parity. |
| `tools/ci`, `tools/review` | CI helpers (file budget) and the opencode review gate. |

## Non-negotiables

1. **Cite or add a rule for any behaviour change.** A change that alters results names its rule ID (`R-…`) from `docs/prosody/rules.md`, or adds or changes the entry in the same pull request. Tests for a rule carry its ID in their name.
2. **Write the failing test first.** A bug fix starts with a test or golden line that fails without the fix. Tests must be able to fail: cover rejecting and error paths, boundaries and malformed input, and compare against an independent source (the oracle, a reference implementation, exact values) rather than restating the code. Do not write tests that pass by construction.
3. **Never edit built artefacts or oracle output by hand.** Not every generated file says so in its header; these are generated. Change the generator and run it again:

   | Files | Written by |
   |---|---|
   | `data/lexicon/migration/` (except `legacy-weights.tsv` and `legacy-readings.tsv`) | `packages/data/scripts/migrate-legacy.ts` |
   | `data/lexicon/migration/legacy-weights.tsv`, `packages/engine/test/fixtures/weights-*.tsv`, `docs/evidence/weights-parity.md` | `packages/data/scripts/weights-parity.ts` (oracle) |
   | `packages/engine/test/fixtures/crossword.jsonl` | `packages/data/scripts/crossword-parity.ts` (oracle) |
   | `packages/engine/test/fixtures/metre.jsonl` | `packages/data/scripts/metre-parity.ts` (oracle) |
   | `packages/data/test/fixtures/scan.jsonl` | `packages/data/scripts/scan-parity.ts` (oracle) |
   | `packages/engine/schema/zihaf.schema.json` | `apps/worker/scripts/build-schema.ts` (`bun run --cwd apps/worker schema`) |
   | `packages/data/test/fixtures/lookup-time.jsonl` | `packages/data/scripts/lookup-time-parity.ts` (oracle) |
   | `data/lexicon/migration/legacy-readings.tsv` | `packages/data/scripts/lexicon-parity.ts` (oracle) |
   | `docs/evidence/generated-corpora.md` | `packages/data/scripts/generated-corpora.ts --report` |
   | `packages/engine/src/api/learned-costs.ts`, `docs/evidence/cost-learning.md` | `packages/data/scripts/learn-costs.ts` (`--report` for the evidence file) |
   | `docs/evidence/benchmark.md` | `packages/data/scripts/bench.ts --report` (`bun run zihaf bench --report`) |
   | `docs/evidence/lexicon-artefact.md`, `packages/data/dist/` | `packages/data/scripts/build-lexicon.ts` (`--report` for the evidence file) and `build-catalogue.ts` |
   | `data/lexicon/lint-baseline.tsv` | `bun packages/data/scripts/lint-data.ts --write-baseline`, only with a reviewer's agreement |
   | `docs/evidence/oracle-validation.md` | `tools/oracle/validate.py`, which prints only the generated part: copy the committed hand-written section back in by hand |
   | `packages/engine/test/fixtures/parity-oracle.json` | the oracle, mode `fuzzy 99` (see the test that reads it) |
   | `docs/build/` | `docs/build.sh` |
   | `paper/build/` | `paper/build.sh` |
   | `apps/web/dist/` | `apps/web/build.sh` (`bun run build`) |
   | `apps/web/src/fonts/` | `tools/fonts/subset.sh` (needs fonttools; not run in CI) |
   | `data/corpus/` (except `broken.tsv`, `pritchett-ghalib.tsv`, `corrections.tsv`, `review/` and `README.md`) | `packages/data/scripts/fetch-corpus.ts`, which applies `corrections.tsv` |
   | `data/corpus/pritchett-ghalib.tsv` | `packages/data/scripts/fetch-pritchett.ts` |
   | `data/corpus/broken.tsv` (except its `checked` column) | `packages/data/scripts/broken-corpus.ts` (oracle) |

   The lexicon (`data/lexicon/u*.tsv`) and the catalogue (`data/catalogue/`) are the source now: change them by reviewed pull request, not by rerunning the legacy migration or export.
4. **Run the checks before opening a pull request:** `bun run check`; for a change to the engine or data, the behaviour diff (`bun run zihaf diff`, WP-QA-01), whose changed results a reviewer acknowledges. Data changes keep `bun run lint:data` free of errors; do not add lint baseline entries without a reviewer's agreement.
5. **Model output is never a prosody fact (C-08).** It does not become a rule, lexicon entry, golden line, metre or expert answer without a cited source or the prosody expert's review. Do not guess word origins, weights or metre names.
6. **A human is the author of record.** You prepare changes; a person reviews, signs off and merges them.
7. **Give deferred work an owner.** Before writing `Closes #…`, check every acceptance criterion of the issue against the change; if one is not met, write `Refs #…` and say what is left. Anything put off ("later", "not built yet") gets an open issue or work package, named where it is written, in the docs, a rule entry, the PR or a question to a person; file the issue before merging. Do not describe work as planned unless an issue or work package covers it (CONTRIBUTING.md, "Deferred work").
8. **Keep private data out.** Never commit the legacy dump, oracle output for the private `inputdata` lines (C-05), secrets, or personal data.

## Conventions

- Conventional Commits for commits and PR titles (`feat(engine): …`), lower case, imperative, no full stop; IDs in a `Refs:` footer (`Refs: WP-ENG-03, R-WGT-010`). See CONTRIBUTING.md, "Commits".
- Trunk-based: branch from `main` (`feat/…`, `fix/…`, `docs/…`, `data/…`), one concern per pull request, squash-merged. Link the issue with `Closes #…` and fill in the pull request template.
- TypeScript: strictest settings, erasable syntax only (no enums, namespaces or parameter properties), no `any`, no default exports. SPDX licence header in every source file. Shell scripts are POSIX `sh` (CI parses them with `sh -n`).
- Comments explain why and cite rule IDs and legacy `file:line`; they do not restate the code.
- If behaviour or design changes, update the affected part of `docs/` in the same pull request; a design change needs an ADR.
- Write plainly: short sentences, no marketing language, no unverified claims about other tools.
