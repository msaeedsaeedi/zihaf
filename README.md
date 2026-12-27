# Zihaf · زحاف

A free, open tool for Urdu **taqti'** (metrical scansion) and **islah** (finding the word that breaks a misra's metre). It is an independent rebuild of [Aruuz](https://github.com/sayedzeeshan/Aruuz) by Sayed Zeeshan Asghar.

> **Status:** the engine, the site and the command line work, and the first release is being prepared. There is no published version yet. The npm package, the HTTP API and the MCP server are planned, not available.

## What it does

- **Taqti'**: splits each misra into syllables and weights, and finds the metres it fits, with each foot under its syllables.
- **Whole poems**: finds the bahr the misras share, and shows which misras do not fit it.
- **Islah**: for a misra that fits no metre, points to the place where the metre breaks. Suggesting a repair is planned for after the first version ([ADR-048](docs/adr/adr-048-repairs-and-explanations-come-after-v1.md)).
- **Metres**: shows each metre with its feet, weights and family.

The site runs the engine in the browser: it works offline and needs no account, and the verse stays on the device unless its writer sends it in a report.

The engine is deterministic and follows [written rules](docs/prosody/rules.md); it does not use a language model. It can still be wrong: a word may be missing from the lexicon, or be read another way.

## Try it on the command line

You need [Bun](https://bun.sh). In a copy of the repository:

```bash
bun install
bun run zihaf build-data        # once, and after a change to data/
bun run zihaf scan poem.txt     # one misra on each line
```

`bun run zihaf --help` lists the other commands.

## Not available yet

| Planned | Issue |
|---|---|
| npm package | [#194](https://github.com/msaeedsaeedi/zihaf/issues/194) |
| HTTP API | [#56](https://github.com/msaeedsaeedi/zihaf/issues/56) |
| MCP server for AI agents | [#58](https://github.com/msaeedsaeedi/zihaf/issues/58) |

## Repository

| Path | Contents |
|---|---|
| [`packages/engine/`](packages/engine/) | The engine (`@zihaf/engine`): text, weights, metre matching, ranking, poems and islah. It has no dependencies |
| [`packages/data/`](packages/data/) | Data models, the artefact build, the data lint and evaluation (`@zihaf/data`) |
| [`data/`](data/) | The lexicon, the metre catalogue and the corpora |
| [`apps/`](apps/) | The site (`web`), the Worker that serves it and takes reports (`worker`) and the `zihaf` command (`cli`) |
| [`docs/`](docs/) | The architecture document, the decisions (ADRs) and the prosody rules; see [docs/README.md](docs/README.md) |
| [`research/`](research/) | Research papers; see [research/README.md](research/README.md) |
| [`tools/`](tools/) | The 2015 Aruuz engine run unchanged in Docker, to compare results with; the corpus fetcher; review sheets; the check of dependencies between packages |
| [`.github/`](.github/) | CI workflows, issue and PR templates, CODEOWNERS |

The code is a Bun workspace; each package has its own scripts, and Turborepo runs them (ADR-032). To check everything: `bun install && bun run check` (one check needs Node 22.18 or later). `bun install` also installs the commit-message hook (Lefthook and commitlint).

## Read the architecture document

Every change under `docs/` is built in CI, and the PDF is attached to the workflow run as an artifact. To build it locally (needs Docker):

```bash
bun run --cwd docs pdf    # output: docs/build/main.pdf
```

## Credit

Zihaf is an independent rebuild of **Aruuz** (2014–15), created by **Sayed Zeeshan Asghar**. Its prosody rules, metre catalogue and lexicon started from his work. See [NOTICE](NOTICE) for details. This repository is not a fork and does not carry the upstream history. The original code stays credited at its source.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and commit conventions, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) for reporting vulnerabilities. For anything else, open an issue.

## Licence

[GPL-2.0-only](LICENSE), the same as Aruuz.
