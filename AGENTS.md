# AGENTS.md

Instructions for AI coding agents working in this repository. People read [CONTRIBUTING.md](CONTRIBUTING.md); everything there applies to agents too. This file states the non-negotiables (architecture document §12, "AI-assisted contributions").

## What Zihaf is

An engine and site for Urdu taqti' (metrical scansion) and islah, rebuilt from the 2015 Aruuz engine. The architecture document in [`docs/`](docs/) is the source of truth; [`docs/prosody/rules.md`](docs/prosody/rules.md) is the normative source for engine behaviour.

## Setup and checks

```bash
bun install && bun run check
```

`bun run check` runs, through Turborepo, each package's type check, Oxlint, Oxfmt check and tests, the data lint (`bun run lint:data`) and the dependency rules between packages (`bun run lint:deps`, which needs Node 22.18 or later). Unchanged packages are replayed from the cache. CI runs the same through the required `ci` check. Run `bun run format` to format.

Tooling is per package (ADR-032). Every package has `typecheck`, `lint`, `format` and `format:check` scripts, `test` where it has tests (all but `docs`, `research` and `tools/corpus`), and `build` where it builds something. Its other jobs are named scripts in its own `package.json`: list them with `bun run --cwd <package>`, and run one with `bun run --cwd <package> <script>`. Do not add path lists or command chains to the root `package.json`; give the package a script and, if Turborepo should run it, a task in `turbo.json`. Packages import each other by name (`@zihaf/data/lexicon`), never by relative path. The legacy oracle (`tools/oracle/`, needs Docker) is the executable definition of parity; see its README.

| Path | What |
|---|---|
| `packages/engine` | The engine: text stage, weights, matcher kernel. No dependencies. `@zihaf/engine` is its public API, the same here and on npm; `@zihaf/engine/internal` is every part of it, for this repository only (ADR-052). |
| `packages/data` | Data models (lexicon, catalogue, corpus), the artefact build, the data lint and evaluation (bench, diff, cost learning). |
| `apps/web`, `apps/worker` | The site (React, static pages built by Vite, ADR-043) and the Worker: its configuration, the operation registry's Zod schemas (ADR-021) and the JSON Schema generator (`schema`); `bun run build`. |
| `apps/cli` | The `zihaf` command (INT-08): `bun run zihaf scan poem.txt`; reads the artefacts `zihaf-dev build-data` writes. |
| `data/` | Lexicon, metre catalogue and corpora (TSV), committed and linted. |
| `docs/` | Architecture document (Markdown → PDF), ADRs, rule specification, evidence. |
| `research/` | Research papers (LaTeX → PDF), one folder each under `papers/`, sharing layout, fonts and bibliography in `shared/`: `bun run --cwd research pdf <paper>`. The first is `zihaf-engine` (WP-RES-04). Results only from `docs/evidence/`. |
| `tools/oracle` | The 2015 engine run unchanged in Docker (`bun run --cwd tools/oracle run <mode>`), the legacy migration and the oracle parity generators. |
| `tools/corpus` | Fetches the corpora from their pinned sources and checks the text against Pritchett's. |
| `tools/review` | Review sheets for a prosody expert (ADR-029; not sent since ADR-036): a PDF per batch, built with headless Chrome (`bun run --cwd tools/review sheets`), and the reader for returned sheets (`fields`). |
| `tools/dev` | The `zihaf-dev` command (ADR-052), for work in this repository: `bun run zihaf-dev build-data`, `lint`, `diff`, `bench`. Never published. |
| `tools/deps` | Checks the dependency rules between packages (architecture §5): `bun run lint:deps`, part of `bun run check`. The rules are the table in `src/rules.ts`; change them there and in §5 together. Built on dependency-cruiser (ADR-039). |
| `tools/release` | Makes the folders published to npm (`@zihaf/engine`, `@zihaf/data`, `@zihaf/cli`): `bun run --cwd tools/release pack`. Its test installs them in an empty folder and scans in Node and Bun. The workspace's own manifests stay private. `set-version` sets the version they share; the workflow `release` stages them on npm from a tag (ADR-053, docs ch. 9). |
| `docs/`, `research/` | Also workspaces, with a `pdf` script each. |

