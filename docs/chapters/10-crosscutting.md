# Cross-cutting concepts {#sec-crosscutting}

## Security

There are no accounts, no user secrets and no personal data. What remains to protect is the integrity of verdicts, the free-plan quota, and the token used to file triage issues.

| Threat | Impact | Controls |
|----------------------------------|----------------------------------|----------------------------------------------------------------------------------------|
| Report spam, quota exhaustion | Daily limit reached; triage flooded | Turnstile; rate limiting; 4 KB body limit; cached API responses |
| Injection into D1 | Data loss or leak | Parameterised statements only, enforced by a test on every `prepare` call (`apps/worker/test/sql.test.ts`) |
| Cross-site scripting | Script in the user's page | No raw HTML from data or reports; strict CSP (not built yet, WP-OPS-07); text rendered as text |
| Poisoned data PR | Wrong verdicts | Lint; behaviour diff shows every changed result; code owners on `data/` |
| Supply chain | Compromised build | Lockfile; reviewed updates; npm provenance; no runtime dependencies in the engine |
| Leaked triage token | Spam issues | Token limited to issues on one private repository; Worker secret; yearly rotation |
| Prompt injection via MCP | Agent misled by data text | Structured outputs only; free-text reviewer notes never returned |

## Privacy {#sec-privacy}

