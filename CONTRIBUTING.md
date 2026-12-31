# Contributing to Zihaf

Thanks for helping. The architecture document in [`docs/`](docs/) is the source of truth. If a change alters behaviour or design, update the affected section in the same pull request.

## Quick start

```bash
git clone https://github.com/msaeedsaeedi/zihaf.git && cd zihaf
```

`bun install` installs the commit-message hook (Lefthook runs commitlint on every commit).

Then branch, commit, push and open a pull request:

```bash
git switch -c fix/short-description
```

For code, install [Bun](https://bun.sh) 1.4 and [Node](https://nodejs.org) 22.18 or later (one check runs in Node, ADR-039), and run `bun install && bun run check` before you push.

Using an AI coding agent? Point it at [`AGENTS.md`](AGENTS.md); its rules apply to your pull request whoever wrote the code.

Your editor picks up formatting from [`.editorconfig`](.editorconfig) (UTF-8, LF, 2 spaces, final newline). Most editors support it natively or with a plugin.

## Repository layout

| Path | Contents |
|---|---|
| [`packages/engine/`](packages/engine/) | The engine (`@zihaf/engine`): text, weights, metre matching, ranking, poems and islah. It has no dependencies |
| [`packages/data/`](packages/data/) | Data models, the artefact build, the data lint and evaluation (`@zihaf/data`) |
| [`data/`](data/) | The lexicon, the metre catalogue and the corpora |
| [`apps/`](apps/) | The site (`web`), the Worker that serves it and takes reports (`worker`) and the `zihaf` command (`cli`) |
| [`docs/`](docs/) | The architecture document, the decisions (ADRs) and the prosody rules; see [docs/README.md](docs/README.md) |
| [`research/`](research/) | Research papers; see [research/README.md](research/README.md) |
| [`tools/`](tools/) | The 2015 Aruuz engine run unchanged in Docker, to compare results with; the corpus fetcher; review sheets; the check of dependencies between packages |
| [`.github/`](.github/) | CI workflows, issue and PR templates, CODEOWNERS |

The code is a Bun workspace; each package has its own scripts, and Turborepo runs them (ADR-032).

## Branches

Zihaf uses **trunk-based development** (ADR-024 in the architecture document).

- `main` is the only long-lived branch. It is protected, always releasable, and production deploys from it.
- For every change, branch from `main` and give the branch a short-lived name whose prefix is a commit type: `feat/…`, `fix/…`, `docs/…`, `data/…`, `chore/…`, `ci/…`.
- Open a pull request to `main`. Merging needs the required `ci` check to pass and the branch to be up to date with `main`. (`pr-title` re-checks the title when you edit it; it is not a required check, because it does not run on every push.) PRs are squash-merged, and the branch is deleted after the merge.
- **Epics** are GitHub issues with sub-issues, one per work package (`WP-…`). Each sub-issue lands as its own small PR to `main`. Unfinished features stay hidden behind a flag or unlinked in the UI until they are complete.
- There is no `dev` branch. Every pull request gets its own preview deployment, which serves the purpose a staging branch would.
- Releases are tags (`v…`) on `main`.

## Commits

Commit messages and PR titles follow [Conventional Commits 1.0](https://www.conventionalcommits.org/en/v1.0.0/):

```text
<type>(<optional scope>): <description>

<optional body: what and why>

<optional footer: Refs: FR-TAQ-01, WP-ENG-05 / BREAKING CHANGE: …>
```

| Type | Use for |
|---|---|
| `feat` | New user-visible behaviour |
| `fix` | A bug fix, including a wrong scansion |
| `perf` | Faster or smaller, same behaviour |
| `refactor` | Code change with no behaviour change |
| `docs` | The architecture document, READMEs, comments |
| `data` | Lexicon, metre catalogue, golden lines |
| `test` | Tests only |
| `build` | Build system, dependencies, workspace config |
| `ci` | Workflows under `.github/` |
| `chore` | Anything else (repo hygiene, tooling) |
| `revert` | Reverting an earlier commit |

Rules (checked by commitlint, configured in [`commitlint.config.ts`](commitlint.config.ts), locally on every commit and by the `ci` and `pr-title` checks on the PR title):

- Write the description in the imperative and lower case, with no trailing full stop: `fix(engine): ignore zero-width non-joiner in tokens`.
- The scope is optional and lower case. Use the area you touched: `engine`, `data`, `web`, `cli`, `api`, `mcp`, `docs`, `ci`, `deps`.
- Mark a breaking change with `!` after the type or scope (`feat(api)!: …`) and explain it in a `BREAKING CHANGE:` footer.
- Keep the header under 100 characters.
- Reference requirement or work package IDs in the body or footer (`Refs: FR-TAQ-01`).

**The PR title is what lands on `main`**, because PRs are squash-merged. Commits on your branch are checked by the hook too, but only the title is enforced in CI, so feel free to tidy them up or not.

## Pull requests

- Keep PRs small: one concern each. A large feature lands as several PRs behind a flag.
- Fill in the [pull request template](.github/PULL_REQUEST_TEMPLATE.md); link the issue with `Closes #…` only if the PR meets every acceptance criterion of the issue. Tick each box in the issue, with the evidence (a test, a measurement, a section) in the PR. If any criterion is left, write `Refs #…` and say what is left and where it goes.

### What's new

The site's what's new page (`/changelog/`) lists what a poet would notice, by the day it went live, in plain Urdu and English. Its entries are files, one per day: `apps/web/content/changelog/YYYY-MM-DD.json`, a list of changes with `ur` and `en`. The build stops at a file that is anything else. A pull request does not add to it: it says in its description what changed for a poet, so parallel branches do not conflict. The maintainer decides when entries are added, in a pull request of their own, from those descriptions.

### Releases

The npm packages are released from a tag, by the steps in chapter 9, "npm releases". `CHANGELOG.md` lists what changed in them, in English and Urdu, newest first; its entry is written in the pull request that sets the version, from the descriptions of the pull requests since the last one. A pull request that changes results or the API says so in its description.

### Deferred work

Work a PR leaves for later needs an owner: an open issue, a work package in chapter 15, or an open question. "Later" with no owner is how the improved profile's lookup sources went unbuilt (#109).

- Every sentence in `docs/` (except the changelog in `docs/index.md`) that puts work off ("not built yet", "not implemented", "deferred", "later work", "waits for") names its owner in the same sentence (`#…`, `WP-…`, `OQ-…`, or the `ADR-…` that decided it), or says the work is not planned.
- A rule entry in `docs/prosody/rules.md` names a cost or diagnostic only if the engine has it. Otherwise a sentence of its Tests field names it, says it is not built and gives the issue: "Improved: `lex.derived` is not built (#109)." This matters most for rules listed under both profiles, where one profile can be built and the other not.
- A Tests field's "names contain `R-…`" must match a test name; write "names will contain" for tests not written yet.
- `packages/data/test/owners.test.ts` checks these as part of `bun test`. It reads wording, so it cannot tell whether a cited issue is still open or the right one, and the engine names some costs only in doc comments; a reviewer checks those.
- The PR description lists what the PR defers and where each item goes. If an item has no issue yet, file one before merging.
- Reviewers are requested automatically from [`CODEOWNERS`](.github/CODEOWNERS).

## CI

One check gates every PR: **`ci`** (`.github/workflows/ci.yml`). It passes only if the two jobs that run side by side on each push do. `checks` checks the PR title against Conventional Commits, runs `bun run check` (each package's type check, lint, format check and tests, through Turborepo) if code or workspace config changed, and, if only `docs/` changed, the tests that deferred work names its owner and that no ADR, rule or reference number is taken twice. `pdf` builds the PDF if `docs/` changed. A PR that touches nothing relevant finishes in seconds. The PDF is attached to the run. The checks do not run again after the merge, because the squash merge puts the tested tree on `main`; only `deploy` runs then, if the site, packages or data changed. The PDF is not rebuilt: to build the PDF from `main`, run the `ci` workflow by hand from the Actions tab.

Editing the PR title re-runs just the title check (`.github/workflows/pr-title.yml`).

## Issues

Use the issue forms: **Bug or wrong scansion** or **Feature or design proposal**. For a wrong scansion, include the exact line and, if you can, a source for the expected reading.

## Documentation

```bash
bun run --cwd docs pdf    # needs Docker; output: docs/build/main.pdf
```

The document is Markdown, rendered to PDF by Quarto and Typst with the theme in `docs/theme/`. Architecture decisions are one file each in [`docs/adr/`](docs/adr/). A pull request adds no row to the revision history in `docs/index.md` and does not change the document's version: both change only at a release or a milestone. See [docs/README.md](docs/README.md) for the layout, writing rules and Markdown conventions.

## Conduct and security

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md), not in a public issue.

## Licence

By contributing, you agree that your contribution is licensed under [GPL-2.0-only](LICENSE).
