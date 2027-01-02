<div align="center">

# Zihaf · زحاف

**Find the metre of Urdu verse, and the word that breaks it.**

[![Licence: GPL-2.0-only](https://img.shields.io/badge/licence-GPL--2.0--only-1a6b5a)](LICENSE)
[![Deploy](https://github.com/msaeedsaeedi/zihaf/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/msaeedsaeedi/zihaf/actions/workflows/deploy.yml)
[![npm](https://img.shields.io/npm/v/%40zihaf%2Fcli?label=npm&color=1a6b5a)](https://www.npmjs.com/package/@zihaf/cli)

**[Open Zihaf](https://zihaf.msaeedsaeedi.com)** | [Features](#features) | [Quick start](#quick-start) | [How it works](#how-it-works) | [Status](#status) | [Documentation](#documentation)

</div>

<p align="center">
  <a href="https://zihaf.msaeedsaeedi.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/images/write-dark.png">
      <img src="docs/images/write-light.png" alt="A sher by Ghalib in Zihaf: the poem's bahr, and under each misra its feet, syllables and weights" width="680">
    </picture>
  </a>
</p>

Zihaf is a free, open tool for Urdu **taqti'** (metrical scansion) and **islah** (finding what breaks a misra's metre). Write or paste a verse, and it shows the syllables and their weights, the bahr, and the place where a misra leaves it.

It is made for poets, students and readers who want to see *why* a misra fits, and for developers who need Urdu scansion in the open. Results come from [written, numbered rules](docs/prosody/rules.md), not from a language model, so the same version always gives the same answer for the same verse.

## Features

- **Taqti'**: splits each misra into syllables and weights, and lines them up with the feet of every metre it fits.
- **The poem's bahr**: finds the metre the misras share, and marks the ones that do not fit it.
- **Islah**: points to the word where a misra breaks, and says whether the metre needs a long or a short syllable there.
- **Metre catalogue**: regular, rubai, Hindi and zamzama metres, each with its feet and weights.
- **Private and offline**: the site runs the engine in the browser. There are no accounts, and verse stays on the device unless its writer includes it in a report.
- **Urdu and English**: the whole site in both languages, with an on-screen Urdu keyboard.

## Quick start

To use Zihaf, open [zihaf.msaeedsaeedi.com](https://zihaf.msaeedsaeedi.com); there is nothing to install. On the command line, it runs in [Node](https://nodejs.org) 22 or later, and in [Bun](https://bun.sh).

Put a sher by Ghalib in `poem.txt`, one misra on each line:

```text
ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے
بہت نکلے مرے ارمان لیکن پھر بھی کم نکلے
```

```bash
npx @zihaf/cli scan poem.txt
```

```text
1: fits  ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے
   Hazaj musamman salim (hazaj-musamman-salim)  -=x=-x=x-===-==x
   Hazaj musamman mahzuf (hazaj-musamman-mahzuf, finalShort)  -=x=-x=x-===-==x
   Hazaj murabba mahzuf muzaaf (hazaj-murabba-mahzuf-muzaaf, both)  -=x=-x=x-===-==x
2: fits  بہت نکلے مرے ارمان لیکن پھر بھی کم نکلے
   Hazaj musamman salim (hazaj-musamman-salim)  -==x-x==-===x==x
   Hazaj musamman mahzuf (hazaj-musamman-mahzuf, finalShort)  -==x-x==-===x==x
poem: Hazaj musamman salim (hazaj-musamman-salim)
```

`=` is a long syllable, `-` a short one, and `x` one that can be read either way. `npm install --global @zihaf/cli` installs it as the command `zihaf`. `zihaf islah` diagnoses a misra that does not fit, `--format json` gives the full result, and `zihaf --help` lists the rest.

To use the engine in your own program, install [`@zihaf/engine`](https://www.npmjs.com/package/@zihaf/engine) and [`@zihaf/data`](https://www.npmjs.com/package/@zihaf/data).

To run it from source, you need Bun 1.5:

```bash
git clone https://github.com/msaeedsaeedi/zihaf.git && cd zihaf
bun install
bun run zihaf-dev build-data        # once, and after a change to data/
bun run zihaf scan poem.txt
```

## How it works

```mermaid
flowchart LR
  verse([Verse]) --> text[Clean and split into words]
  text --> weights[Readings and weights]
  lexicon[(Lexicon)] --> weights
  weights --> match[Match every metre]
  metres[(Metre catalogue)] --> match
  match --> rank[Rank the matches]
  rank --> poem[The poem's bahr]
  poem --> islah[Islah for a misra that does not fit]
```

The engine is one TypeScript package with no dependencies. The site runs it in a web worker, and the command line runs the same code. A word the lexicon lacks is read by a small model of spelling and sound, and marked as a guess. The [engine design](docs/chapters/06-engine-design.md) has the detail.

## In numbers

| | | Source |
|---|--:|---|
| Metres | 154 | [catalogue](data/catalogue/) |
| Feet they use | 27 | [catalogue](data/catalogue/) |
| Words and word forms in the lexicon | over 43,000 | [report](docs/evidence/lexicon-artefact.md) |
| Lines of public-domain verse used for testing, by 11 poets | over 22,000 | [corpora](data/corpus/README.md) |
| Engine download, compressed, without its data | 34 KB | [measurements](docs/evidence/browser-performance.md) |
| First visit to first result, median, on simulated 4G with the page slowed four times | 2.0 s | [measurements](docs/evidence/browser-performance.md) |

The [benchmark](docs/evidence/benchmark.md) reports how often the engine finds the right metre. Those lines were also used to build it, so they do not show how it does on verse it has not seen; the [held-out test](docs/evidence/eval-protocol.md) has not been run yet.

## Status

The site, the engine and the command line work, and the engine, its data and the command are on npm ([changelog](CHANGELOG.md)). From 1.0.0 on, results still change as words and rules are corrected: such a change raises the minor version, and one that breaks the API raises the major version.

**Known limits**

- It can be wrong: a word may be missing from the lexicon, or be read another way. Diacritics help it choose.
- It reads Urdu script only, not Roman Urdu.
- It says where a misra breaks but does not suggest a repair. That comes [after the first version](docs/adr/adr-048-repairs-and-explanations-come-after-v1.md).
- With the page slowed four times, results while typing a 24-line ghazal are sometimes slower than our target ([measurements](docs/evidence/browser-performance.md)).

**Planned, not available yet:** an HTTP API ([#56](https://github.com/msaeedsaeedi/zihaf/issues/56)) and an MCP server for AI agents ([#58](https://github.com/msaeedsaeedi/zihaf/issues/58)).

## Documentation

- [Prosody rules](docs/prosody/rules.md): what the engine does, rule by rule, with sources
- [Architecture document](docs/README.md) and the [decisions](docs/adr/) behind it
- [Evidence](docs/evidence/README.md): benchmarks and measurements
- [Research](research/README.md): papers in progress
- [Accessibility](ACCESSIBILITY.md): the target, what is checked, and how to report a barrier
- [Repository layout](CONTRIBUTING.md#repository-layout)

## Contributing

Reports of a wrong scansion, corrections with a source, and code are all welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the workflow; please follow the [code of conduct](CODE_OF_CONDUCT.md). Report a security problem privately, as [SECURITY.md](SECURITY.md) describes.

## Credit

Zihaf is an independent rebuild of [Aruuz](https://github.com/sayedzeeshan/Aruuz) (2014–15), created by **Sayed Zeeshan Asghar**. Its prosody rules, metre catalogue and lexicon started from his work. Zihaf is not a fork: the code was written anew, and the original stays credited at its source. See [NOTICE](NOTICE).

The verse in `data/corpus/` is in the public domain; most of its text comes from [Urdu Wikisource](https://ur.wikisource.org).

## Licence

The code is [GPL-2.0-only](LICENSE), the same as Aruuz. The corpus text from Wikisource is CC BY-SA 4.0, and the bundled fonts are under the SIL Open Font License; [NOTICE](NOTICE) has the detail.
