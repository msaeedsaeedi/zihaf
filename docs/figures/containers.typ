// SPDX-License-Identifier: GPL-2.0-only
// Containers (Chapter 5). Scanning runs entirely on the user's device; one
// Worker serves the static site and runs its script for /api and /mcp only.
#import "../theme/diagrams.typ": *

#fig(spacing: (15mm, 8mm), node-width: 33mm,
  comp((0, 0), [Site UI], sub: [Astro, Preact islands], name: <ui>),
  system((0, 1), [Engine worker], sub: [engine in a Web Worker], name: <wk>),
  store((0, 2), [Cache Storage], sub: [engine, artefacts, fonts], name: <cs>),
  comp((1, 0), [Static assets], sub: [≤ 400 files], name: <sa>),
  system((1, 1), [Worker script], sub: [API, MCP, reports, cron], name: <api>),
  store((1, 2), [D1], sub: [reports, audit log], name: <d1>),
  comp((2, 0), [Repository], sub: [code, data, docs], name: <repo>),
  system((2, 1), [GitHub Actions], sub: [lint, build, test, deploy], name: <ci>),
  ext((2, 2), [npm registry], sub: [published packages], name: <npm>),
  zone((<ui>, <cs>), [User device]),
  zone((<sa>, <d1>), [Cloudflare: one Worker], name: <cf>),
  zone((<repo>, <npm>), [GitHub]),

  flow(<ui>, <wk>),
  flow(<wk>, <cs>),
  flow(<ui>, <sa>, [GET]),
  flow(<ui>, (0.5, 0), (0.5, 1), <api>, [reports], label-pos: 1.5, label-side: center),
  flow(<api>, <d1>),
  flow(<repo>, <ci>),
  flow(<ci>, <npm>, [publish]),
  main-flow(<ci>, <cf>, [deploy]),
)
