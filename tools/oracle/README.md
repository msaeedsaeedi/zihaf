# Legacy oracle

The 2015 Aruuz engine, run unchanged, as the executable definition of "parity" (WP-ORC-01, ADR-010, architecture document §11 "Legacy oracle").

You need Docker. Nothing else.

```bash
bun run --cwd tools/oracle run exact < lines.txt > out.jsonl
```

| Mode        | What it runs                                                                                                                                                                                                                                                                                     | Output                                                                                                                                                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `exact`     | Each input line on its own, fixed metres. Same flags as the site's taqti controller (fuzzy off, free verse off).                                                                                                                                                                                 | One JSON object per input line                                                                                                                                                                                                                                                    |
| `fuzzy [N]` | Each line on its own, islah, `errorParam` N (default 4, which the site used below four lines).                                                                                                                                                                                                   | One JSON object per input line                                                                                                                                                                                                                                                    |
| `poem`      | All lines together, fixed metres.                                                                                                                                                                                                                                                                | One JSON object                                                                                                                                                                                                                                                                   |
| `assign`    | Legacy `assignCode` on one lexicon reading per line: word, syllables, languages joined by `\|`, and `1` if derived (`0` otherwise), separated by tabs. Needs no database.                                                                                                                        | One JSON object per input line; `results` is the weight string                                                                                                                                                                                                                    |
| `words`     | Each line on its own: every word's codes after lookup, guesswork and the cross-word rules. With one word per line only izafat (R-CRW-010/011) can apply: it changes a word ending in zer, hamza or ۂ.                                                                                            | One JSON object per input line; `results` lists `word`, `codes` and legacy `ids` (`-1` for guesswork)                                                                                                                                                                             |
| `guess`     | As `words`, against an empty copy of the lexicon tables (database `empty`), so every word goes through the guesswork (R-G2P-900) and no lookup, suffix derivation or compound split applies. The per-word izafat rule still runs on a word ending in zer, hamza or ۂ.                            | As `words`                                                                                                                                                                                                                                                                        |
| `crossword` | The cross-word rules alone (`Scansion.cs:3749–4002`) on readings given in the input: per line, words separated by TAB, each `word\|length\|ids\|codes` with ids and codes joined by `,` (at least one code). `Scan` keeps a word's codes when it has some, so no lookup runs. Needs no database. | One JSON object per input line; `results` lists `word`, `codes` and `graft` (alif-wasl readings)                                                                                                                                                                                  |
| `metre`     | Legacy matching (`codeTree.cs`, `Scansion.cs:326–407`) on readings given as for `crossword`: the cross-word rules run, then `findMeter` over every reading path. Needs no database.                                                                                                              | One JSON object per input line; `results` lists each reading path legacy returns, in its order: `refs` (code index per word; alif-wasl readings count after the word's own codes), `codes`, and `meters` (legacy metre indices; 141 and above are the Hindi and zamzama machines) |
| `scan`      | A raw line as the site takes it: line cleaning, dictionary lookup, derivation and guesswork (`Scan`), the cross-word rules and `findMeter`. Needs the database.                                                                                                                                  | As `metre`                                                                                                                                                                                                                                                                        |
| `down`      | Stops and deletes the database container and volume.                                                                                                                                                                                                                                             | –                                                                                                                                                                                                                                                                                 |

The first run builds two images and loads the dump into MySQL (about two minutes). Later runs start in a few seconds. Scanning takes about 0.2 s per line, because the legacy code opens a MySQL connection for each word lookup. Repeated runs give byte-identical output.

## Output

Each object has the 1-based input line number `n`, the `text`, then either `results` or `error`, and the oracle version `oracle` (`aruuz@058fcd6+driver@6`; driver 3 added `assign`, `words` and `guess`, driver 4 `crossword`, driver 5 `metre`, driver 6 `scan`; the other modes give the same results as before). An empty line gives `"results": []`.

- **`exact`**: one result per matched metre: `meter` (legacy name), `feet`, `words` (`word`, `code`, `muarrab` for the chosen reading) and `feetList`.
- **`fuzzy`**: one result per candidate metre: `meter`, `score` (legacy edit distance), `feet`, `words` (`word`, `code`, `original`, `error`), `meterSyllables`, `codeSyllables`.

Codes use the legacy notation: `=` long, `-` short, `x` flexible.

## How it is built

- **`db/`**: MySQL 5.6 with the dump `DB/AruuzDB.sql` at commit `058fcd6`, checked by SHA-256. The server runs utf8 with `utf8_general_ci`, the dump's default, because lookup folding depends on the collation. Table names are case-insensitive (`lower_case_table_names=1`), as on the original Windows server: the legacy code queries both `Plurals` and `plurals`.
- **`engine/`**: Mono 6.12. Six legacy files (`Scansion.cs`, `codeTree.cs`, `patternTree.cs`, `Meters.cs`, `HelperClasses.cs`, `StateMachine.cs`) are downloaded at the same commit, each checked by SHA-256, and compiled with MySql.Data 6.6.5, the version the site referenced.
  - `Shim.cs` replaces the one web dependency, the controller holding the connection string.
  - `Driver.cs` calls the legacy classes the way the 2015 controllers did and writes JSON.
  - No legacy logic is changed.
- Base images are pinned by digest.

Nothing from Aruuz is committed here. The dump also holds site data with personal information. It stays inside the local database container. The legacy code reads the lexicon tables and also records unknown words in the `unassigned` table. It reads that table only to avoid duplicate rows, so results don't depend on earlier runs. Never commit oracle output for the private `inputdata` lines (C-05).

## Assumptions

- The original server's character set was utf8. The dump declares utf8 for every table, and the site served Urdu correctly. If oracle results ever look like encoding failures, check this first.
- The oracle reproduces the 2015 code, not the live aruuz.com (§3).

## Weight parity

`bun run --cwd tools/oracle parity:weights` runs `assign` on every lexicon reading of the pinned dump and on seeded random readings, and `guess` on seeded random unknown words. It writes the legacy weights that lint L-12 compares with (`data/lexicon/migration/legacy-weights.tsv`), the engine's parity fixtures (`packages/engine/test/fixtures/weights-*.tsv`) and the report `docs/evidence/weights-parity.md` (WP-ENG-03).

## Cross-word parity

`bun run --cwd tools/oracle parity:keyboard` needs no Docker: it runs the 2015 site's phonetic keyboard (`Aruuz.Website/Content/keyboard.js` at `058fcd6`, fetched and SHA-checked, or a local copy given as an argument) with a stand-in for jQuery, presses every printable ASCII key, and writes what it types to `apps/web/test/fixtures/keyboard-legacy.json` (FR-UI-02, WP-WEB-06).

`bun run --cwd tools/oracle parity:crossword` runs `crossword` on seeded random lines and writes the engine's parity fixture `packages/engine/test/fixtures/crossword.jsonl` (WP-ENG-04). `bun run --cwd tools/oracle parity:metre` does the same with `metre` for the matcher (WP-ENG-05): `packages/engine/test/fixtures/metre.jsonl`. `bun run --cwd tools/oracle parity:scan` runs `scan` on Mir's lines in `data/corpus/differential.tsv` and the spot-check set (WP-ENG-06): `packages/data/test/fixtures/scan.jsonl`.

## Validation

```bash
bun run --cwd tools/oracle validate > docs/evidence/oracle-validation.md
```

This runs the oracle on the four Ghalib ghazals stored with metre names in the legacy `poetry` table and on the spot-check set, and writes a Markdown report (WP-ORC-02). The committed report also has a hand-written section that explains each difference. Keep it when you regenerate the report.
