# Zihaf · زحاف

An open, explainable engine for Urdu **taqti'** (scansion) and **islah** (diagnosis of metre errors), rebuilt from [Aruuz](https://github.com/sayedzeeshan/Aruuz) by Sayed Zeeshan Asghar.

> **Status:** architecture baseline done (document 1.0, MS-0). Engine development has started; nothing is released yet.

## What it will do

- **Taqti'**: split each line into syllables and weights, and find the metres it fits, with feet aligned to syllables.
- **Islah**: for a line that fits no metre, find the nearest metre, and point to the word that breaks it. Explaining why and suggesting what would fit come after v1.
- **Metre reference**: every metre with its feet, weights and family, in the bahr dialog.
- Runs in the browser and works offline. Also available as an npm package, a CLI, an HTTP API and an MCP server for AI agents.

## Repository

| Path | Contents |
|---|---|
| [`packages/engine/`](packages/engine/) | The engine (`@zihaf/engine`): so far the matching kernel prototype and its reference matcher |
| [`apps/`](apps/) | The site (`web`), the Worker (`worker`) and the `zihaf` command (`cli`) |
| [`packages/data/`](packages/data/) | Data models, the artefact build, the data lint and evaluation (`@zihaf/data`) |
| [`tools/oracle/`](tools/oracle/) | The 2015 Aruuz engine run unchanged in Docker, as the parity oracle; the legacy migration and the parity generators |
| [`tools/corpus/`](tools/corpus/) | Fetches the corpora from their pinned sources |
| [`docs/`](docs/) | Software architecture document (Markdown → PDF with Quarto, built in Docker); see [docs/README.md](docs/README.md) |
| [`.github/`](.github/) | CI workflows, issue and PR templates, CODEOWNERS |

The code is a Bun workspace; each package has its own scripts, and Turborepo runs them (ADR-032). To check everything: `bun install && bun run check`. `bun install` also installs the commit-message hook (Lefthook and commitlint).

## Read the architecture document

Every change under `docs/` is built in CI, and the PDF is attached to the workflow run as an artifact. To build it locally (needs Docker):

```bash
bun run --cwd docs pdf    # output: docs/build/main.pdf
```

## Credit

Zihaf is an independent rebuild of **Aruuz** (2014–15), created by **Sayed Zeeshan Asghar**. The prosody model, the metre catalogue and the lexicon come from his work. See [NOTICE](NOTICE) for details. This repository is not a fork and does not carry the upstream history. The original code stays credited at its source.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and commit conventions, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## Licence

[GPL-2.0-only](LICENSE), the same as Aruuz.
