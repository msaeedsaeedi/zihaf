# Verification and benchmarks {#sec-verification}

People trust the verdict on their poetry, so verification is part of the architecture. *Verification* checks that the engine does what the rule specification says; *validation* checks that the specification matches real aruuz; *benchmarks* make accuracy, speed and size visible.

## Strategy

| Layer | Checks | Gate |
|----------------------------|--------------------------------------------------------------------------------------------------|------------------------------|
| Rule tests | One table-driven test per rule ID, examples from the specification | blocking |
| Property tests | Normalisation idempotent; diacritics only remove readings; poem result consistent with line results; no input crashes | blocking |
| Data lint | L-01–L-38 | blocking |
| Golden corpus | Metre and per-word weights from published scansions | 100% or approved deviation |
| Regression corpus | The metre, and the words named, of every line a fault once broke (`data/corpus/regression.tsv`) | blocking |
| Labelled corpus | Metre per ghazal on whole divans | QR-01 threshold |
| Oracle comparison | Legacy versus new engine on 10–20k lines | none unclassified at launch |
| Behaviour diff | The PR's base versus its head on every development corpus line, both profiles; the held-out part is never scanned | must be acknowledged |
| Generated corpora | Synthetic in-metre lines; corrupted lines for islah | thresholds |
| Cross-runtime | Golden run in Bun, Node, the Workers runtime and Chrome ([§@sec-promises]) | identical results, blocking |
| Benchmarks | Accuracy, speed, size, interactive latency | work counters blocking |
| Web and API | Contract, integration, end-to-end, accessibility | blocking |
| Security | Secret scan, dependency audit, CSP check | blocking |

**Behaviour diff (WP-QA-01).** `bun run zihaf-dev diff` (`packages/data/scripts/behaviour-diff.ts`) checks out the base commit into a temporary worktree, builds both engines with their own artefacts from their own `data/`, and runs both on the working tree's development lines: the spot-check set, Ghalib's development part, the differential set and the broken set without the lines a person found to scan, 22,303 lines in each profile. A result changes when its level, the metre ranked first, its set of metres, a metre's variant or its weights change; costs and diagnostics alone do not count. The workflow `behaviour.yml` posts the report as one comment per pull request, updated on each push; the job that runs the pull request's code has a read-only token, and the job that posts runs none. While results change, the check fails until a reviewer adds the `behaviour-change` label; a later push that changes results removes it, so each set of changes is acknowledged. The report keeps within a comment's size and lists the rest in the job's artifact. Held-out lines are never scanned: they belong to the one evaluation run ([Ch. @sec-research]). A base older than the engine API (WP-ENG-12) cannot be compared.

**Security checks (WP-OPS-07).** Three checks in `ci`, each of which fails the build. The secret scan reads every commit of the pull request (gitleaks, [§@sec-standards]). The dependency audit, `bun audit`, runs on every pull request against the npm registry's advisories for every package in `bun.lock`, development packages included, since they build the site: an advisory of any severity fails. An advisory that has no fix yet is let through only by naming its GHSA ID with `--ignore` in `ci.yml`, with the reason, in a reviewed pull request. The CSP check has two parts. The site check of every build fails if a page, the 404 page or a path not in the site is sent no Content-Security-Policy, if the policy is not the one the pages' inline parts need, if it allows `'unsafe-inline'`, `'unsafe-eval'`, a scheme or a wildcard where code runs or loads, or if a page has an inline event handler or a `javascript:` URL (`apps/web/integrations/csp.ts`). Then `bun run --cwd apps/web csp` serves the build with its own `_headers` (`apps/web/integrations/headers.ts`, read as Workers static assets read it) and in headless Chrome, over the same DevTools client as the benchmarks, does what the policy could refuse: the engine worker scans, with its own requests watched too, the service worker installs and serves the page again, English and night are set before the first paint, the phone's sheet holds the page still and lets it go when closed, the toasts' styles apply, the report form draws its Turnstile widget, and the 404 page loads. Any response from the site without the policy, and anything the browser refuses or reports under it, in the page or in a worker, fails. Before that it runs on a small site made to break the policy both ways, an inline script the policy does not name and a page sent none, and fails unless it reports both. What it cannot see: a browser other than Chrome, and the live host's own handling of `_headers`, which was checked by hand when the policy was added (25 December 2026): this check passed against `wrangler dev`, and a pull request's preview sent the same policy on a page, the 404 page, the service worker and the manifest. `--url` runs the check against any running copy of the site.

