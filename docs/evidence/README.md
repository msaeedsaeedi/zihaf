# Evidence

Material behind the Evidence appendix of the architecture document (`docs/appendices/f-evidence.md`), kept so anyone can check or rerun it. It is not part of the PDF.

| File | What it is |
|---|---|
| `r4-testset.json` | 50 test lines, each with an `id`, a category `cat` (`clean`, `tricky-*`, `noise-*`, `broken-*`, and non-verse cases such as `prose` and `numbers`), the text, the expected metre family `meter` and its source `src`. Expected metres were set by the maintainer and are **not yet checked by an expert**. |
| `expert-questions.md` | Questions for the prosody expert, with the handbook's answers marked as provisional defaults. |
| `tools/fetch_ghalib.py` | Downloads Ghalib's Urdu ghazals from Urdu Wikisource (public domain). |
| `tools/r4_score.py` | Scores an engine's JSONL output on the test set at metre-family level. |
| `tools/r5_analyse.py` | Ambiguity and self-training numbers from an engine's JSONL over a corpus (`--family` groups metre names roughly). |
| `tools/lexicon_stats.py` | Lexicon coverage, homographs and origin labels over a corpus. |

The scripts are plain Python 3 with no dependencies. Run them with `python3 -I`. Engine outputs and lexicon-derived files are not committed: they embed third-party data.

The full research notes (4–5 December 2026) are in git history: see the commits before the one that removed `research/`.
