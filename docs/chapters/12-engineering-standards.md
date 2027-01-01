# Engineering standards {#sec-standards}

The baseline every contribution meets before merge. Tooling enforces most of it, so review can focus on meaning.

## Code

| Area | Standard |
|--------------------------------|----------------------------------------------------------------------------------------------------------------------------|
| Toolchain | Bun: `bun install`, `bun run`, `bun test`. One check, `lint:deps`, runs in Node 22.18 or later (ADR-039). One lockfile; Bun version pinned. Clone to green is `bun install && bun run check`. |
| Package tooling | Per package (ADR-032): each has `typecheck`, `lint`, `format`, `format:check`, `test` if it has tests and `build` if it builds; other jobs are named scripts in its `package.json`. Turborepo runs them in dependency order and caches the results by declared inputs (`turbo.json`, with per-package additions). One shared Oxlint and one Oxfmt configuration. Packages import each other by name through `exports`. |
| Type checking | TypeScript 7 native compiler with the strictest settings, including unchecked index access and exact optional properties. Erasable syntax only (no enums, namespaces or parameter properties) so sources run without a build; isolated declarations in published packages; ES2024 modules only. |
| Lint and format | Oxlint with type-aware rules; Oxfmt; no `any` outside adapters; no default exports; no unused exports. Optional fields in engine input types are written `field?: T \| undefined`, so schema output fits under `exactOptionalPropertyTypes`. |
| Dependencies | The engine has none. Every runtime dependency elsewhere is listed with its reason in the package README; adding one needs maintainer approval. |
| Domain values | Weights, rule IDs, metre IDs and entry IDs are distinct validated types. |
| Determinism | No clocks, randomness, locale-dependent comparison or floating-point costs in the engine; every output list has a sort key. |
| Comments | Explain why and cite rule IDs; never restate the code. |
| Licence headers | SPDX identifier in every source file. |

**Kernel.** Typed arrays for hot data; no allocation inside loops; functions that always see the same argument shapes; plain data across the kernel–shell boundary; every change accompanied by benchmark results.

## Rule discipline

1. No behaviour without a rule: a change that alters results cites a rule or adds one in the same PR.
2. Every rule has tests named with its ID; CI fails for a rule without tests (QR-02).
3. Every lattice edge records the rules that created or changed it.
4. A bug fix first adds the failing line to the regression corpus: a public-domain line with the same fault, with its citation, never a reporter's text (ADR-050), with the metre or the word weights a published source gives it (`data/corpus/regression.tsv`, L-38). A fault no such line shows gets a test instead.

## Change classes

| Change | Evidence required | Reviewers |
|----------------------------|----------------------------------------------------------------------------------------------|----------------------------------|
| Lexicon entry | Lint; behaviour diff; source or example line | maintainer or data owner |
| Metre catalogue | Lint; round-trip test; ≥2 golden examples per new metre | maintainer, against the cited source |
| Rule | Specification entry; tests; behaviour diff | maintainer, against the cited source |
| Engine shell | Tests; behaviour diff empty or acknowledged | maintainer |
| Engine kernel | Tests; benchmark and work-counter deltas | maintainer (+ second reviewer) |
| Web or API | Tests; accessibility check; size budget | maintainer |
| This document | Builds cleanly; IDs stable | maintainer |

## Branches and CI {#sec-branches}

Trunk-based development (ADR-024). `main` is the only long-lived branch: protected, always releasable, and the source of production deploys. Each change lives on a short-lived branch and merges through a pull request that must pass the required check `ci` while up to date with `main`; merges are squashed, and the pull request title, which becomes the commit on `main`, follows Conventional Commits (commitlint, `commitlint.config.ts`: checked inside `ci`, again by `pr-title` when the title is edited, and on every local commit by the hook Lefthook installs; `pr-title` is not a required check). An epic is a tracker issue whose sub-issues land as separate small pull requests; unfinished features stay behind a flag. `ci` passes only if two jobs that run side by side do: `checks` (code, data, secrets, title) and `pdf`. Each step runs only when its area changed, so a docs-only change builds the PDF and skips the code checks. The checks do not run again after the merge, because the squash merge puts the tested tree on `main`; only `deploy` runs then, when the merge touched the site, packages or data ([Ch. @sec-runtime]). Releases are tags on `main`.

