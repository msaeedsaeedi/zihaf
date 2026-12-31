// SPDX-License-Identifier: GPL-2.0-only
// Packages and allowed dependencies (Chapter 5); arrows point from user to
// dependency.
#import "../theme/diagrams.typ": *

#fig(spacing: (12mm, 10mm), node-width: 36mm,
  comp((0, 0), [apps/web], sub: [React site, engine worker], name: <web>),
  comp((1, 0), [apps/worker], sub: [API, MCP, reports, cron], name: <wrk>),
  comp((2, 0), [\@zihaf/cli], sub: [CLI, stdio MCP], name: <cli>),
  system((1, 1), [\@zihaf/engine], sub: [kernel, shell, operations], name: <eng>, width: 44mm),
  store((0, 2), [\@zihaf/data], sub: [build, artefacts, bench, diff], name: <dat>),
  ext((2, 2), [tools/\*], sub: [oracle, corpus, review, deps], name: <tools>),

  flow(<web>, <eng>),
  flow(<wrk>, <eng>),
  flow(<cli>, <eng>),
  flow(<dat>, <eng>, [build reuses shell]),
  soft(<web>, <dat>, [loads artefacts], label-side: center),
  soft(<tools>, <eng>),
)