## Non-negotiables

1. **Cite or add a rule for any behaviour change.** A change that alters results names its rule ID (`R-…`) from `docs/prosody/rules.md`, or adds or changes the entry in the same pull request. Tests for a rule carry its ID in their name.
2. **Write the failing test first.** A bug fix starts with a test or golden line that fails without the fix. Tests must be able to fail: cover rejecting and error paths, boundaries and malformed input, and compare against an independent source (the oracle, a reference implementation, exact values) rather than restating the code. Do not write tests that pass by construction.
3. **Never edit built artefacts or oracle output by hand.** Not every generated file says so in its header; these are generated. Change the generator and run it again:

   | Files | Written by |
   |---|---|
   | `data/lexicon/migration/` (except `legacy-weights.tsv` and `legacy-readings.tsv`) | `bun run --cwd tools/oracle migrate:lexicon` (do not rerun: the lexicon is the source now) |
   | `data/lexicon/migration/legacy-weights.tsv`, `packages/engine/test/fixtures/weights-*.tsv`, `docs/evidence/weights-parity.md` | `bun run --cwd tools/oracle parity:weights` (oracle) |
   | `packages/engine/test/fixtures/crossword.jsonl` | `bun run --cwd tools/oracle parity:crossword` (oracle) |
   | `packages/engine/test/fixtures/metre.jsonl` | `bun run --cwd tools/oracle parity:metre` (oracle) |
   | `apps/web/test/fixtures/keyboard-legacy.json` | `bun run --cwd tools/oracle parity:keyboard` (legacy `keyboard.js`, pinned and SHA-checked) |
   | `packages/data/test/fixtures/scan.jsonl` | `bun run --cwd tools/oracle parity:scan` (oracle) |
   | `packages/engine/schema/` | `bun run --cwd apps/worker schema` |
   | `packages/data/test/fixtures/lookup-time.jsonl` | `bun run --cwd tools/oracle parity:lookup-time` (oracle) |
   | `data/lexicon/migration/legacy-readings.tsv` | `bun run --cwd tools/oracle parity:lexicon` (oracle) |
   | `docs/evidence/generated-corpora.md` | `bun run --cwd packages/data report:generated` |
   | `packages/engine/src/api/learned-costs.ts`, `docs/evidence/cost-learning.md` | `bun run --cwd packages/data learn:costs` (`--report` for the evidence file) |
   | `docs/evidence/benchmark.md`, `docs/evidence/benchmark-ghalib-misses.tsv` | `bun run zihaf-dev bench --report` |
   | `docs/evidence/browser-performance.md` | `bun run --cwd apps/web perf --report` (after `bun run build`; needs Chrome) |
   | `docs/evidence/ui-measures.md` | `bun run --cwd apps/web ui --report` (after `bun run build`; needs Chrome) |
   | `docs/evidence/lexicon-artefact.md`, `packages/data/dist/` | `bun run build` (`bun run --cwd packages/data report:lexicon` for the evidence file) |
   | `docs/evidence/golden-pilot-scan.md` | `bun run --cwd packages/data report:golden-pilot` |
   | `docs/evidence/typed-heh.md` | `bun run --cwd packages/data report:typed-heh` |
   | `docs/evidence/unknown-words.md` | `bun run --cwd packages/data report:g2p` |
   | `data/lexicon/lint-baseline.tsv` | `bun run --cwd packages/data lint:data --write-baseline`, only with a reviewer's agreement |
   | `docs/evidence/oracle-validation.md` | `bun run --cwd tools/oracle validate`, which prints only the generated part: copy the committed hand-written section back in by hand |
   | `packages/engine/test/fixtures/parity-oracle.json` | the oracle, `bun run --cwd tools/oracle run fuzzy 99` (see the test that reads it) |
   | `docs/build/` | `bun run --cwd docs pdf` |
   | `research/papers/*/build/` | `bun run --cwd research pdf <paper>` |
   | `apps/web/public/help/`, `apps/web/src/pages/help-shots.json` | `bun run --cwd apps/web shots` (after `bun run build`; needs Chrome; not run in CI): again when the writing page changes its look |
   | `docs/images/write-light.png`, `write-dark.png` | `bun run --cwd apps/web readme-shots` (after `bun run build`; needs Chrome; not run in CI): again when the writing page changes its look |
   | `apps/web/public/share.png`, `icon-96.png`, `apple-touch-icon.png` | `bun run --cwd apps/web images` (needs Chrome; not run in CI): again when the name, the fonts or the colours change |
   | `apps/web/dist/` | `bun run build` (Vite, with the plugins in `apps/web/integrations/`) |
   | `apps/web/src/fonts/` | `bun run --cwd apps/web fonts` (not run in CI) |
   | `data/corpus/` (except `broken.tsv`, `golden-pilot.tsv`, `golden.tsv`, `pritchett-ghalib.tsv`, `corrections.tsv`, `regression.tsv`, `review/` and `README.md`) | `bun run --cwd tools/corpus fetch`, which applies `corrections.tsv` |
   | `data/corpus/pritchett-ghalib.tsv` | `bun run --cwd tools/corpus fetch:pritchett` |
   | `docs/evidence/free-verse.md` | `bun run --cwd tools/corpus report:free-verse --report` (fetches pinned Wikisource pages once) |
   | `data/corpus/broken.tsv` (except its `checked` column) | `bun run --cwd tools/oracle broken-corpus` (oracle) |
   | `tools/review/batches/` | `bun run --cwd tools/review sheets` (needs Chrome); rebuild a batch's list only before it is sent, since returned answers are read against it |

   The lexicon (`data/lexicon/u*.tsv`) and the catalogue (`data/catalogue/`) are the source now: change them by reviewed pull request, not by rerunning the legacy migration or export.
