# Cross-cutting concepts {#sec-crosscutting}

## Security

There are no accounts, no user secrets and no personal data. What remains to protect is the integrity of verdicts and the free-plan quota.

| Threat | Impact | Controls |
|----------------------------------|----------------------------------|----------------------------------------------------------------------------------------|
| Report spam, quota exhaustion | Daily limit reached; real reports buried | Turnstile; rate limiting; 4 KB body limit; cached API responses |
| Injection into D1 | Data loss or leak | Parameterised statements only, enforced by a test on every `prepare` call (`apps/worker/test/sql.test.ts`) |
| Cross-site scripting | Script in the user's page | No raw HTML from data or reports; strict CSP, checked in every build and in Chrome (WP-OPS-07); text rendered as text |
| Poisoned data PR | Wrong verdicts | Lint; behaviour diff shows every changed result; code owners on `data/` |
| Supply chain | Compromised build | Lockfile; reviewed updates; dependency audit in CI ([§@sec-verification]); npm provenance; no runtime dependencies in the engine |
| Prompt injection via MCP | Agent misled by data text | Structured outputs only; free-text reviewer notes never returned |

**The Content-Security-Policy (WP-OPS-07).** Every path of the site is sent one policy, which the build writes into `_headers` (`apps/web/integrations/csp.ts`):

