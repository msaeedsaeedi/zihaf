# Research phase 6: licences of candidate data (R2)

Status: 2026-12-04. Each row is checked at its source unless marked. I'm not a lawyer: this is a working assessment for an open-source, GPL-2.0-only project that ships data to the browser.

## Summary

| Resource | Licence (checked) | Can we bundle it? | Can we use it at all? |
|---|---|---|---|
| Legacy Aruuz lexicon and catalogue | GPL-2.0 (upstream repo) | **Yes**: same licence, already the plan | yes |
| `urduhack/urdu-words` (150k spellings) | MIT (GitHub API) | **Yes**, with attribution | coverage tests, "is this a word" checks for typo detection |
| `nafisehNik/ganjoor-ipa-scansion` (Persian) | CC-BY-4.0 (HF API) | yes as separate data, with attribution | Persian metres shared with Urdu; catalogue cross-check |
| Urdu Wikisource text (e.g. Ghalib's diwan) | **CC BY-SA** on the transcription (page footer). The poems themselves are public domain. | as a separate test corpus, kept under CC BY-SA with attribution (link to the page and revision) | **yes**: evaluation corpus, self-training input |
| Platts, DSAL digitisation (Univ. of Chicago) | **CC BY-NC-ND 2.0** (Platts page). No bulk-download terms stated; "please contact DSAL", no address given. | **No**: NC conflicts with GPL, and ND forbids derived data such as rime keys or weights | manual reference for the expert only, unless DSAL grants permission |
| Platts, 1884 print | public domain (age) | only via our own transcription of page scans: a big job, noisy OCR | possible later, not now |
| `humair025/urdu-g2p-dictionary` (478k word→IPA) | **"other": non-commercial** (dataset card, linking to the repo's LICENSE) | **No**: NC conflicts with GPL | at most a private cross-check during development; don't train shipped models on it |
| Wiktionary Urdu (Kaikki, 9.2k words) | CC BY-SA 4.0 / GFDL | as separate data with attribution, but too small to matter | cross-check only |
| Rekhta (text, dictionary, Taqti) | Terms of Use page **unreachable** (HTTP 500). FAQ: e-books "not downloadable". | **No** | read by hand only. No scraping, no automated use of Taqti. |
| Urdu Lughat Board, Feroz-ul-Lughat, CLE/CRULP lexicons and WordNet | government copyright, commercial, or paid licence (see 07 §8) | **No** | expert's manual reference |
| Aruuz-Nigar code and data | GPL-3.0 | **No** (GPL-3.0 into GPL-2.0-only) | black-box oracle only |
| Ganjoor `GanjoorPdfToGdb`, Chandojñānam `chanda` | AGPL-3.0 | **No** | read for ideas only |

## What this means

1. **The open base is the legacy lexicon itself.** It already has vowelled forms (`Muarrab`) and origin labels on ~70% of entries, so it is the main source for weights, origins and, after work, rime keys (07 §3). There is no open Urdu pronunciation dictionary we can bundle that would replace it.
2. **Rime keys must be derived, not imported:** from `Muarrab` + spelling rules, with gaps filled by the expert. Platts would help most, so **asking DSAL for permission** to derive pronunciation fields is worth one email. That's for you to send. DSAL's About page asks people to "contact DSAL" without giving an address, so it would have to go through the University of Chicago library.
3. **Test corpora are fine.** Public-domain poetry via Wikisource can be used and redistributed with attribution under CC BY-SA. Keep it as separate data files with their own licence notice, never mixed into GPL source files.
4. **Non-commercial data is out**, even "just for training". A model or table derived from NC data and shipped in a GPL app is a licence conflict. That rules out the 478k G2P dictionary and DSAL's Platts for anything shipped.
5. **Nothing from Rekhta**, beyond a person reading it.

## Open items

- DSAL permission request (you), if we want Platts-derived fields.
- Read the `urdu-g2p` LICENSE file itself (the card only says "non-commercial") **[unchecked]**. It doesn't change the decision, since we can't ship it either way.
- Rekhta Terms of Use: retry later, by hand in a browser.
