# Runtime and deployment {#sec-runtime}

## Runtime scenarios

### RS-01 First visit

The pre-rendered page loads and the input box is usable at once. A page script starts the engine worker, which reads the manifest and fetches the catalogue, the G2P model and then the lexicon (the largest file), checking each against the manifest's SHA-256 and storing it in Cache Storage (WP-WEB-02; the G2P model, WP-ENG-10, only when the manifest names it, so a manifest kept from an older visit still starts the engine offline); a service worker caches the app shell (WP-WEB-07), so later visits work offline (FR-UI-03). Text typed before the worker is ready is scanned as soon as it is (QR-05).

### RS-02 Live taqti while typing {#sec-web-runtime}

::: {#fig-rs02}
![](../figures/rs02.typ)

RS-02. Only the edited line is rescanned; the poem-level choice reuses cached line results.
:::

### RS-03 Islah on a ghazal

The worker runs the poem-level choice ([§@sec-poem-decoding]), diagnoses each outlier line against the dominant metre or a metre the user pinned (if neither exists, a hedged diagnosis against the line's own best candidates), and the UI shows the alignment, the highlighted words, the explanation and up to five suggestions per deviation.

### RS-04 Reporting a wrong result

::: {#fig-rs04}
![](../figures/rs04.typ)

RS-04. The Worker only stores the report. An hourly scheduled job reads new reports from D1 and opens triage issues; a failed run is simply repeated by the next one (ADR-022).

**Built (WP-API-01).** The intake and the job are in `apps/worker/src/` (`app.ts`, `report.ts`, `triage.ts`). The job opens up to 20 issues an hour in the private repository `msaeedsaeedi/zihaf-triage`, records each issue number, stops at the first GitHub failure and leaves the rest to the next run; what a reporter typed goes into fenced blocks, so it cannot mention or link anyone. It resolves a report when its issue is closed, clearing what the reporter typed unless the issue is labelled `corpus` (#151, App. B), and deletes resolved reports and audit entries 24 months after resolution. The private repository keeps consented verse out of the public tracker and limits what a leaked token could do (§10). The Turnstile widget exists: its public site key is in `apps/web/src/report/turnstile.ts` for the report form (WP-WEB-08, built: below), and its secret is only the Worker's secret `TURNSTILE_SECRET`, set with `wrangler secret put` and never committed. The D1 database `zihaf` exists and is bound as `DB`, with the migration applied (13 December 2026, by `wrangler d1 migrations apply zihaf --remote`); the secrets `TURNSTILE_SECRET` and `TRIAGE_TOKEN` are set on the live Worker with `wrangler secret put` (13 December 2026). The workflow `deploy` applies migrations before each production deploy (below). Previews bind the same database, so a report sent from a preview is a real report. Until all three protections are live, intake answers 503 and the job does nothing. Tested on SQLite with the committed migration, and run once in `wrangler dev` with a local D1 and Turnstile's test keys. On production, a test report put into D1 by hand was opened as an issue in `msaeedsaeedi/zihaf-triage` by the 13:00 UTC run on 13 December 2026, which shows `TRIAGE_TOKEN` works; the report was then deleted and the issue closed.
:::

**Built (WP-WEB-08).** Each line's result has a quiet "Wrong?" button that opens the report form under it (`apps/web/src/report/`). The reporter picks what is wrong (the line's result, a word's weights, the metre, something else) and may name the correct metre or the word's weights. Consent starts unticked; only with it are the line, the chosen word and a note sent, and the note cannot be typed without it. Without consent the report carries the versions, the level, the matched metre IDs and variants, and each word's reading weights, nothing typed (FR-REP-02). A test parses the form's payloads, built from real engine results, with the Worker's own schema. The Turnstile script loads only when the form opens; on `localhost` the form uses Cloudflare's test site key, and the Worker checks only `success` when its secret is one of Cloudflare's published test secrets (which answer with another hostname and no action) and the request is to this machine; on any other host a test secret fails. A field the chosen kind hides is not sent, and the form starts over when its line is edited. The Worker takes an expected metre only if the deployed catalogue has it (#154): it reads the metre IDs from the catalogue artefact the site serves, named by `version.json`, after the bot check, and keeps them for as long as the runtime hands it the same assets binding (whether it does is not documented; if not, they are read once per verified report); an unknown ID is refused (400), so a slug cannot carry free text without consent, and if the catalogue cannot be read a metre is refused as unavailable (503). Weights need no lookup. Checked in `wrangler dev` on the built site: `meet-ali-at-home` was refused, a catalogue ID and weights were taken. Checked in the browser against `wrangler dev` with a local D1: a report without consent stored no text, one with consent stored the line, the word, the weights and the note, and malformed weights were caught before sending.

### RS-05 A data fix reaches users

A contributor edits a lexicon file and adds the failing line to the regression corpus. CI lints, builds, tests and posts the behaviour diff; the maintainer reviews and merges; CI publishes and deploys. On the next visit the service worker sees the new manifest and downloads the changed artefact in the background. Target: live within 15 minutes of merge.

### RS-06 An AI agent uses the MCP server

The agent lists tools and sends a whole ghazal in one call. Any Worker instance can answer, because the protocol keeps no session. The Worker runs the embedded engine and returns structured results with versions and rule IDs plus a short text summary; identical calls are served from cache.

## Deployment

| Unit | Runs on | Deployed by |
|------------------------------------|----------------------------------------|--------------------------------------------------------------------------------|
| Site, artefacts, API, MCP | One Cloudflare Worker with static assets, free plan | CI on merge to `main`; one version, rolled back as a unit |
| D1 | Cloudflare D1 | migrations in `apps/worker/migrations`, applied by CI before deploy |
| npm packages | npm registry | CI publish with provenance |
| Triage issues | private GitHub repository | hourly Worker cron job, fine-grained token |
| Oracle | developer machine or CI runner | never deployed |

Environments: *local* (local Worker and database, artefacts from the working tree), *preview* (one per pull request, used by end-to-end tests), *production* (from `main` after all gates; no manual deploys).

Previews are Worker Previews of the same Worker, each reachable at `pr-<number>-zihaf.<subdomain>.workers.dev` until its pull request is merged or closed (workflow `preview`, §12). The URLs are public unless Cloudflare Access protects them. Previews bind the production D1 database but not the Worker's secrets, so report intake on a preview answers 503. Pages carry `noindex` until launch (WP-OPS-03, #62).

**Production (#106).** The workflow `deploy` runs on every push to `main` that touches the site, packages or data, and by hand to redeploy `main`. It builds the site (the build's site check enforces the file and size budgets, QR-06, QR-15), applies the D1 migrations, and runs `wrangler deploy` with the message `main at <commit>` and the commit's first 12 characters as the version's tag. It then checks that `https://zihaf.msaeedsaeedi.workers.dev/version.json` is the manifest this commit built, which names the commit (a CI build records `GITHUB_SHA` in it); site and script are one Worker version, so this checks the script too. **The changeover (#166).** A deploy replaces every file at once, but for a minute or two the edge can answer with either version, so a page can be served without the files it names. `/files.json` lists every file a build serves, with its SHA-256, and `bun run --cwd apps/web keep-previous` prepares the changeover from it, checking each copy against the list. It copies the live version's content-hashed files that the build does not have into the build, so an old page or manifest still finds its files. It also makes a changeover version: the live version's pages and manifest with the hashed files of both versions. The workflow deploys that first (its message is `changeover before <commit>`), waits two minutes, checks that the new files are online, and then deploys the build; so a new page finds its files too. During the wait the old pages run with the new Worker script. When the build has no new hashed file, or the changeover version cannot be made complete, there is one deploy. Old files are kept for one deploy; a second deploy within the changeover drops them early. A rollback is a single step and has no changeover. A file that cannot be kept is a warning on the run, not a failure. A failure of any other step is a red run on `main` and a failed deployment of the GitHub environment `production`, which only `main` may deploy from; it holds the secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts and D1, edit, on one account) and `CLOUDFLARE_ACCOUNT_ID`, given only to the steps that call Cloudflare. The `preview` environment's token is separate and cannot touch D1, but Workers Scripts edit lets it deploy the Worker too, and any branch's preview job can use it: anyone who can push a branch is trusted with production (§12, "Previews"). The Worker's own secrets (`TURNSTILE_SECRET`, `TRIAGE_TOKEN`) are set on Cloudflare with `wrangler secret put` from `apps/worker`, which changes the live version at once; they are never in the repository or in GitHub. A deploy carries forward the secrets of the version that is live, not of versions that were uploaded but never deployed: on 13 December 2026, secrets set with `wrangler versions secret put` on undeployed versions were not in the first deploy and had to be set again. Cloudflare never returns a secret's value: to replace a lost one, copy the Turnstile secret from the widget's settings, or regenerate the GitHub token, and set it again. To see what is live: `wrangler deployments list` (each version's message names its commit) or the environment's deployments on GitHub.

**Rollback.** The Worker rolls back as a unit, site, artefacts and script together: `wrangler rollback <version-id>` (or `wrangler versions deploy <version-id>@100%`) from `apps/worker`, choosing the version whose message is `main at <commit>` for the last good commit, not a `changeover` version; then revert the bad commit on `main`, so the next deploy does not bring it back. D1 migrations only go forward: a bad one is undone by a new migration, and data can be restored to a point in time with D1 Time Travel (`wrangler d1 time-travel restore zihaf --timestamp <time>`, within 7 days on the free plan).

## Capacity on the free plan

Pages, scripts, artefacts and fonts are static assets served without running the Worker script, and scanning in the browser makes no requests at all. Only reports, the public API and MCP run the script, against a limit of 100,000 requests per day [Verified]{.badge}. D1's free limits are 5 million rows read and 100,000 written per day, 5 GB per account [Verified]{.badge}; since September 2026 queries fail when they are exceeded.

The script bundles the engine and its artefacts as data modules, so a cold start reads them in place without fetching anything. Workers now allow 64 MiB of uncompressed script and 1 s of start-up time on every plan [Verified]{.badge}; the artefacts are a few megabytes.

### Static output budget {#sec-page-budget}

Static sites grow by multiplication: pages × languages × formats. One page per word would mean about 80,000 files, four times the free plan's 20,000 files per version [Verified]{.badge}, and minutes of build and upload for every data fix. The site therefore has a fixed, small shape (ADR-020):

| Output | Rule | Files |
|----------------------------------------|--------------------------------------------------------------------------------------------------|------------------|
| Application pages | Taqti, islah, metre index, about, privacy, attribution, offline, 404 | 8 |
| Metre pages | One per catalogue entry; Urdu and English on the same page | ≈150 |
| Agent and API files | `llms.txt`, `llms-full.txt`, `metres.json`, OpenAPI, manifest | 5 |
| Artefacts | Lexicon, vowelled forms, catalogue, model, costs, messages; content-hashed | ≈6 |
| Scripts, styles, fonts | Bundled by Rolldown; fonts subset | ≤40 |
| Total | The build fails above 400 (QR-15; the site check, `apps/web/integrations/check-site.ts`) | ≈210 |

Not generated: pages per word, example, poet, rule or language, and Markdown copies of pages. Anything that needs a view per word or per line is computed in the browser by the engine, which already has the data.

## Hosting decision {#sec-cost}

Compute cost is negligible for every option because scanning runs in the browser. The deciding factors are operations and failure mode. The Cloudflare free plan needs no servers and, when a limit is reached, refuses requests (error 1027) instead of billing. AWS serverless adds pay-as-you-go compute behind the CDN; a VPS adds patching, TLS and backups for no benefit. Long jobs (oracle runs, full benchmarks, model training) run in GitHub Actions. Decision: ADR-003.

## Scaling triggers {#sec-scaling}

Moving to the \$5/month Workers Paid plan is decided on evidence. Any trigger sustained for seven days opens an ADR:

1. Worker requests above 70,000 per day (70% of the limit).
2. More than 1% of API or MCP requests fail on the CPU limit, or p99 CPU time above 8 ms within documented limits.
3. A feature needs more static files per version than the free plan allows.
4. D1 writes above 70,000 per day.
5. An approved feature needs a binding the free plan lacks.
