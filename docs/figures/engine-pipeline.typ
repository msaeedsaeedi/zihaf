// SPDX-License-Identifier: GPL-2.0-only
// The engine pipeline (Chapter 6): stages 1-7 run per line, stage 8 per poem.
#import "../theme/diagrams.typ": *

#let st(pos, n, title, sub, name) = comp(pos, [#step(n)#h(4pt)#title], sub: sub, name: name)

#fig(spacing: (8mm, 9mm), node-width: 32mm,
  st((0, 0), 1, [Normalise], [Unicode and letter forms], <s1>),
  st((1, 0), 2, [Tokenise], [words and constraints], <s2>),
  st((2, 0), 3, [Readings], [lexicon or model], <s3>),
  st((3, 0), 4, [Lattice], [cross-word rules], <s4>),
  st((3, 1), 5, [Match], [all metres at once], <s5>),
  st((2, 1), 6, [Rank], [licence costs], <s6>),
  st((1, 1), 7, [Islah], [only if no match], <s7>),
  st((0, 1), 8, [Poem], [dominant metre], <s8>),
  store((2, -1), [Lexicon], sub: [\+ unknown-word model], name: <lex>),
  store((3, 2), [Catalogue], sub: [metre masks], name: <cat>),
  zone((<s1>, <s4>, <s5>, <s8>), [Per line (1–7), per poem (8)]),

  flow(<s1>, <s2>), flow(<s2>, <s3>), flow(<s3>, <s4>), flow(<s4>, <s5>),
  flow(<s5>, <s6>), flow(<s6>, <s7>), flow(<s7>, <s8>),
  soft(<lex>, <s3>),
  soft(<cat>, <s5>),
)