```
default-src 'none';
script-src 'self' <hashes> https://challenges.cloudflare.com/turnstile/v0/api.js;
style-src 'self'; style-src-attr 'unsafe-hashes' <hash>;
img-src 'self' data:; font-src 'self' data:; connect-src 'self'; worker-src 'self';
frame-src https://challenges.cloudflare.com;
base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

The pages are built ahead of time, so no server makes a nonce. The two inline things they need are allowed by their SHA-256, taken from the built pages: the script that sets the language and the theme before the first paint, and the writing view's first size, a `style` attribute. No other inline script, style, event handler or `javascript:` URL runs. Turnstile is the one other origin: its script at that exact URL and its frame. The data: sources are one small font that the build inlines in the stylesheet and the page's empty icon (`data:,`); a data: URL is not another origin. Three libraries write CSS into `<style>` elements at run time, which `style-src 'self'` refuses: sonner and vaul, and react-remove-scroll-bar under vaul's drawer, whose CSS holds the scrollbar's width and so cannot be hashed. The build makes them adopt a constructed stylesheet instead (`adoptedStyles`, `apps/web/src/ui/style-singleton.ts`): that is the site's own script at work, which the policy already trusts, and a policy governs styles in markup and the stylesheets a page loads, not stylesheets built by script. `/api/*` responses come from the Worker's script, not from `_headers`, and are JSON. The checks are in [§@sec-verification].

## Privacy {#sec-privacy}

| Data | Leaves device | Rule |
|--------------------------------------|------------------------|----------------------------------------------------------------------------------------------|
| Poem being scanned | no | Scanning is local (QR-10). |
| Verse and settings on this device | no | The verse, up to 20 verses put away and the settings in local storage, the verse open in each tab in session storage; pages, scripts, fonts and artefacts in Cache Storage, for offline use. Removed with the site's data in the browser. |
| Text in a report | with consent | Consent per report, for sending only. In D1 only; cleared when the report is closed, and 90 days after it was sent if it is still open (D1 Time Travel can restore it within 7 days); never published (ADR-050). |
| Rest of a report | with each report | What the reporter marked and chose, the engine's result without text, the versions, the time and an ID (a ULID: the time and a random part). In D1 only, deleted 24 months after the report is closed, or sooner if the reporter asks while the report still holds the misra to find it by; audit lines, which name the report by its ID only, go 24 months after they are written (ADR-051). |
| Email to us | sent by the writer | The address and the message, in the maintainer's mailbox at an outside provider. Used to reply and follow up; the maintainer deletes them 12 months after the last reply. |
| Unknown words | no | Not collected in v1 (ADR-023). If added later: opt-in, words only, no line context. |
| API and MCP input | sent by caller | Not logged; cached results expire with the cache. Not built yet (#56, #58). |
| Worker error and hourly job lines | to Cloudflare, which runs the Worker | An error's route label and class name, never its message; whether the hourly job failed. Nothing a caller sends. Kept for up to 7 days. Cloudflare's own log of each request is off (QR-10). |
| IP address, user agent | transient | Used by Cloudflare for delivery and rate limiting only; never stored by us. |
| Bot check on reports | when the report form opens | Cloudflare Turnstile checks the browser before a report is sent; its script is loaded only when the form is opened. |
| Analytics | aggregate | Cookie-less Cloudflare Web Analytics; no third-party trackers. Not built yet (WP-OPS-02, #61). |

The published privacy policy (`/privacy/`, `apps/web/src/pages/Privacy.tsx`, WP-OPS-03) states this table in plain words, without technical detail. Two kinds of row are left out: the features that do not exist so far (#56, #58, #61), which join it when they are built, and the Worker's own log lines, which hold nothing about a visitor. It names who runs the site, gives zihaf@msaeedsaeedi.com for questions and requests, and carries the date it last changed; any new data flow changes both in the same PR. `apps/web/test/privacy.test.tsx` fails if a row has no section in the policy, and checks the policy's numbers (retention) against the code.

## Typography, direction and accessibility

- Noto Nastaliq Urdu for all Urdu text, verse and interface, and Hanken Grotesk for English. Urdu digits are set in Noto Naskh Arabic, in a font that holds nothing else, because Nastaliq's ۱ reads as alif (ADR-042). Size and place make the hierarchy more than weight does. The fonts are self-hosted and subset by HarfBuzz to the characters the site uses (`bun run --cwd apps/web fonts`, from one pinned commit of Google Fonts, checked by SHA-256): 256 KB together against QR-06's 350 KB, Nastaliq and Hanken Grotesk with weights 400 to 700 in one file. The site check (`apps/web/integrations/check-site.ts`), which runs at the end of every build, fails if they grow past it or if a page, style or script loads anything from another origin, with one exception: the report form's script may add Cloudflare Turnstile's `api.js`, that exact URL, when the form opens (FR-REP-01, WP-WEB-08); a test reads the Nastaliq font's character map and fails if an Urdu letter, mark, digit or punctuation mark is lost.
- The look is a white page with a lot of space and one quiet green for what can be pressed (ADR-042). Each colour has one meaning: action, fits, broken, and the user's own; each different foot of a bahr has a faint tint, the same for its long and short syllables. A test checks the contrast of every pair in both themes (`apps/web/test/tokens.test.ts`). An icon has its name in a tooltip and for a screen reader, and no word beside it.
- Design tokens (colours with a dark theme, type) are CSS custom properties in `apps/web/src/styles/tokens.css`; layout uses logical properties, so one stylesheet serves both directions.
- Pages set direction per language; weights and IDs inside Urdu text are isolated so they are not reordered.
- Weights are never shown by colour alone: `=`{.wt} and `-`{.wt} are always visible.
- Each syllable has an accessible name ("long", "short", "long or short"), read with its word; every action works from the keyboard.

## Internationalisation

The UI ships in Urdu and English; engine explanations, after v1, come from the message files in both languages (ADR-048). Numbers appear in the UI language's digits; weights and IDs always in ASCII.

The switch works in place (FR-UI-01). Every page carries each UI string in both languages, each in a span with its own `lang` and `dir`, and CSS shows the one matching `<html lang>`; so static text switches without a reload and without script. Pages open in Urdu, right to left. The switch sets `lang` and `dir` on the page, remembers the choice in local storage, and tells the React components that read it. A short inline script applies the stored language and theme before the first paint. Without JavaScript the page stays in Urdu. The strings are in `apps/web/src/i18n/messages.ts`, typed so that a key missing in either language fails the type check.

## Offline and caching

The saved pages, scripts and fonts come first, and a new version is installed beside them and offered (ADR-044); scripts, fonts and artefacts have content-hashed names, and the service worker and the engine loader keep them until a new version replaces them; the manifest is never cached by the browser and is checked on load and hourly. The engine worker's script names the artefacts it was built with, so it starts by them without asking for the manifest, and loads them together; only if one cannot be had does it read the manifest. The engine worker checks each artefact against its SHA-256, from the network or from Cache Storage, and drops files of earlier versions (WP-WEB-02). Right after a deploy the manifest and the files can come from different versions (§9, "The changeover"): when a file the manifest names is missing, or an artefact has a format the script does not read, the loader reads the manifest again after 1, 2, 4, 8, 15 and 30 seconds before it reports a failed load. The host sends its cache headers with a 404 too, so the loader always asks the server for an artefact it does not hold, and scripts, styles and fonts are kept by the browser's own cache for five minutes only (#166).

**Built (WP-WEB-07).** A service worker (`/sw.js`, built from `apps/web/src/offline/` at the end of the site build) precaches the writing page and every content-hashed file under `/assets/` (the shell, with the fonts and the engine worker's script), named by a hash of those files so any change installs a new worker. These pages and hashed files are cache-first (ADR-044): after a deploy a returning visitor opens the version they have, and gets the new one from the notice, or once all the site's tabs have been closed. Any other address is network-first; offline it falls back to its copy or the home page. The manifest, the artefacts and `/sw.js` pass through, and `/sw.js` is never cached by HTTP. On a first visit the service worker is registered only once the engine has its data, or after 30 seconds, so the two do not share the connection (#146). The engine loader keeps a copy of the last manifest it loaded by in its own cache, so a new version whose own artefacts are not here yet still starts offline, from the artefacts of the last. The page checks the manifest once the engine is ready (or has failed, or where there is none once the page has loaded) and hourly, against the artefacts the engine was loaded from, and the browser checks for a new service worker. A response that followed a redirect is stored without that mark, since browsers refuse it for a navigation. When another tab applies an update, this tab gets the notice too. A new version is never swapped in under the user: a quiet notice offers a reload. Pressing it lets the new version finish installing and take over, then reloads the page. QR-08 was checked on the built site: after one visit, with the server stopped, the page reloads, its fonts load and a line scans.

## Observability

**Built (WP-OPS-02, #61).** The Worker writes two kinds of log line (`apps/worker/src/log.ts`), which Workers Logs keeps for up to 7 days: an error's route label and class name, never its message, which can carry what the request sent; and whether each run of the hourly job failed. Cloudflare can also log each request by itself, with its URL, headers, status and CPU time. That log can hold the IP address, which QR-10 rules out, so it is off in `apps/worker/wrangler.jsonc`, and CPU time per request is not logged. `redact_query_string` hides the values after `?` in any URL that is logged all the same. `apps/worker/test/log.test.ts` checks the lines and the configuration.

**Open, each with its owner:**

- Alerts by email on the error rate and on CPU-limit failures. After v1: the free plan's notifications have none for a Worker, and Workers Issues, which could send them, may keep details of a request, which QR-10 has to allow first. Owner: #61.
- A scheduled job that scans a golden line through the production API every 30 minutes and compares the result. It needs the API's scan endpoint, so it comes with it after v1. Owner: #56.
- Fault injection for QR-13. Owner: #61.
- Cookie-less web analytics ([§@sec-privacy]). Owner: #61.
- Monthly review: golden pass rate, open high-priority issues, median report-to-fix time, Worker requests per day, CPU p99. Owner: #61.

## Licensing and attribution

- Code and this document: GPL-2.0-only, SPDX header in every file (ADR-014).
- `NOTICE` and `AUTHORS` credit Sayed Zeeshan Asghar and the Aruuz contributors; the site's credits page (`/credits/`, `apps/web/src/pages/Credits.tsx`, WP-OPS-03) names who built Zihaf and credits him, the licence, the sources (with the main dictionaries), the fonts and the packages the site's scripts carry. That list is made by the build from what it bundled (Vite's `build.license`), with their full licence texts in `/licences.txt`; the build fails if the list is empty.
- The dictionary is redistributed under the upstream GPL-2.0 (ADR-025); its original source is not stated. If a credible claim appears, rows with legacy origin IDs are withdrawn and rebuilt from sources with known licences, starting with words the corpora use.
- Corpora: public-domain poets only, one citation per line. Text taken from Wikisource keeps its CC BY-SA attribution per page in a separate data set. Pritchett's metre for each Ghalib ghazal is cited and used as its label (OQ-08, ADR-033); her translations and commentary are not copied, and the handbook's exercise key is not used.
- Fonts: Noto Nastaliq Urdu, Noto Naskh Arabic and Hanken Grotesk, all under the SIL Open Font License.

## Error handling

The engine returns diagnostics with stable codes instead of failing ([§@sec-determinism]). The UI shows them next to the affected line; an artefact load failure shows a retry notice and keeps the last working version. The API returns problem details, with 4xx for invalid input or limits and 5xx only for real faults.
