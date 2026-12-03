# Contributing to Zihaf

The architecture document in [`docs/`](docs/) is the source of truth. If a change alters behaviour or design, update the affected section in the same pull request.

## Branches

Zihaf uses **trunk-based development** (ADR-024 in the architecture document).

- `main` is the only long-lived branch. It is protected, always releasable, and production deploys from it.
- For every change, branch from `main` and give the branch a short-lived name with a prefix: `feat/…`, `fix/…`, `docs/…`, `data/…`, `chore/…`.
- Open a pull request to `main`. Merging needs the `ci` check to pass and the branch to be up to date with `main`. PRs are squash-merged, and the branch is deleted after the merge.
- **Epics** are GitHub issues with sub-issues, one per work package (`WP-…`). Each sub-issue lands as its own small PR to `main`. Unfinished features stay hidden behind a flag or unlinked in the UI until they are complete.
- There is no `dev` branch. Every pull request gets its own preview deployment, which serves the purpose a staging branch would.
- Releases are tags (`v…`) on `main`.

## Commits

Write commit messages in the imperative ("Add metre page template"). Reference requirement or work package IDs where they apply (`FR-TAQ-01`, `WP-ENG-05`). The PR title becomes the squash commit message, so make it a good one.

## CI

The workflow `.github/workflows/ci.yml` gives a single required check, `ci`. Each job inside it runs only when its area changed. A docs-only PR builds just the PDF, and a PR that touches nothing relevant finishes in seconds. After a merge, only the affected jobs run again, to produce canonical artefacts such as the PDF.

## Documentation

```bash
cd docs && ./build.sh    # needs Docker; output: docs/build/main.pdf
```

See [docs/README.md](docs/README.md) for the writing rules.

## Licence

By contributing, you agree that your contribution is licensed under [GPL-2.0-only](LICENSE).
