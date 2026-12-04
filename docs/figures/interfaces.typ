// SPDX-License-Identifier: GPL-2.0-only
// Interfaces around the engine (Chapter 8). Every channel returns the same
// result schema.
#import "../theme/diagrams.typ": *

#fig(spacing: (8mm, 9mm), node-width: 31mm,
  person((0, 0), [Site UI], name: <u1>),
  person((1.5, 0), [Integrators, agents], name: <u2>),
  person((3, 0), [Developers], sub: [local agents], name: <u3>),
  comp((0, 1), [Engine worker], sub: [INT-03], name: <wk>),
  comp((1, 1), [HTTP API], sub: [INT-04], name: <api>),
  comp((2, 1), [Remote MCP], sub: [INT-05], name: <mcp>),
  comp((3, 1), [CLI, stdio MCP], sub: [INT-08], name: <cli>),
  system((1.5, 2), [Engine library], sub: [INT-01 · result schema INT-02], name: <eng>, width: 48mm),
  ext((0, 3), [WebMCP tools], sub: [INT-06, later], name: <web>),
  ext((3, 3), [Static files], sub: [INT-07, from the catalogue], name: <st>, width: 36mm),

  flow(<u1>, <wk>),
  flow(<u2>, <api>),
  flow(<u2>, <mcp>),
  flow(<u3>, <cli>),
  flow(<wk>, <eng>),
  flow(<api>, <eng>),
  flow(<mcp>, <eng>),
  flow(<cli>, <eng>),
  soft(<web>, <wk>, [calls the page's worker], label-side: left),
  soft(<eng>, <st>, [build time]),
)
