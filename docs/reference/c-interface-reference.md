# Reference: interfaces {#sec-app-interfaces}

## Engine library (INT-01)

| Operation | Input | Output |
|------------------------------|----------------------------------------|--------------------------------------------------------------------------------------|
| Create engine | artefact buffers; optional configuration | engine, or failure on corrupt artefacts |
| Scan line | text; optional fixed readings | line result |
| Scan poem | lines; optional fixed readings | poem result |
| Islah | lines; optional line in focus | islah result |
| Metres | optional group and text query | catalogue entries |
| Metre | metre ID | catalogue entry, or none |

`createEngine` in `packages/engine/src/api/` (WP-ENG-12). Each operation takes optional configuration overrides for that call. Built so far: scan in both profiles, Hindi and zamzama included; islah, in the improved profile, returns the focus line (by default the first line off the poem's metre, or without one the first that does not fit) with the metres nearest to it and what keeps the line out of each (R-ISL-010); in the parity profile it has no candidates and an `api.islah_not_built` diagnostic (#228). A line that is not checked has no candidates, unless only a guessed word's weights stop the check (`lex.guess_unfit`). Beside them it gives the words close to one the lexicon lacks with which the line fits (R-ISL-040). In the improved profile a poem has a dominant metre and a list of the lines off it (R-POEM-010); `poemOf` gives the same for line results the caller has kept.

**Fixed readings (FR-TAQ-06).** A scan can fix a word's reading: `fixed` lists `{line, word, reading}`, indices into the poem's lines, the line result's `words` and the word's `readings` (`scanLine` takes them without `line`). The scan keeps only that reading's lattice edges for the word, in both profiles; the result still lists every reading, so a view can offer the others. A fix that names no reading is an input error: the line result carries an `inp.no_such_reading` error, also on a line that is not checked, and the fix is ignored. A second fix for the same word gives `inp.fixed_twice`; the first stands. A parity reading with the same code as the word's first has no edge of its own (legacy builds one per distinct code), so the first's edges stand for it, and `path` still names the reading chosen. A fix may also be `{line, word, izafat: false}`: the user refuses the izafat the engine would supply after the word (R-CRW-012), in the scan, the poem and islah. It goes beside a fix of the same word's reading or weights, and an izafat that is typed stays. A word the line does not have gives `inp.no_such_word`. In the parity profile, which supplies none, it changes no reading or match. The web worker rejects a fix for a line it was not sent (code `input`) and keys its line cache on a line's fixes.

**A pinned metre (R-RNK-060, FR-ISL-04).** Scan input `metre` pins one metre by its ID (configuration `metre`). The line result is `fits` with the matches in that metre's family, the same ones the unpinned scan gives, or `noFit`; in the parity profile with that metre's match alone (ADR-046). The pin is part of the configuration hash, so the web worker's line cache keeps pinned and unpinned results apart. The engine checks the ID against its catalogue and throws a `RangeError` for one it does not have; the web worker answers that with code `input`. Islah input takes `metre` too: the line is diagnosed against that metre's family, and the result is not hedged (R-ISL-020).

**Weights and feet the user gives (R-LEX-070, R-RNK-061).** A fix in `fixed` may be `{line, word, weights}` instead: the word's reading with those weights is kept, or one of source `user` is added after its own. Weights that are none, or a word the line does not have, give `inp.bad_weights` on the line result, and are ignored. The web worker refuses malformed weights (code `input`). Input `ownWords` does the same for a word in every line, and says nothing of a word no line has, since one may be written later; `ownFeet` holds the poem to a bahr the catalogue may not have, whose matches have the metre ID `own`. Both are part of the configuration hash when given; without them the hash is what it was. The parity profile takes neither: a fix with weights gives `inp.own_weights_parity`, and the two inputs are an input error. On the site they are set in the word's panel and the bahr search ([§@sec-web-views]).

| Configuration | Meaning | Default |
|------------------------------|----------------------------------------------------------------------------------------------------|--------------------------|
| `profile` | parity or improved | improved |
| `islahBudget` | maximum edits considered; a channel may set a lower ceiling (below) | 3 |
| `maxReadingsPerWord` | cap on readings kept per word, improved profile (the parity profile keeps legacy's readings) | 8 |
| `metreGroups` | regular, rubai, hindi, zamzama | all |
| `metre` | a pinned metre's ID: each line is checked against its family (parity: against it alone), and no other match is listed (R-RNK-060, FR-ISL-04); overrides `metreGroups`, which may then be empty; an ID not in the catalogue is an input error | none |
| `ownWords` | improved profile: up to 50 `{word, weights}`, each the word's weight wherever it comes (R-LEX-070); a bad weight, or two for one word, is an input error | none |
| `ownFeet` | improved profile: a bahr the user gives, 1 to 8 foot IDs, used as a pinned metre is (R-RNK-061); not together with `metre` | none |
| `language` | language of messages in text output (results carry both) | ur |
| `lookupDerived` | improved profile: suffix derivation for a word not in the lexicon (R-LEX-020, `lex.derived`) | true |
| `lookupCompound` | improved profile: split a word not in the lexicon into two known words (R-LEX-030, `lex.compound`); with `lookupModel` its letters are weighed too | true |
| `lookupNoonVariant` | improved profile: read the ں variant of a ن entry (R-WGT-050, `lex.noon_variant`) | true |
| `lookupModel` | improved profile: guess the weights of a word no other source reads (R-G2P-001, `lex.model`), when the engine was given the model artefact | true |
| `flexLists` | improved profile: the closed lists of monosyllables on the lexicon's rows (R-LEX-050): listed words as the lists say, an unlisted two-letter word long and short only at `wgt.flex_unlisted`, کہ and نہ long only at `wgt.short_listed_long` | true |
| `loanFinalShort` | improved profile: the final long vowel that legacy keeps long in an Arabic or Persian word may be short, at `wgt.loan_final_short` (R-WGT-020); off until its cost is learned (#33) | false |
| `finalCluster` | improved profile: a lexicon row whose final cluster after a long vowel is marked with a jazm ends `=-` (R-WGT-030) | true |
| `spellingVariants` | improved profile: ایک, میرا, تیرا and the inflected forms are also read as اک, مرا, ترا, at `lex.spelt_full` (R-LEX-040) | true |
| `hehAspirate` | improved profile: a word typed with ه (U+0647) after a letter that forms an aspirate is read with ہ and with ھ, the ھ spelling at `lex.heh_aspirate` where both are words (R-NRM-013) | true |
| `typedMarks` | improved profile: a mark typed inside a word removes the lexicon's readings it contradicts, and one silent on it costs `lex.unvowelled` where another agrees (R-LEX-010); in a word the lexicon lacks, marks choose among the guesses and the split; marks that fit no reading are ignored, with `lex.mark_unfit` (R-NRM-041) | true |
| `impliedIzafat` | improved profile: read an izafat where no mark is typed, between two words of Persian or Arabic origin, at `licence.izafat_implied` (R-CRW-012) | true |
| `costs` | improved profile: ranking costs, `{licence, metre, lookup, metrePrior}` (R-RNK-010, R-RNK-030); licences 1–8, metre prior 0–8; `FLOOR_COSTS` for the ablation with every cost flat | `CROSS_POET_COSTS` (learned, WP-ENG-09) |

`traceImproved(text, overrides)` returns the improved scan's lattice and metre matches for cost learning (WP-ENG-09). It is not an operation and no channel exposes it.

**Operation table.** `OPERATIONS` in `packages/engine/src/api/operations.ts` lists `scanPoem`, `islah`, `listMetres`, `getMetre` and `version`, each with its handler, result type and ceilings per channel (`worker`, `cli`, `http`, `mcp`); `checkLimits` reports a request over a ceiling; the channels call it before they run an operation, and the operations themselves enforce nothing (the HTTP API comes with WP-API-02 and MCP with WP-AGT-02). `OPERATION_SCHEMAS` in `apps/worker/src/schemas.ts` gives each operation's input and result as Zod schemas.

**Defaults and channel ceilings.** The engine default applies wherever a caller does not set a value. Each channel's ceiling is part of the operation's limits in the registry (ADR-021) and is checked before the engine runs; a request above it is rejected with a problem-details error, never silently lowered. The page sends the worker the first 1,000 lines of a longer poem and tells the user (FR-TAQ-02).

| Setting | Engine default | Web worker, CLI | HTTP API, remote MCP |
|------------------------------|----------------|------------------|----------------------------|
| `islahBudget` | 3 | ≤3 | ≤2 (Worker CPU limit) |
| Lines per request | – | ≤1,000 | ≤24 |
| Characters per request | – | – | ≤4,000 |

## Worker messages (INT-03)

The engine worker is one more channel over the operation table (ADR-021). The types are in `apps/web/src/engine/protocol.ts`; the page uses them through `engine` in `apps/web/src/engine/index.ts` (WP-WEB-02).

| Message | Direction | Content and behaviour |
|----------------------|--------------------|------------------------------------------------------------------------------------------------------------------|
| `init` | UI to worker | The site root. The worker takes each artefact its script was built with from Cache Storage or the network, or, if one cannot be had, each one a fresh `version.json` names (ADR-044), checks every file against its SHA-256, and keeps only the current files in the cache. Sent once. |
| `run` | UI to worker | Request ID, operation (`scanPoem` or `islah`) and the operation's input. Checked against the `worker` ceilings. Latest request wins: a newer `run` supersedes the one waiting or running. Requests sent while loading wait, and only the latest runs. |
| `cancel` | UI to worker | Request ID; the request stops at its next pause. |
| `update` | worker to UI | `loading` with bytes loaded and total (uncompressed), then `ready` with the versions, the catalogue's metres for the metre pin (sent once here, so listing metres never supersedes a scan) and the SHA-256 of each artefact loaded, for the hourly update check. Offline, a worker whose own files are not kept yet loads by the last manifest that was (FR-UI-03). |
| `result` | worker to UI | Request ID, operation, result, and how many lines were computed; the rest came from the line cache. |
| `error` | worker to UI | Request ID (none for a load failure) and a code: `superseded`, `cancelled`, `input` (over a ceiling or malformed), `load` (artefacts could not be loaded; every later request gets it too), `internal`. |

`scanPoem` goes through the line cache: a line's result is kept by its text and the hash of the resolved configuration (2,000 lines, least recently used first), so an edit rescans only the edited lines (FR-TAQ-04); the poem's metre is chosen again from the kept lines (R-POEM-010). A long scan pauses every 8 ms to let a newer request in; islah uses the kept scan and runs to the end (5 to 7 ms for one line of a poem of 200 or 1,000 lines), and its result is then dropped if it was superseded. On the page side, a newer `run` rejects the older promise at once with code `superseded`, so a view never shows a stale answer.

## HTTP API (INT-04)

Base path `/api/v1`; JSON; errors as problem details [@R14]; versions in a response header; OpenAPI at `/api/v1/openapi.json`.

| Endpoint | Verb | Purpose | Limits (target) |
|------------------------------|----------|----------------------------------------------------------------------------------|----------------------------------|
| `/scan` | POST | lines to poem result | ≤24 lines, 4,000 chars |
| `/islah` | POST | lines (+ focus) to islah result | ≤24 lines; budget ≤2 |
| `/metres`, `/metres/{id}` | GET | catalogue entries | static, cacheable |
| `/version` | GET | manifest | – |
| `/reports` | POST | report intake; bot-check token required | 5/min per client; 4 KB |

`GET` endpoints and `/scan`, `/islah` allow any origin; `/reports` only the site's origin.

**Built (WP-API-01).** The Worker script (`apps/worker/src/`, Hono) runs for `/api/*` and for a file the server does not have (ADR-054); every other path is a static asset. `POST /api/v1/reports` takes `kind`, `versions` (engine, lexicon, catalogue, g2p, config), `output` (the engine's result without text: level, each match's metre ID, variant and weights, each word's reading weights), `consent`, and optionally `text`, `word` and `note` (each refused without consent, QR-10), `expected` (a metre ID or weights, never free text), and the Turnstile token `turnstile`; versions are IDs and hashes, never free text. In order it checks the origin, 4 KB (a body is never read past it), 5 a minute per client (the address is the limiter's key, never stored), the shape and the token, then stores the report and an audit entry and answers 201 with the report's ID. The token is checked as Turnstile's integration guide asks: form-encoded siteverify with a 10 s limit, accepted only when it succeeded, carries the action `report`, and was made on the host the request reached (the Worker serves the site, so previews need no list). Intake opens only with all three protections bound (D1, the Turnstile secret, the rate limiter); without any of them it answers 503. Other `/api/*` paths are 404 for now; the public endpoints are WP-API-02 (#56).

## MCP tools (INT-05, INT-06)

| Tool | Input | Output |
|------------------------|----------------------------------------------|--------------------------------------------------------------------------------------|
| `scan_poem` | lines (one line is fine) | poem result and a short text summary |
| `islah` | lines; optional focus | islah result |
| `list_metres` | optional group and query | catalogue entries |
| `get_metre` | metre ID | catalogue entry with examples |

Tool descriptions state that verdicts come from a deterministic engine and that agents should not alter weights.

## Static files (INT-07)

`/llms.txt` (what the site is and how to use it; the API and MCP once they exist, #56, #58); `/llms-full.txt` (every metre in one Markdown file); `/metres.json`; `/api/v1/openapi.json` (with the API, #56); `/version.json`. No per-metre Markdown copies (ADR-020).

**Built (WP-AGT-01).** Each site build writes `llms.txt`, `llms-full.txt` and `metres.json` (`apps/web/integrations/agent-files.ts`) from the catalogue's TSVs, and fails if the catalogue artefact it ships was made from other rows. They are in English, with the Urdu names. They are cached for five minutes; the service worker does not keep them.

| Field of `/metres.json` | Content |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| `schema` | Link to the JSON Schema at the commit the site was built from (a build outside CI, which knows no commit, links to `main`): `packages/engine/schema/metres.schema.json`, generated from `apps/worker/src/metres-file.ts`. The build checks the file against it. |
| `contract` | A whole number, 1 now. It goes up when a field is removed or changes meaning; a new optional field keeps it. |
| `catalogue` | `sha256` and `format` of the catalogue artefact, as in `/version.json`: when the hash changes, the content did |
| `licence`, `source` | GPL-2.0-only; the catalogue in the repository |
| `notation` | The signs in patterns: long, short, a long that may be two shorts, the foot separator and the caesura |
| `feet` | The feet the metres use: `id`, `nameUr`, `nameEn`, `pattern` |
| `metres` | `id`, `nameUr`, `nameEn`, `aliases`, `group`, `family`, `zihafat`, `frequency`, `feet`, `pattern`, `caesura`, `variants`, as App. B describes the columns |

The legacy columns, the notes and the superseded entries are left out. Metre IDs may still change before launch (#265) and are stable from then on.

## CLI (INT-08)

| Command | Purpose |
|------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| `zihaf scan [file]` | Scan lines from a file or standard input; JSON or text; profile option |
| `zihaf islah [file]` | Diagnose; focus line and edit budget options |
| `zihaf metres` | List the catalogue, optionally by group |
| `zihaf mcp` | MCP server over standard I/O for local agents |

Built so far (`apps/cli`, run as `bun run zihaf …` in a checkout): `scan`, `islah`, `metres`, and `version`, which prints the versions of the engine, artefacts and configuration. `mcp` is not built yet (WP-AGT-02) and is an unknown command until then. The command is the same in a checkout and on npm (ADR-052).

- **Input.** A file, or standard input when no file is named or the file is `-`. One poem line per input line; blank lines are skipped, and text output numbers lines as in the input and ends with the poem's metre and the lines off it. `--focus` takes such a line number.
- **Options.** `--profile`, `--groups`, `--max-readings` (scan) and `--budget` and `--metre` (islah) set the configuration. Values outside the table above, or input over the CLI's ceilings, are refused, never cut down.
- **Output.** `--format json` prints the engine's result unchanged (`PoemResult`, `IslahResult`, the metre entries, `Versions`; the schema tests in `apps/worker` check those against the schema). Text output is for reading and is not a stable format.
- **Artefacts.** Read by `loadArtefacts` of `@zihaf/data` from `packages/data/dist`, or `--data dir`. Each file must match the size and SHA-256 in `version.json`.
- **Exit codes.** 0 done; 1 failed (unreadable input, missing or corrupt artefacts, unknown metre); 2 usage error. A line that does not fit is a result, not a failure.

- **On npm.** The published command runs in Node 22 or later and in Bun, with the data of `@zihaf/data` (WP-OPS-06).

**The repository's own jobs** are another command, `zihaf-dev` (`tools/dev`, run as `bun run zihaf-dev …`), which is never published (ADR-052). It runs the scripts of `packages/data/scripts` and returns their exit code; a usage error is 2.

| Command | Purpose |
|------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| `zihaf-dev build-data` | Build the artefacts from `data/` into `packages/data/dist` |
| `zihaf-dev lint` | Lint the lexicon, catalogue and corpus |
| `zihaf-dev diff` | Behaviour diff against a git ref |
| `zihaf-dev bench` | Benchmarks and work counters |

The comparison with the oracle is not a `diff` mode: it runs in the parity tests on the oracle's recorded outputs ([§@sec-oracle]).

Packages: `@zihaf/engine`, `@zihaf/data` and `@zihaf/cli`, always of one version. `@zihaf/engine` exports what `packages/engine/src/index.ts` names, in the workspace too; `@zihaf/engine/internal` is for the workspace only and is not published (ADR-052); `@zihaf/data` exports `loadArtefacts`, and its files under `dist/`.
