# Glossary {#sec-glossary}

## Prosody terms {.unnumbered}

| Term | Urdu | Meaning | Code name |
|------------------------|-------------------|-----------------------------------------------------------------------------------|------------------------------|
| aruuz | عروض | Prosody: the system of metres. | – |
| taqti’ | تقطیع | Scansion: syllables, weights, metre and feet of a line. | `scanLine`, `scanPoem` |
| islah | اصلاح | Correction: locating and explaining metre errors, suggesting fixes. | `islah` |
| bahr | بحر | Metre. | `Metre`, `metreId` |
| rukn, arkaan | رکن، ارکان | Foot, feet. | `feet` |
| afa'il | افاعیل | Mnemonic words naming feet (فاعلاتن, …). | `FootSpan.foot` |
| zihaf, zihafat | زحاف، زحافات | Systematic alteration(s) of a foot. | `zihafat` |
| wazn | وزن | Weight pattern of a word or line. | `weights` |
| misra | مصرع | One line (half of a couplet). | `line` |
| sher | شعر | Couplet. | – |
| ghazal | غزل | Poem of couplets in one metre with rhyme and refrain. | `scanPoem` |
| nazm | نظم | Poem in general; *nazm-e azad*: free verse, in lines of one foot and any length (R-POEM-030). | – |
| rubai | رباعی | Quatrain with its own metre family. | group `rubai` |
| qafiya | قافیہ | Rhyme. | R-QAF |
| radif | ردیف | Refrain repeated after the rhyme. | R-QAF |
| izafat | اضافت | Linking vowel *-e* between words. | R-CRW-010/011 |
| ataf | عطف | Conjunction و (*-o-*) linking words. | R-CRW-020 |
| alif-wasl | الفِ وصل | Elision of an initial alif, joining words. | R-CRW-030 |
| noon ghunna | نون غنہ | Nasalisation mark ں; adds no syllable. | R-WGT |
| do-chashmi he | دو چشمی ہ | Aspiration letter ھ; adds no syllable. | R-WGT |
| aerab | اعراب | Vowel diacritics. | diacritic constraints |
| muarrab | معرب | Word written with its diacritics. | `muarrab` |
| Hindi metre | بحرِ ہندی | Metres where a long may be replaced by two shorts. | group `hindi` |
| zamzama | زمزمہ | A related metre group with the same substitution. | group `zamzama` |

## Technical terms {.unnumbered}

| Term | Meaning |
|----------------------------------|--------------------------------------------------------------------------------------------------------------------------|
| Reading | One possible syllable-weight string for a word, with cost, source and rule IDs. |
| Lattice | DAG of readings; a vertex is a word boundary with its syllable offset and carry state ([§@sec-lattice]). |
| Pattern | One expanded variant of a metre as a fixed weight string, used by the matcher. |
| Metre family | Metres whose patterns are identical or differ only by accepted variants; choosing within a family is never an error. |
| Metre prior | Cost from a metre's frequency class, so that a line fitting only a rare metre is *not sure*. |
| Reading prior | Learned cost of a word's reading, independent of the metre. |
| Result level | *Fits*, *not sure*, *does not fit* or *not checked*: the verdict shown for a line ([§@sec-ranking]). |
| Over-acceptance | Calling a broken line or prose *fits*; measured by BM-ACC-07. |
| Bitset | Fixed-width set of patterns stored in `Uint32Array` words. |
| Glushkov automaton | NFA with one state per pattern position and no $\varepsilon$-transitions; simulated with bitsets. |
| Profile | Named configuration of rule behaviour: `parity` (legacy) or `improved`. |
| G2P | Grapheme-to-phoneme; here, predicting weights of unseen words. |
| Graphone | Joint unit of letters and weights used by the G2P model. |
| EM | Expectation–maximisation: iterative estimation with hidden variables (which reading the poet used). |
| Oracle | The 2015 engine run unchanged to produce expected outputs. |
| Behaviour diff | List of corpus lines whose result changes between two builds: the level, the metre ranked first, the metres matched, a metre's variant or its weights. Costs and diagnostics alone do not count. |
| Work counters | Deterministic counts of kernel work, used for CI performance gates. |
| Artefact | Binary or JSON file built from `data/` by CI. |
| D1 | Cloudflare's SQLite-based database. |
| Turnstile | Cloudflare's CAPTCHA alternative. |
| MCP | Model Context Protocol, a standard for exposing tools to AI agents. |
| Bun | JavaScript runtime and toolchain (package manager, test runner, bundler) used for all development tasks. |
| Island | An interactive component on an otherwise static page; here a Preact component. |
| Operation registry | The single definition of each engine operation from which every channel is generated (ADR-021). |
| Static output budget | The cap on deployed files and the rule of one page per metre (ADR-020). |
| WebMCP | Proposed browser API that lets a page register tools for in-browser agents. |
| Code Mode | Cloudflare technique that exposes MCP tools as a typed API for model-written code. |
| ULID | Sortable unique identifier used for report IDs. |
