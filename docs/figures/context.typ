// SPDX-License-Identifier: GPL-2.0-only
// System context (Chapter 5). Dashed boxes are external systems.
#import "../theme/diagrams.typ": *

#fig(spacing: (18mm, 7mm), node-width: 34mm,
  ext((1, 0), [Legacy Aruuz engine], sub: [test oracle, never deployed], name: <oracle>),
  person((0, 1), [Poet or learner], sub: [browser, phone], name: <poet>),
  system((1, 1.5), [Zihaf], sub: [taqti · islah · metre reference], name: <sys>,
    width: 44mm, height: 16mm),
  person((0, 2), [AI agent], sub: [MCP client], name: <agent>),
  person((2, 1), [Maintainer, expert], sub: [contributors], name: <dev>),
  ext((2, 2), [GitHub], sub: [repository, CI, triage], name: <gh>),
  ext((0.6, 3), [Cloudflare], sub: [hosting, database, bot check], name: <cf>, width: 40mm),
  ext((1.4, 3), [npm], sub: [engine, data, CLI], name: <npm>),

  flow(<poet>, <sys>, [verse, reports]),
  flow(<agent>, <sys>, [MCP, npm]),
  flow(<dev>, <gh>, [pull requests]),
  flow(<gh>, <sys>, [build, deploy]),
  soft(<oracle>, <sys>, [expected results]),
  soft(<sys>, <cf>, [runs on]),
  soft(<sys>, <npm>, [published to]),
)