4. **Run the checks before opening a pull request:** `bun run check`; for a change to the engine or data, the behaviour diff (`bun run zihaf-dev diff`, WP-QA-01), whose changed results a reviewer acknowledges. Data changes keep `bun run lint:data` free of errors; do not add lint baseline entries without a reviewer's agreement.
5. **Model output is never a prosody fact (C-08).** It does not become a rule, lexicon entry, golden line, metre or answer to a prosody question without a cited published source that someone has opened (ADR-036). Do not guess word origins, weights or metre names.
6. **A human is the author of record.** You prepare changes; a person reviews, signs off and merges them.
7. **Give deferred work an owner.** Before writing `Closes #…`, check every acceptance criterion of the issue against the change; if one is not met, write `Refs #…` and say what is left. Anything put off ("later", "not built yet") gets an open issue or work package, named where it is written, in the docs, a rule entry, the PR or a question to a person; file the issue before merging. Do not describe work as planned unless an issue or work package covers it (CONTRIBUTING.md, "Deferred work").
8. **Keep private data out.** Never commit the legacy dump, oracle output for the private `inputdata` lines (C-05), secrets, or personal data.

## Conventions

- Conventional Commits for commits and PR titles (`feat(engine): …`), lower case, imperative, no full stop; IDs in a `Refs:` footer (`Refs: WP-ENG-03, R-WGT-010`). See CONTRIBUTING.md, "Commits".
- Trunk-based: branch from `main` (`feat/…`, `fix/…`, `docs/…`, `data/…`), one concern per pull request, squash-merged. Link the issue with `Closes #…` and fill in the pull request template.
- TypeScript: strictest settings, erasable syntax only (no enums, namespaces or parameter properties), no `any`, no default exports. SPDX licence header in every source file. Shell scripts are POSIX `sh` (CI parses them with `sh -n`).
- Comments explain why and cite rule IDs and legacy `file:line`; they do not restate the code.
- If behaviour or design changes, update the affected part of `docs/` in the same pull request; a design change needs an ADR.
- Do not add a row to the revision history in `docs/index.md` or change the version in `docs/meta/document.yml`, unless the pull request is a release or milestone (docs/README.md, "Writing rules"). Put the summary in the pull request description.
- After merging `main` into a branch, check that a new ADR, rule or reference number is still free (`bun run --cwd packages/data test docs-ids`); if not, renumber yours.
- Write plainly: short sentences, no marketing language, no unverified claims about other tools.