Inside `ci`, code and data changes run `bun run check` (every package's tasks through Turborepo; CI keeps no cache, so all of them run; the data package's test files run in parallel, one process per core), then `bun run build`, which fails if the lexicon breaks QR-06 or the site check fails (the file budget of QR-15, font size, both languages, no loads from another origin, the Content-Security-Policy), then the CSP check and the check of the site's promises in Chrome (`bun run --cwd apps/web csp` and `promises`, [§@sec-promises]). Every pull request's commits are scanned for secrets by gitleaks, pinned by version and checksum, with findings redacted, and every pull request runs the dependency audit (`bun audit`); what fails the build is in [§@sec-verification].

### Previews {#sec-previews}

The `preview` workflow deploys each same-repository pull request that touches the site, packages or data to a Worker Preview of the `zihaf` Worker named `pr-<number>` (`wrangler preview`, in open beta) and posts the URL on the pull request. When the pull request is merged or closed, the workflow deletes the Preview and marks the branch's GitHub deployments inactive; that job runs no code from the branch. It is not a required check. It needs two secrets in the GitHub environment `preview`, which only this job uses: `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN`. The token is an account-owned API token if the account offers one, limited to that account, with Workers Scripts edit as its only permission and an expiry of 90 days, after which it is rotated. Cloudflare's "Edit Cloudflare Workers" template and the token Workers Builds creates also grant KV, R2, routes and user details, which previews do not need. Without the secrets the job passes with a notice. Pull requests from forks get no secrets, so they get no preview. The job runs the pull request's code with the token, so anyone who can push a branch can use it; the token can change any Worker in its account, which a Cloudflare account used only for Zihaf limits to Zihaf. The first upload needs the Worker to exist: a maintainer runs `bunx wrangler deploy --config apps/worker/wrangler.jsonc` once. Cloudflare does not document the minimum permissions; the first deploy, on 8 December 2026, succeeded with Workers Scripts edit alone. Until 11 December 2026 previews were version aliases, for which Cloudflare documents no delete, so the aliases of earlier pull requests stay reachable.

## Done means

Merged through a PR with all gates green; behaviour changes acknowledged and listed for the changelog; affected sections of this document and the rule specification updated in the same PR; the issue references the requirement IDs it serves.

## Contribution paths

| Path | Level | Involves |
|--------------------------------------------|----------------|------------------------------------------------------------------------------------------------|
| Fix a lexicon entry | easy | One row; lint and behaviour diff do the rest |
| Add a golden line | easy | One entry with citation; checked against the page |
| Improve an explanation | easy | One message template |
| UI and accessibility | medium | React components and static pages, with the logic in typed modules that have tests |
| Extract a rule from legacy | medium | Read `Scansion.cs`; write specification and parity tests |
| Kernel and algorithms | hard | Matcher, islah, trie; benchmarks required |

## AI-assisted contributions

Welcome under the same gates. `AGENTS.md` at the repository root (WP-DOC-01) states the non-negotiables: cite or add a rule for any behaviour change; write the failing test first; never edit built artefacts or oracle caches; run lint and the behaviour diff before opening a PR. A human is the author of record. Model output is never accepted as a prosody fact: it does not become a rule, lexicon entry, golden line or answer to a prosody question without a cited published source (C-08, ADR-036).

## Governance

The maintainer has the final say on architecture and merges and owns this document. Published sources settle rule status and golden truth; where they disagree the maintainer chooses and says why (ADR-036). Code owners guard `data/` and `docs/prosody/`. Significant choices get an ADR before implementation.
