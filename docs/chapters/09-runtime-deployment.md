# Runtime and deployment {#sec-runtime}

## Runtime scenarios

### RS-01 First visit

The pre-rendered page loads and the input box is usable at once. A page script starts the engine worker, which fetches the catalogue, the G2P model and the lexicon together, by the names its script was built with (ADR-044), checking each against its SHA-256 and storing it in Cache Storage (WP-WEB-02). If one cannot be had it reads the manifest (the G2P model, WP-ENG-10, only when the manifest names it, so a manifest kept from an older visit still starts the engine offline); a service worker caches the app shell (WP-WEB-07), so later visits work offline (FR-UI-03). Text typed before the worker is ready is scanned as soon as it is (QR-05).

### RS-02 Live taqti while typing {#sec-web-runtime}

::: {#fig-rs02}
![](../figures/rs02.typ)

RS-02. Only the edited line is rescanned; the poem-level choice reuses cached line results.
:::

### RS-03 Islah on a ghazal

The worker runs the poem-level choice ([§@sec-poem-decoding]), diagnoses each outlier line against the dominant metre or a metre the user pinned (if neither exists, a hedged diagnosis against the line's own best candidates), and the UI shows the alignment and the highlighted words. The explanation and up to five suggestions per deviation come after v1 (ADR-048).

### RS-04 Reporting a wrong result

::: {#fig-rs04}
![](../figures/rs04.typ)

RS-04. The Worker only stores the report. The maintainer lists, reads and closes reports in D1 with a script (ADR-051).
:::

**Built (WP-API-01).** The intake and the job are in `apps/worker/src/` (`app.ts`, `report.ts`, `retention.ts`). The hourly job deletes what is no longer kept: what a reporter typed 90 days after the report was sent, and closed reports and audit entries after 24 months (App. B, ADR-050). The maintainer's script is `apps/worker/scripts/reports.ts` (ADR-051). The Turnstile widget exists: its public site key is in `apps/web/src/report/turnstile.ts` for the report form (WP-WEB-08, built: below), and its secret is only the Worker's secret `TURNSTILE_SECRET`, set with `wrangler secret put` and never committed. The D1 database `zihaf` exists and is bound as `DB`, with the migration applied (13 December 2026, by `wrangler d1 migrations apply zihaf --remote`); the secret `TURNSTILE_SECRET` is set on the live Worker with `wrangler secret put` (13 December 2026). The workflow `deploy` applies migrations before each production deploy (below). Previews bind the same database but not the secret, so intake on a preview answers 503, as it does wherever one of the three protections is missing. Tested on SQLite with the committed migration, and run once in `wrangler dev` with a local D1 and Turnstile's test keys.

**Built (WP-WEB-08).** The sign of each misra opens the report (`apps/web/src/report/`), a dialog in the middle of the page. The reporter picks what is wrong (a word of the misra, or several side by side as one phrase, the whole misra or the metre; the API also takes *something else*). Between two words of a phrase they say whether an izafat is read, at first as the engine has it, so a phrase it missed can be reported (R-CRW-012). They may name the correct metre or the word's weights. Every part keeps its place through this. Consent starts off; only with it are the line, the chosen word or phrase and a note sent, and the note cannot be typed without it. Without consent the report carries the versions, the level, the matched metre IDs and variants, and each word's reading weights, nothing typed (FR-REP-02). The hint under the switch says so, and that the misra, the word and the note are always deleted when the report is closed (§10, "Privacy", ADR-050); the form links to the privacy page, in a new tab so the report is not lost. A test parses the form's payloads, built from real engine results, with the Worker's own schema. The Turnstile script loads only when the form opens; on `localhost` the form uses Cloudflare's test site key, and the Worker checks only `success` when its secret is one of Cloudflare's published test secrets (which answer with another hostname and no action) and the request is to this machine; on any other host a test secret fails. A field the chosen kind hides is not sent, and the form starts over when its line is edited. The Worker takes an expected metre only if the deployed catalogue has it (#154): it reads the metre IDs from the catalogue artefact the site serves, named by `version.json`, after the bot check, and keeps them for as long as the runtime hands it the same assets binding (whether it does is not documented; if not, they are read once per verified report); an unknown ID is refused (400), so a slug cannot carry free text without consent, and if the catalogue cannot be read a metre is refused as unavailable (503). Weights need no lookup. Checked in `wrangler dev` on the built site: `meet-ali-at-home` was refused, a catalogue ID and weights were taken. Checked in the browser against `wrangler dev` with a local D1: a report without consent stored no text, one with consent stored the line, the word, the weights and the note, and malformed weights were caught before sending.

### RS-05 A data fix reaches users

A contributor edits a lexicon file and adds the failing line to the regression corpus. CI lints, builds, tests and posts the behaviour diff; the maintainer reviews and merges; CI publishes and deploys. On the next visit the browser installs the new version in the background and the page offers it (ADR-044); the changed artefact is downloaded when it opens. Target: live within 15 minutes of merge.

### RS-06 An AI agent uses the MCP server

After v1 (ADR-023). The agent lists tools and sends a whole ghazal in one call. Any Worker instance can answer, because the protocol keeps no session. The Worker runs the embedded engine and returns structured results with versions and rule IDs plus a short text summary; identical calls are served from cache.

## Deployment

| Unit | Runs on | Deployed by |
|------------------------------------|----------------------------------------|--------------------------------------------------------------------------------|
| Site, artefacts, API, MCP | One Cloudflare Worker with static assets, free plan | CI on merge to `main`; one version, rolled back as a unit |
| D1 | Cloudflare D1 | migrations in `apps/worker/migrations`, applied by CI before deploy |
| npm packages | npm registry | the workflow `release`, from a tag, with provenance; public once approved on npm (WP-OPS-06, ADR-053) |
| Oracle | developer machine or CI runner | never deployed |

Environments: *local* (local Worker and database, artefacts from the working tree), *preview* (one per pull request, used by end-to-end tests), *production* (from `main` after all gates, only through the workflow `deploy`; a rollback is by hand, below).

Previews are Worker Previews of the same Worker, each reachable at `pr-<number>-zihaf.<subdomain>.workers.dev` until its pull request is merged or closed (workflow `preview`, §12). The URLs are public unless Cloudflare Access protects them. Previews bind the production D1 database but not the Worker's secrets, so report intake on a preview answers 503. On the site itself only the 404 page carries `noindex` (WP-OPS-03, #62); every `workers.dev` address, previews and the Worker's own, is sent it as a header for good (`apps/web/public/_headers`).

**Production (#106).** The workflow `deploy` runs on every push to `main` that touches the site, packages or data, and by hand to redeploy `main`. It builds the site (the build's site check enforces the file and size budgets, QR-06, QR-15), applies the D1 migrations, and runs `wrangler deploy` with the message `main at <commit>` and the commit's first 12 characters as the version's tag. It then checks that `https://zihaf.msaeedsaeedi.workers.dev/version.json` is the manifest this commit built, which names the commit (a CI build records `GITHUB_SHA` in it); site and script are one Worker version, so this checks the script too. **The changeover (#166).** A deploy replaces every file at once, but for a minute or two the edge can answer with either version. So before it deploys, the workflow copies into the build the live version's content-hashed files that the build does not have (`bun run --cwd apps/web keep-previous`): `/files.json` lists each build's own hashed files with their SHA-256, and each copy is checked against it. An old page or manifest then still finds its files. They are kept for one deploy; a second deploy within the changeover drops them early. A file that cannot be kept is a warning on the run, not a failure. A failure of any other step is a red run on `main` and a failed deployment of the GitHub environment `production`, which only `main` may deploy from; it holds the secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts and D1, edit, on one account) and `CLOUDFLARE_ACCOUNT_ID`, given only to the steps that call Cloudflare. The `preview` environment's token is separate and cannot touch D1, but Workers Scripts edit lets it deploy the Worker too, and any branch's preview job can use it: anyone who can push a branch is trusted with production (§12, "Previews"). The Worker's own secret (`TURNSTILE_SECRET`) is set on Cloudflare with `wrangler secret put` from `apps/worker`, which changes the live version at once; they are never in the repository or in GitHub. A deploy carries forward the secrets of the version that is live, not of versions that were uploaded but never deployed: on 13 December 2026, secrets set with `wrangler versions secret put` on undeployed versions were not in the first deploy and had to be set again. Cloudflare never returns a secret's value: to replace a lost one, copy the Turnstile secret from the widget's settings, or regenerate the GitHub token, and set it again. To see what is live: `wrangler deployments list` (each version's message names its commit) or the environment's deployments on GitHub.

**Rollback.** The Worker rolls back as a unit, site, artefacts and script together: `wrangler rollback <version-id>` (or `wrangler versions deploy <version-id>@100%`) from `apps/worker`, choosing the version whose message names the last good commit; then revert the bad commit on `main`, so the next deploy does not bring it back. D1 migrations only go forward: a bad one is undone by a new migration, and data can be restored to a point in time with D1 Time Travel (`wrangler d1 time-travel restore zihaf --timestamp <time>`, within 7 days on the free plan).

## npm releases {#sec-npm}

The workflow `release` (`.github/workflows/release.yml`, WP-OPS-06, ADR-053) makes a release. A pull request that changes the workflow, `tools/release` or `CHANGELOG.md` runs its first job, which ends in npm's dry run of each package whose version npm does not have yet (npm refuses one it has); the job that publishes runs for a tag alone. Every other change to the packages is covered by the install test in `bun run check`.

1. In a pull request: `bun run --cwd tools/release set-version 1.2.3`, then `bun install` (the lockfile has the version) and `bun run --cwd apps/worker schema`, and the version's entry in `CHANGELOG.md`, in both languages. §7, "Versioning", says which number to raise.
2. After the merge, the maintainer tags that commit on `main`: `git tag v1.2.3 <commit>` and `git push origin v1.2.3`. The workflow checks the version, tests the packages and stages all three.
3. The maintainer looks at the staged packages on npm, "Staged Packages", and approves all three with two-factor authentication: `@zihaf/engine`, then `@zihaf/data`, then `@zihaf/cli`. Until then nothing of the version is public.
4. Once npm serves the version, the agent makes the release on GitHub, when the maintainer asks for it: `gh release create v1.2.3 --verify-tag --title 'Zihaf 1.2.3' --notes-file <file>`, where the file holds the version's entry from `CHANGELOG.md`. npm does not need it; it is where people who follow the repository look.

If staging stops halfway, reject on npm what was staged, then run the failed job again. A published version cannot be changed: a mistake is fixed by the next version, and the bad one is marked with `npm deprecate`.

**Access to npm.** The workflow runs in the GitHub environment `npm`, which only tags `v*` may deploy to. 0.1.0, the first release, was staged on 31 December 2026 with a granular token, since npm takes a trusted publisher only for a package that exists; the token is deleted. Since 1.0.0, staged on 1 January 2027, each package has a trusted publisher, set by the maintainer on its settings page on npm: this repository, the workflow `release.yml`, the environment `npm`, with staging the only action allowed. npm drops a trusted publisher that has not published within two days, so one that is added again, or for a new package, is added just before the tag.

## Launch checklist {#sec-launch}

Before the site is announced (WP-OPS-03, #62). Each item has an owner; the agent prepares, the maintainer decides and does what needs an account. The last item is the launch pull request (#346). Every item was done by 1 January 2027, when the site opened and 1.0.0 went out on npm.

| Item | Who |
|------------------------------------------------------------------------|----------------------------|
| Every MS-4 issue closed, or moved to a later milestone by the maintainer: done on 1 January 2027, but for #112, which the launch pull request closed, and #62, closed once 1.0.0 was on npm | maintainer |
| zihaf@msaeedsaeedi.com receives mail and can answer it: the privacy page and `SECURITY.md` give it as the contact: done, tested on 1 January 2027 | maintainer |
| The privacy page (`/privacy/`) matches §10's table; the Urdu of the how to use, about, privacy, credits and what's new pages read (#62): read on 1 January 2027 | maintainer |
| `deploy` green on `main`; `/version.json` names the commit: done on 1 January 2027 | CI; the maintainer looks |
| The CSP check (`bun run --cwd apps/web csp --url <production>`) and the check of the site's promises (`bun run --cwd apps/web promises --url <production>`: QR-07, QR-08, QR-10, QR-11) on production: both passed on 1 January 2027, after the launch. The CSP check ran with Chrome's use of HTTPS DNS records off, since the network it ran on cuts connections that use Encrypted Client Hello | agent runs, maintainer reads |
| A first real report from production: list it, read it and close it with `bun run --cwd apps/worker reports`, and see that what was typed is gone. Reports sent on 1 January 2027 arrived, which proves the Turnstile secret; they were closed the same day and their text is gone | maintainer |
| `TURNSTILE_SECRET` set on the live version: done, shown by those reports | maintainer |
| Cloudflare's request logs off and Workers Logs at 7 days, seen in the dashboard (§10, "Observability"). `apps/worker/wrangler.jsonc` sets the first at each deploy, and 7 days is the longest Cloudflare keeps them: seen on 1 January 2027 | maintainer |
| The old triage repository gone, since its issues can hold a reporter's text (ADR-051): the secret `TRIAGE_TOKEN` deleted from the Worker (`wrangler secret delete`), the GitHub token revoked, the repository `zihaf-triage` deleted: done on 1 January 2027 | maintainer |
| Private vulnerability reporting turned on for the repository, since `SECURITY.md` offers its form: done, seen on 27 December 2026 | maintainer |
| Cloudflare's automatic Web Analytics script turned off for the site, since the CSP refuses it and the CSP check fails on it: done on 1 January 2027, and the CSP check passes | maintainer |
| Alerts on the error rate and on CPU-limit failures: moved to after v1 by the maintainer on 1 January 2027 (#61) | maintainer |
| On npm, a trusted publisher for each of the three packages, no more than two days before 1.0.0 is tagged ([§@sec-npm]): done on 1 January 2027 | maintainer |
| The site opened in Firefox, a ghazal scanned (QR-07): done on 1 January 2027. Safari is not tested, for want of an Apple device (#348) | agent runs |
| The Cloudflare bill and plan read, and the reading written in `docs/evidence/cost.md` (QR-09): done on 1 January 2027 | maintainer |
| First-visit bytes and the font budget within QR-06 on production: done on 1 January 2027. As the site sends them: engine script 43 KB, lexicon 525 KB, fonts 260 KB; 1.25 MB for the 23 files Chrome asked for on a first visit, the other pages kept for offline use included | agent runs |
| `OPEN` turned on (`apps/web/integrations/search.ts`) in the launch pull request, which takes `noindex` off every page but the 404. Previews and the Worker's own `workers.dev` address stay out of search by a rule in `public/_headers`: done on 1 January 2027 | agent prepares, maintainer merges |

## Capacity on the free plan

Pages, scripts, artefacts and fonts are static assets served without running the Worker script, and scanning in the browser makes no requests at all. Only reports, the public API and MCP run the script, against a limit of 100,000 requests per day [Verified]{.badge}. D1's free limits are 5 million rows read and 100,000 written per day, 5 GB per account [Verified]{.badge}; since September 2026 queries fail when they are exceeded.

The script bundles the engine and its artefacts as data modules, so a cold start reads them in place without fetching anything. Workers now allow 64 MiB of uncompressed script and 1 s of start-up time on every plan [Verified]{.badge}; the artefacts are a few megabytes.

### Static output budget {#sec-page-budget}

Static sites grow by multiplication: pages × languages × formats. One page per word would mean about 80,000 files, four times the free plan's 20,000 files per version [Verified]{.badge}, and minutes of build and upload for every data fix. The site therefore has a fixed, small shape (ADR-020, ADR-045):

| Output | Rule | Files |
|----------------------------------------|--------------------------------------------------------------------------------------------------|------------------|
| Application pages | Taqti, islah, how to use, about, privacy, credits (with its `licences.txt`), what's new, offline, 404 | 10 |
| Screenshots | The how to use page's, in both languages and themes (`/help/*.webp`, made by `bun run --cwd apps/web shots`). A reader fetches four; they are not in the offline copy | 16 |
| Search and sharing files | The share picture and two icons (made by `bun run --cwd apps/web images`), `sitemap.xml`, `robots.txt`; none is in the offline copy | 5 |
| Agent and API files | `llms.txt`, `llms-full.txt`, `metres.json`, OpenAPI, manifest | 5 |
| Artefacts | Lexicon, vowelled forms, catalogue, model, messages; content-hashed | ≈5 |
| Scripts, styles, fonts | Bundled by Rolldown; fonts subset | ≤40 |
| Total | The build fails above 400 (QR-15; the site check, `apps/web/integrations/check-site.ts`) | ≈81 |

The pages beside the writing page and the 404 are listed once, in `apps/web/src/pages/site.ts`. The build, the footer, the site check and `llms.txt` read that list.

Not generated: pages per metre, word, example, poet, rule or language, and Markdown copies of pages. Anything that needs a view per word or per line is computed in the browser by the engine, which already has the data.

## Hosting decision {#sec-cost}

Compute cost is negligible for every option because scanning runs in the browser. The deciding factors are operations and failure mode. The Cloudflare free plan needs no servers and, when a limit is reached, refuses requests (error 1027) instead of billing. AWS serverless adds pay-as-you-go compute behind the CDN; a VPS adds patching, TLS and backups for no benefit. Long jobs (oracle runs, full benchmarks, model training) run in GitHub Actions. Decision: ADR-003.

## Scaling triggers {#sec-scaling}

Moving to the \$5/month Workers Paid plan is decided on evidence. Any trigger sustained for seven days opens an ADR:

1. Worker requests above 70,000 per day (70% of the limit).
2. More than 1% of API or MCP requests fail on the CPU limit, or p99 CPU time above 8 ms within documented limits.
3. A feature needs more static files per version than the free plan allows.
4. D1 writes above 70,000 per day.
5. An approved feature needs a binding the free plan lacks.