## What the site promises {#sec-promises}

Five requirements are promises to the reader more than measures of the engine. Each has a check (WP-QA-10, #112):

| ID | Check | Where |
|--------|----------------------------------------------------------------------------------------------|--------------------------|
| QR-07 | The golden lines, the spot-check set and the broken lines, in both profiles, give the same bytes in Bun, in Node and in workerd, the runtime Cloudflare runs, at the Worker's compatibility date. The site's own engine worker gives them in Chrome, with the site's settings | `apps/worker/test/runtimes.test.ts`, in `bun run check`; `promises` |
| QR-08 | After one visit the server is stopped. The page, opened again, scans a sher, shows what is wrong in its broken misra and opens a metre's details | `promises` |
| QR-09 | The maintainer reads the Cloudflare bill and plan before launch and at each release, and writes what they say in `docs/evidence/cost.md` | release checklist |
| QR-10 | Once the site has loaded, writing a misra, checking a poem, and opening a word, a sign, the list of metres and a metre's details send no request at all, from the page, the engine worker or the service worker | `promises` |
| QR-11 | axe finds nothing against WCAG 2.2 A and AA on every page and in every panel, in both languages and themes; the writing page and its panels also at a phone's width. A misra is written, and a word opened and closed, with the keyboard alone | `promises` |

`promises` is `bun run --cwd apps/web promises`: headless Chrome on the built site, about a minute, in `ci`. It first runs on a page made to break the promises, which sends what is typed from the page, a worker and a service worker and has a picture without words, and fails unless it sees all four. `--url` checks a site that is running, such as production, through a local server that can be stopped as a network can.

What it does not show: Firefox is opened apart from it, before launch ([§@sec-launch]): on 1 January 2027, Firefox 162 on Linux scanned a ghazal on the site, and its engine worker gave the results of Bun for the 772 lines of the check, apart from the engine's version number, which the release was about to change. Safari has not been tested (#348). Bun runs on Safari's JavaScript engine, and Chrome, Node and workerd share V8, so only Firefox's engine is not compared in `ci`. axe finds only part of what WCAG asks; the rest was read by hand in `docs/evidence/ui-audit.md`.

## Legacy oracle {#sec-oracle}

The 2015 engine is the executable definition of "parity".

1. **Harness.** The engine classes (`Scansion.cs`, `codeTree.cs`, `patternTree.cs`, `Meters.cs`, `StateMachine.cs`, `HelperClasses.cs`) compiled with Mono 6.12 into a console program; the only shim is the connection string. No logic changes. Lines in, JSON out, in the modes exact per line, islah per line and whole poem, with later ones that run one stage alone (listed in `tools/oracle/README.md`; `tools/oracle/`, `bun run --cwd tools/oracle run`). Sources and dump are fetched at the pinned commit and checked by hash. About 0.2 s per line, deterministic.
2. **Database.** MySQL 5.6 loaded from the dump with the default `utf8_general_ci` collation, because lookup folding depends on it ([§@sec-legacy-data]), and with case-insensitive table names as on the original Windows server.
3. **Validation.** The four Ghalib ghazals stored with metre names in the legacy `poetry` table, plus about 50 lines chosen from published sources, must reproduce, or each difference is explained. First run on 6 December 2026 (`tools/oracle/scripts/validate.ts`, report in `docs/evidence/oracle-validation.md`): 35 of 37 stored lines reproduce; both misses are lexicon gaps. Until the 50 lines are chosen from published sources (ADR-036), the spot-check set stands in.
4. **Fallback.** Not needed: the classes compile and run unchanged under Mono on Linux (6 December 2026).
5. **Caching.** Outputs are stored per corpus line with the oracle build hash, so CI does not need MySQL on every run.

Every disagreement is classified as a *legacy bug* (new behaviour kept, rule decided), a *new bug* (fixed) or a *question for the sources* (a new issue, answered as in #183).

**A second reference.** Aruuz-Nigar [@R23] is run locally as a black box on the same corpora and its disagreements are classified the same way. Its code is GPL-3.0 and is never imported or read into Zihaf. Web tools are never part of CI (C-07); they are compared only by hand on small samples, as in [§@sec-ev-tools].

## Published sources {#sec-expert-workflow}

Published, cited work settles prosody questions; no expert is asked (ADR-036). The questions are in `docs/evidence/expert-questions.md`: licence costs, word weights, metre classes, the Hindi metre boundary and the broken test lines. Each gets one of three outcomes (#183): answered, with the author, the page and why the author is an authority; sources disagree, with the maintainer's choice and reason; or no published answer found, with where was searched. Until then, and in the last case, the handbook's answer or the engine's default stays and is marked provisional. Golden lines are copied from published worked scansions, page by page, without looking at the engine's output, and checked against the page a second time (#116). Ghalib's metre labels are Pritchett's (ADR-033). The review sheets built for an expert (`tools/review`, ADR-029) are not sent; the tool stays.

## Generated corpora {#sec-generated}

Synthetic tiling
: For each pattern, combine lexicon words whose weights tile it exactly into an in-metre line; the intended metre must be among the matches. Needs neither oracle nor expert; catches matcher and catalogue errors.

Corruption
: Replace one word of a correct line with a word of different weight, or insert or delete a short word. The broken word and the true metre are known by construction, so islah accuracy (FR-ISL-01, FR-ISL-04) is measured without manual labels.

Metamorphic
: Adding diacritics consistent with the reading, or changing whitespace and ZWNJ, must not change the verdict. A whitespace or ZWNJ variant keeps the level and the set of matched metres; a diacritic variant keeps the intended metre among the matches, since diacritics may only remove readings (R-NRM-040, R-LEX-010).

Generators use fixed seeds; every CI run rebuilds the same sets.

**Built (WP-QA-03).** `packages/data/src/generated/` holds the tiling and corruption generators; `packages/data/scripts/generated-corpora.ts` runs them in both profiles and writes `docs/evidence/generated-corpora.md`.

- **Words.** Taken from the development Ghalib text, and kept only if the engine reads one alone with a single reading from the lexicon. Words open to cross-word rules are left out: alif-wasl, ataf, izafat marks (R-CRW-010).
- **Tiling.** Covers every metre, in its pattern and in each variant form its catalogue entry lists (R-MTR-002..004), with a word boundary at each caesura; each `(=)` of a Hindi or zamzama metre is drawn as a long or two shorts (R-MTR-020). The parity profile tiles only the regular and rubai metres, as it matches the others with legacy's machines, which the oracle tests check. The extra short takes only a word ending in `-`, which both profiles accept.
- **Corruption.** Each base-form line gets one change: a word dropped, a word added, or a word replaced by one of other weights. A corruption is kept only if the line then fits no form of its metre that the profile accepts, even with `x` filling the extra short. Parity accepts both extra shorts in every metre (R-MTR-002, R-MTR-003), whatever the catalogue lists. The truth is written in the scoring script's fields (`metre`, `broken`).
- **First run (11 December 2026).** 2,990 of 2,990 tiled lines get their metre in each profile, and no corruption still fits its metre.
- **Gates.** A test runs both generators through the engine and fails on any miss. A second test breaks one metre in the catalogue artefact and expects exactly that metre's lines to miss, which shows the gate can fail.
- **Metamorphic checks (BM-ACC-08).** `packages/data/src/generated/metamorphic.ts`. The in-metre lines are the tiled lines and the development Ghalib lines in their poem's metre (Pritchett's labels, ADR-033), in each profile. A line that is not in its metre to begin with is left out. Each is varied in up to three ways: extra and doubled spaces (two between words, one at each end); a ZWNJ at the end of each word that has a letter, before its space (R-TOK-010); and the word's chosen reading's marks, where those mark the same letters (R-NRM-040). A word in izafat (R-CRW-010) keeps its own mark and is not given others, and a reading without such marks gives none, so part of the words have no diacritic variant; the report gives the counts. Whitespace and ZWNJ variants must give the same verdict, the level and the set of matched metres; a diacritic variant must keep the intended metre among its matches. Lines are taken without any ZWNJ first, so a line with and without one is the same line. The test in `packages/data/test/metamorphic.test.ts` runs all the development lines and fails when any of them breaks these conditions; it also shows that a damaged variant of each kind is reported. The diacritic check shows that correct marks do no harm, not that marks choose a reading (below).
- **Islah (BM-ACC-05).** Measured on the corruption set and on development Ghalib lines broken the same way (`docs/evidence/generated-corpora.md`, "Islah"). Against the true metre, the broken word is among the words named on 91.6% and 91.1% of the lines, and is the one named first on 69.9% and 65.8%. FR-ISL-04 asks for 90% among the words named when the metre is given, which is met. With the metre taken from the poem (R-ISL-020) the Ghalib lines reach 85.3%, which is reported without a target: for 36 of the 1,543 lines the poem settles no metre, and a line held to a family has more ways to be mended. It asked for 90% at rank 1 until the maintainer changed it on 16 December 2026, because the report shows that no method can reach that on this set. In a sher whose other line is whole, with no metre given, the words named include the broken one on 74.8% of 1,541 lines, against 34.0% for the line alone (ADR-037 has the figures it was decided on). FR-ISL-01 asks for the true metre in the first three on 95% of lines in their poem, and it is there on 97.7%; beside the other misra alone it is on 88.5%, and with no context on 52.6%, both reported. The maintainer set the goals by context on 23 December 2026.
- **Close words (BM-ACC-11).** One letter changed in each development Ghalib line, for one with other dots or one of the same sound, and the same lines as written (`docs/evidence/generated-corpora.md`, "Words the lexicon lacks"). The right word is given for 94.2% and 93.3% of the slips that make an unknown word. Of the wrong dots 19.6% make a word that is not questioned (#229), of the same sound 8.4%, and a close word is given on 9.3% of the lines as written, where nothing is wrong.
- **Izafat with no mark typed (R-CRW-012).** Measured on development Ghalib as typed and with its marks taken off, on lines with a broken word, and on lines of different poems put together (`docs/evidence/generated-corpora.md`, "Izafat with no mark typed").
- **Wrong marks (R-LEX-010).** On each in-metre development line, the first word with two readings whose marks are at odds is typed with the marks of the one the engine did not choose. The chosen reading must go, or cost more where a lexicon row of its weight has no marks, and no reading may be added. A second test turns the rule off and expects every word to fail.

## Benchmark suite

| ID | Metric | Dataset | Target or gate |
|--------------------|----------------------------------------|------------------------------------------------------------------|------------------------------|
| BM-ACC-01 | Line top-1 metre accuracy, scored by metre family | golden, in-metre lines | ≥99% (QR-01) |
| BM-ACC-02 | Ghazal metre accuracy | labelled divans | ≥99.5% |
| BM-ACC-03 | Per-word weight accuracy | golden words | reported per rule |
| BM-ACC-04 | G2P top-1 and top-3 | held-out 10% of lexicon | beats legacy heuristics |
| BM-ACC-05 | Islah localisation | corruption corpus | top-3 metre ≥95% in the poem; word among those named ≥90% with the metre given, with the mean number named; word rank 1 reported |
| BM-ACC-06 | Oracle agreement | differential, parity profile | all agreed or classified |
| BM-ACC-07 | Over-acceptance: share of broken and non-verse inputs given *fits* | trusted broken set, corruption corpus, prose; the scale benchmark's Ghalib, broken and prose sets ([§@sec-ev-scale]); for the research claims, unfiltered corruptions of held-out lines and held-out prose (ADR-027) | QR-16 |
| BM-ACC-08 | Noise robustness: verdict unchanged under realistic web noise (joined words, Arabic letters, ZWNJ, misplaced marks, ۓ) | noised golden lines | reported; no regressions |
| BM-ACC-09 | Full-line taqti: every syllable's weight right | golden lines | reported |
| BM-ACC-10 | Reading recall: the right reading is among those shown | golden lines | reported |
| BM-ACC-11 | Close words for slips (FR-ISL-07) | development Ghalib lines with a planted slip, and as written | reported |
| BM-SPD-01 | Time per stage | micro-benchmarks | reported |
| BM-SPD-02 | One line, exact | differential sample | QR-04 |
| BM-SPD-03 | 12-couplet ghazal, scan and islah | labelled sample | reported |
| BM-INT-01 | Keystroke to result | browser, 4× throttle | QR-03 |
| BM-INT-02 | First visit to first scan | cold cache, Fast 4G | QR-05 |
| BM-INT-03 | Repeat visit to first scan | warm cache | QR-05 |
| BM-SIZ-01..03 | Engine, lexicon, font size | build output | QR-06 |
| BM-SIZ-04 | Deployed file count | build output | QR-15 |
| BM-WRK-01 | Work counters | all corpora | fail if +10% vs `main` |

## Measuring improvements

The evaluation harness is built with the first, simplest engine, before the improvements. Each improvement (reading priors, metre prior, poem context, learned costs, implied izafat) is then added as a switch and measured on and off, so its effect is a number, not an assumption. Learned costs are tested on held-out poems, and also learned without the test poet to show how far they carry (ADR-027). Every benchmark result is stored with the commit that produced it.

**As built (WP-QA-02, ADR-028).** `bun run zihaf-dev bench` (`packages/data/scripts/bench.ts`) runs named variants, each an engine configuration; the default variants are the two profiles, the baseline. An improvement becomes a switch and is measured as two variants in one run. The suite reports BM-ACC-06 (on the oracle's scan fixture), *fits* on development verse and, as BM-ACC-07, on the broken set, BM-WRK-01, BM-SPD-02 and BM-SIZ-01/02, and lists the benchmarks that still need labels as not measured. `--report` writes `docs/evidence/benchmark.md`.

**Metre accuracy on development lines.** The suite also scores BM-ACC-01 on the development lines of the 168 ghazals with Pritchett's label (ADR-033), by catalogue family: right in the first match, right in any match, wrong metre and no match, in total and per labelled metre. These are development data that cost learning also reads, so the numbers are not a held-out result and do not check QR-01. `--report` also writes the wrong and unmatched lines to `docs/evidence/benchmark-ghalib-misses.tsv` for a person to check. BM-ACC-02 is scored on the same ghazals, whole and in runs of two to eight lines (R-POEM-010): 98.8% of the whole ghazals are right, under the 99.5% asked, and 100% of those whose choice is marked clear.

**As built (WP-QA-04).** The build measures what the site ships and fails over a budget (`apps/web/perf/sizes.ts`): the engine worker's script, the lexicon artefact (both brotli), the fonts and the file count (BM-SIZ-01..04). `bun run --cwd apps/web perf` runs BM-INT-01..03 in headless Chrome over the DevTools protocol, with no automation library, on a server that compresses as the host does (`apps/web/perf/serve.ts`): a fresh profile per first visit, Fast 4G as DevTools defines it, shaped by the harness's own server so that the workers' downloads share the same link, and a 4× slowdown on the page's main thread. Chrome does not slow workers through the protocol, so the engine runs at the machine's full speed; the report says so. Times are taken in the page, from navigation start or the key's own event to the frame after the result is in the DOM. Since a misra is judged when it is finished (ADR-042), BM-INT-01 times two things: a key that finishes or removes a word, to that word's sounds, and Enter, to the misra's verdict. `--report` writes `docs/evidence/browser-performance.md`. The browser run is not part of CI: its times depend on the machine. The first baseline (13 December 2026) meets every size budget and misses three timing budgets, each with an issue: keystroke to result (QR-03, #144), the repeat visit (QR-05, #145) and the first visit (QR-05, #146).

## Work counters instead of time {#sec-work-counters}

Shared CI runners vary in speed by tens of percent between runs, so time-based gates either flap or are too loose. CI therefore gates on deterministic counts from the kernel (states visited, edges relaxed, bitset operations) summed over the development corpus lines. An increase above 10% fails unless the PR acknowledges it with the `work-increase` label. Wall-clock times are still measured, base and head interleaved in the same job, and published (ADR-015). Both run in the behaviour diff's job, which already scans every line with both engines. Trie steps are not counted yet: lookup does not report its work.

## Public benchmark {#sec-public-benchmark}

After v1 (ADR-023), the golden lines, labelled divans, corruption generator and scoring script are released as an open benchmark that any tool producing the result schema (or a simple metre-per-line file) can be scored against. Peer projects are invited; proprietary services are compared only by hand on small samples (C-07).

## Published packages

`tools/release/test/install.test.ts` (WP-OPS-06) packs the three npm packages, installs them offline in an empty folder outside the repository, and checks that the command gives the same bytes in Node and in Bun and the workspace engine's result (QR-07 for the packages; [§@sec-promises] compares every runtime). It also runs the examples in the readmes, type-checks a strict user's code, and holds the engine's public names to a list.

## Release readiness

A release ships when all blocking gates pass, behaviour changes are listed in an Urdu and English changelog (`CHANGELOG.md`, WP-OPS-06), and benchmark results are attached. The first public release also needs an outcome for every open prosody question (#183), no disputed rule, *provisional* and the question's ID on each rule that rests on an unanswered default, and golden v0 at its target ([Ch. @sec-data]) (ADR-036). The first release with explanations also needs the maintainer's check of their sample (QR-12, ADR-048).