| Data | Leaves device | Rule |
|--------------------------------------|------------------------|----------------------------------------------------------------------------------------------|
| Poem being scanned | no | Scanning is local (QR-10). |
| Text in a report | with consent | Consent per report; cleared at resolution, in D1 and in the triage issue's body, unless kept for the regression corpus; deleting the issue also resolves the report and clears it. GitHub keeps earlier issue bodies in the edit history of the private triage repository until a maintainer deletes them. |
| Unknown words | no | Not collected in v1 (ADR-023). If added later: opt-in, words only, no line context. |
| API and MCP input | sent by caller | Not logged; cached results expire with the cache. |
| Worker request and error logs | to Cloudflare, which runs the Worker | Route label, method, status and time per request; the error's class name. Never the body, query, note, word, address, header, user agent or an error message (WP-OPS-02, §Observability). |
| IP address, user agent | transient | Used by Cloudflare for delivery and rate limiting only; never stored by us. |
| Bot check on reports | when the report form opens | Cloudflare Turnstile checks the browser before a report is sent; its script is loaded only when the form is opened. |
| Analytics | aggregate | Cookie-less Cloudflare Web Analytics; no third-party trackers. Not built yet (WP-OPS-02, #61). |

The published privacy policy states exactly this table; any new data flow changes both in the same PR.

## Typography, direction and accessibility

- Noto Nastaliq Urdu for verse; Noto Naskh Arabic for Urdu UI text, syllable splits and dense tables, where Nastaliq's stacking hurts legibility; the system sans-serif for English. Both Urdu fonts are self-hosted and subset to the Urdu letters, punctuation and ASCII by HarfBuzz (`bun run --cwd apps/web fonts`, from one pinned commit of Google Fonts, checked by SHA-256): Nastaliq at weight 400, Naskh at 400 and 700, 229 KB together against QR-06's 350 KB. The site check (`apps/web/integrations/check-site.ts`), which runs at the end of every `astro build`, fails if they grow past it or if a page, style or script loads anything from another origin, with one exception: the report form's script may add Cloudflare Turnstile's `api.js`, that exact URL, when the form opens (FR-REP-01, WP-WEB-08); a test reads each font's character map and fails if an Urdu letter, mark, digit or punctuation mark is lost.
- Design tokens (colours with a dark scheme, type, spacing) are CSS custom properties in `apps/web/src/styles/tokens.css`; layout uses logical properties, so one stylesheet serves both directions.
- Pages set direction per language; weights and IDs inside Urdu text are isolated so they are not reordered.
- Weights are never shown by colour alone: `=`{.wt} and `-`{.wt} are always visible.
- Each syllable has an accessible name ("long", "short", "flexible, read short"); every action works from the keyboard.

## Internationalisation

The UI ships in Urdu and English; engine explanations come from the message files in both languages. Numbers appear in the UI language's digits; weights and IDs always in ASCII.

The switch works in place (FR-UI-01). Every page carries each UI string in both languages, each in a span with its own `lang` and `dir`, and CSS shows the one matching `<html lang>`; so static text switches without a reload and without script. Pages open in Urdu, right to left. The switch sets `lang` and `dir` on the page, remembers the choice in local storage, and updates a Preact signal that islands read. A short inline script applies a stored choice before the first paint. Without JavaScript the page stays in Urdu. The strings are in `apps/web/src/i18n/messages.ts`, typed so that a key missing in either language fails the type check.

## Offline and caching

HTML is network-first with an offline copy; scripts, fonts and artefacts have content-hashed names, and the service worker and the engine loader keep them until a new version replaces them; the manifest is never cached and is checked on load and hourly. The engine worker checks each artefact against the manifest's SHA-256, from the network or from Cache Storage, and drops files of earlier versions (WP-WEB-02). Right after a deploy the manifest and the files can come from different versions (§9, "The changeover"): when a file the manifest names is missing, or an artefact has a format the script does not read, the loader reads the manifest again after 1, 2, 4, 8, 15 and 30 seconds before it reports a failed load. The host sends its cache headers with a 404 too, so the loader always asks the server for an artefact it does not hold, and scripts, styles and fonts are kept by the browser's own cache for five minutes only (#166).

**Built (WP-WEB-07).** A service worker (`/sw.js`, built from `apps/web/src/offline/` by the site's own Vite after the Astro build) precaches every page (but the 404 page, which the host serves for missing paths) and every content-hashed file under `/_astro/` (the shell, about 380 KB with the fonts and the engine worker's script), named by a hash of those files so any change installs a new worker. Pages are network-first: a deploy shows at once, and the copy is served offline, falling back to the home page. Hashed files are cache-first. The manifest, the artefacts and `/sw.js` pass through, and `/sw.js` is never cached by HTTP. The engine loader keeps a copy of the last manifest it loaded by in its own cache, so offline it starts from the cached artefacts; the manifest is still fetched from the network whenever it can be. The page checks the manifest on load, when the engine is ready and hourly, against the artefacts the engine was loaded from, and the browser checks for a new service worker. A response that followed a redirect is stored without that mark, since browsers refuse it for a navigation. When another tab applies an update, this tab gets the notice too. A new version is never swapped in under the user: a quiet notice offers a reload, which lets the waiting worker take over and reloads. QR-08 was checked on the built site: after one visit, with the server stopped, the page reloads, its fonts load and a line scans.

## Observability

**Built (WP-OPS-02, #61).** The Worker writes one JSON line for each request that reaches the script, each error and each triage run (`apps/worker/src/log.ts`; Workers Logs is switched on in `apps/worker/wrangler.jsonc`). A request line holds five fields: the route label (`/api/v1/reports`, `/api/*` or `asset`, never the raw path), the method, the status and the time in milliseconds. An error line holds the route and the error's class name, not its message, which can carry what the request sent. A triage line holds the run's counts. Nothing else is written: no body, query, note, word, address, header or user agent. The shape and the privacy are tested in `apps/worker/test/log.test.ts`. CPU time per invocation is recorded by the platform's own invocation logs; the script does not write it, and it has not yet been read in the dashboard.

**Built (WP-OPS-02, #61).** The synthetic check is `apps/worker/scripts/synthetic-check.ts`, run every 30 minutes by the workflow `synthetic` (GitHub may run a schedule late). It reads the production home page, the manifest and each artefact the manifest names, and checks each artefact against its SHA-256, the same check the engine makes on a visitor's device. It also sends one request to the report intake without an origin, which the intake refuses before it reads a body, so no report is sent or stored. When a check fails, the workflow opens one issue labelled `synthetic-check` that names the failed checks with their status codes and error names; when the checks pass again it comments and closes that issue. The run is red in both cases, so a failed run shows in the Actions tab. The issue quotes no response body.

**Open items, each with its owner:**

- Alerts on the error rate and on CPU-limit failures. The repository configures none; the maintainer sets them in the Cloudflare dashboard once Workers Logs has data. Owner: #61.
- A golden line scanned through the production API every 30 minutes and compared with its expected result. The public API's scanning endpoint is WP-API-02, so the check waits for it. Owner: #56.
- Fault injection for QR-13: with the API or the database down, scanning and the offline pages still work. Owner: #61.
- Cookie-less web analytics ([§@sec-privacy]). Owner: #61.
- Monthly review of the golden pass rate, open high-priority issues, median report-to-fix time, Worker requests per day and CPU p99. Owner: #61.

## Licensing and attribution

- Code and this document: GPL-2.0-only, SPDX header in every file (ADR-014).
- `NOTICE` and `AUTHORS` credit Sayed Zeeshan Asghar and the Aruuz contributors; the site has an attribution page.
- The dictionary is redistributed under the upstream GPL-2.0 (ADR-025); its original source is not stated. If a credible claim appears, rows with legacy origin IDs are withdrawn and rebuilt from sources with known licences, starting with words the corpora use.
- Corpora: public-domain poets only, one citation per line. Text taken from Wikisource keeps its CC BY-SA attribution per page in a separate data set. Pritchett's metre for each Ghalib ghazal is cited and used as its label (OQ-08, ADR-033); her translations and commentary are not copied, and the handbook's exercise key is not used.
- Fonts: Noto Nastaliq Urdu and Noto Naskh Arabic, both under the SIL Open Font License.

## Error handling

The engine returns diagnostics with stable codes instead of failing ([§@sec-determinism]). The UI shows them next to the affected line; an artefact load failure shows a retry notice and keeps the last working version. The API returns problem details, with 4xx for invalid input or limits and 5xx only for real faults.
