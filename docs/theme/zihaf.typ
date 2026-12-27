// SPDX-License-Identifier: GPL-2.0-only
// zihaf.typ -- document theme for the Zihaf design document.
// Quarto's Typst format loads it through the partials in theme/typst/; the
// Lua filter (theme/zihaf.lua) emits calls to the z* functions defined here.
// Diagrams are Typst too: figures/*.typ, drawn with the helpers in theme/diagrams.typ.

// ------------------------------------------------------------------ metadata
// Single source: meta/document.yml.
#let doc-info = yaml("../meta/document.yml")
#let meta(key) = doc-info.at(key)
// The commit the PDF is built from, written by scripts/pdf.ts.
#let build-info = json("../meta/build.json")

// ------------------------------------------------------------------ colour
#let ink = rgb("#16202B")
#let body-c = rgb("#1F2933")
#let accent = rgb("#1F5FA6")
#let accentdark = rgb("#17497F")
#let accenttint = rgb("#EAF1F9")
#let muted = rgb("#66727F")
#let faint = rgb("#98A2AD")
#let rule-c = rgb("#D5DBE1")
#let panel = rgb("#F4F6F8")
#let good = rgb("#1D7A4F")
#let warn = rgb("#A15C07")
#let bad = rgb("#B42318")
#let plum = rgb("#6941C6")

// ------------------------------------------------------------------ fonts
// The sizes come from the original LaTeX version of this theme, so the page
// looks the same: nominal sizes on an 11pt scale (small 10pt, footnotesize
// 9pt, scriptsize 8pt); the serif is set at 0.95 and running sans text (sf) at
// 0.83 of nominal, to match the serif's x-height; headings and labels use
// Inter at nominal size. Every line box is exactly 1em tall (see zihaf-doc),
// so a leading of "pitch - size" gives a fixed baseline-to-baseline pitch.
#let serif = "Source Serif 4"
#let sans = "Inter"
#let mono = "JetBrains Mono"
#let nastaliq = "Noto Nastaliq Urdu"
#let naskh = "Noto Naskh Arabic"
#let sfx = 0.83
#let body-size = 10.45pt      // 11pt x 0.95
#let body-pitch = 15.23pt     // 13.6pt x 1.12 (\linespread)
#let parskip = 0.62 * body-size
#let small = 10pt
#let footnotesize = 9pt
#let scriptsize = 8pt

#let labelfont(size, fill: accent, body) = text(font: sans, weight: "medium", size: size,
  tracking: 0.04em, fill: fill, upper(body))
#let headfont(size, body, fill: ink) = text(font: sans, weight: "semibold", size: size, fill: fill, body)
#let sf(size, body, ..args) = text(font: sans, size: size * sfx, ..args, body)

// ------------------------------------------------------------------ inline notation
#let zid(body) = box(sf(small, weight: "medium", fill: accentdark, body))
// Ligatures off: JetBrains Mono would join "==" into one long bar.
#let zwt(s) = box(text(font: mono, size: body-size * 0.82, fill: ink, ligatures: false,
  features: (calt: 0), s))
#let zcode(s) = box(text(font: mono, size: small * 0.95 * 0.82, s))
#let zurn(s) = box(text(font: naskh, lang: "ur", dir: rtl, size: body-size * 0.92,
  s.split("·").join(text(font: sans, fill: faint)[#h(0.17em)·#h(0.17em)])))
#let zur(s) = box(text(font: nastaliq, lang: "ur", dir: rtl, size: body-size * 0.92, s))

#let badge-colours = (
  must: (bad, "Must"), should: (warn, "Should"), could: (accent, "Could"), later: (muted, "Later"),
  accepted: (good, "Accepted"), proposed: (warn, "Proposed"), superseded: (muted, "Superseded"),
  hi: (bad, "High"), med: (warn, "Med"), lo: (good, "Low"),
  verified: (good, "Verified"), unverified: (warn, "Unverified"), target: (accent, "Target"),
  TBD: (bad, "TBD"),
)
#let zbadge(kind, label: none) = {
  let (c, l) = badge-colours.at(kind)
  box(fill: c.lighten(91%), radius: 1.5pt, inset: (x: 2.5pt, y: 1.6pt), baseline: 1.6pt - 0.2 * 6.2pt,
    labelfont(6.2pt, fill: c, if label != none { label } else { l }))
}

#let zcite(id) = link(label("ref-" + id), [\[#id\]])

// ------------------------------------------------------------------ blocks
// Run-in paragraph heading ("Lifecycle." in \headfont\small).
#let zpara(label) = headfont(small, label + ".") + h(0.6em)

// Callout boxes: small serif, 13.2pt pitch, no extra space between paragraphs;
// title in the label font at scriptsize.
#let box-text(body) = {
  set text(size: small * 0.95)
  set par(leading: 13.2pt - small * 0.95, spacing: 13.2pt - small * 0.95)
  set list(spacing: 13.2pt - small * 0.95 + 0.25 * small)
  set enum(spacing: 13.2pt - small * 0.95 + 0.25 * small)
  show list: set block(above: 9pt, below: 9pt)
  show enum: set block(above: 9pt, below: 9pt)
  body
}
#let callout(fill: none, stroke: none, title: none, body) = block(
  width: 100%, fill: fill, inset: (x: 10pt, top: 8pt, bottom: 8pt), breakable: true,
  stroke: stroke, above: 1em + parskip, below: 1em + parskip,
  box-text[#if title != none { block(below: 7pt, title) }#body])

#let zbox(kind, title: none, body) = {
  let (fill, edge, tc, default) = (
    keybox: (accenttint, accent, accent, "Key point"),
    notebox: (panel, faint, muted, "Note"),
    warnbox: (warn.lighten(94%), warn, warn, "Caution"),
  ).at(kind)
  callout(fill: fill, stroke: (left: 2pt + edge),
    title: labelfont(scriptsize, fill: tc, if title == none { default } else { title }), body)
}

#let procedure-counter = counter("zihaf-procedure")
#let zsteps(title, body) = {
  procedure-counter.step()
  callout(stroke: (left: 2pt + accent, rest: 0.5pt + rule-c), title: context [
    #labelfont(scriptsize, [Procedure #counter(heading).get().first().#procedure-counter.get().first()])
    #h(1em)#headfont(footnotesize, title)],
    { set enum(indent: 0pt, body-indent: 0.8em); body })
}

#let zadr(id, title, status, body) = callout(stroke: 0.5pt + rule-c,
  title: [#labelfont(scriptsize, fill: accentdark, id)#h(1em)#headfont(footnotesize, title)#h(1fr)#zbadge(status)],
  body)
#let zadrpart(name) = labelfont(scriptsize, fill: muted, name) + h(0.5em)

#let zverse(s) = align(center, block(above: 1em + parskip, below: 1em + parskip,
  text(font: nastaliq, lang: "ur", dir: rtl, size: 14pt * 0.92, s)))

// Group row inside a table (the filter makes it one cell spanning all columns).
#let zgroup(body) = headfont(scriptsize, fill: accent, upper(body))

#let zrefs(body) = block(above: 1em)[
  #set text(size: small * 0.95)
  #set par(justify: false, leading: 12pt - small * 0.95, spacing: 12pt - small * 0.95 + 0.35 * small)
  #body
]
#let zref(id, body) = grid(columns: (12mm, 1fr),
  [#sf(small, weight: "medium", fill: accentdark)[\[#id\]] #label("ref-" + id)],
  body)

// ------------------------------------------------------------------ parts and appendices
#let part-counter = counter("zihaf-part")
#let in-appendix = state("zihaf-appendix", false)
#let chapter-top = 23pt   // text top to the chapter label's line box
#let part(title) = {
  pagebreak(weak: true)
  part-counter.step()
  [#metadata((kind: "part", title: title)) <zihaf-part>]
  block(inset: (top: chapter-top + 62mm), below: 0pt)[
    #context labelfont(small, [Part #numbering("I", part-counter.get().first())])
    #v(16pt)
    #headfont(30pt, title)
  ]
  pagebreak()
}
#let appendices(title, hide-parent: true, body) = {
  [#metadata((kind: "appendices")) <zihaf-appendices>]
  in-appendix.update(true)
  counter(heading).update(0)
  set heading(numbering: "A.1")
  // Quarto adds an unnumbered "Appendices" chapter; the contents list it as a group.
  show heading.where(level: 1, numbering: none): it => if it.body == [#title] { none } else { it }
  body
}

// ------------------------------------------------------------------ contents
#let zoutline() = {
  heading(level: 1, numbering: none, outlined: false)[Contents]
  context {
    let items = query(selector(heading.where(outlined: true)).or(<zihaf-part>).or(<zihaf-appendices>))
    let pn(loc) = {
      let n = counter(page).at(loc).first()
      let pat = loc.page-numbering()
      if pat == none { "" } else { numbering(pat, n) }
    }
    set par(justify: false, leading: 0pt)
    let after-appendices = false
    for it in items {
      if it.func() == metadata {
        let val = it.value
        let label = if val.kind == "part" {
          [#numbering("I", part-counter.at(it.location()).first())#h(1em)#val.title]
        } else { after-appendices = true; [Appendices] }
        block(above: 24pt, below: 14pt, text(font: sans, weight: "medium", size: footnotesize,
          tracking: 0.04em, fill: accent, label))
        continue
      }
      let loc = it.location()
      if it.level > 1 and it.numbering == none { continue }
      if after-appendices and it.numbering == none { continue }
      let num = if it.numbering != none { numbering(it.numbering, ..counter(heading).at(loc)) }
      if it.level == 1 {
        block(above: 17pt, below: 11pt, link(loc, grid(columns: (2.1em, 1fr, auto),
          headfont(small, fill: accent, num), headfont(small, it.body), headfont(small, pn(loc)))))
      } else if it.level == 2 {
        block(above: 11pt, below: 11pt, link(loc, grid(columns: (4.4em, 2.3em, 1fr, auto),
          [], sf(footnotesize, fill: faint, num),
          sf(footnotesize, fill: body-c)[#it.body#h(0.6em)#box(width: 1fr, repeat(gap: 3.5pt, text(fill: rule-c)[.]))],
          sf(footnotesize, fill: body-c, pn(loc)))))
      }
    }
  }
}

// ------------------------------------------------------------------ title page
#let titlepage() = page(header: none, footer: none, margin: (x: 27mm, top: 26mm, bottom: 28mm),
  background: place(top + left, rect(width: 100%, height: 6mm, fill: accent)))[
  #place(top + right, dx: 3mm, dy: 24mm,
    text(font: nastaliq, lang: "ur", dir: rtl, size: 92pt * 0.92, fill: accent.lighten(91%))[زحاف])
  #v(56mm)
  #labelfont(small, meta("project"))
  #v(8mm)
  #block(above: 0pt, below: 0pt, {
    set par(leading: 43pt - 32pt)
    headfont(32pt, meta("title"))
  })
  #v(12mm)
  #block({
    set par(leading: 18pt - 12.5pt * sfx)
    sf(12.5pt, fill: muted, meta("subtitle"))
  })
  #v(17mm)
  #line(length: 24mm, stroke: 1.2pt + accent)
  #v(13mm)
  // Right-to-left text, placed at the left margin like everything else here.
  #align(left, box(text(font: nastaliq, lang: "ur", dir: rtl, size: 14pt * 0.92)[#meta("tagline")]))
  #v(1fr)
  #set text(font: sans, size: footnotesize * sfx)
  #let hd(s) = sf(scriptsize, weight: "medium", fill: muted, tracking: 0.02em, upper(s))
  #let sep = text(fill: rule-c)[ | ]
  #grid(columns: (auto, 1fr), column-gutter: 10mm, row-gutter: 9.5pt,
    hd[Document], [#meta("id")#sep;version #meta("version")#sep#meta("status")],
    hd[Date], meta("date"),
    hd[Built from], [commit #build-info.commit#sep#build-info.date],
    hd[Owner], meta("owner"),
    hd[Structure], meta("structure"),
    hd[Licence], meta("licence"))
  #v(9mm)
  #sf(scriptsize, fill: muted, meta("credit"))
]

// ------------------------------------------------------------------ document
#let zihaf-doc(body) = {
  set document(title: meta("project") + " – " + meta("title"), author: meta("owner"))
  // Line boxes exactly 1em tall, so leading = line pitch - font size.
  set text(font: serif, size: body-size, fill: body-c, lang: "en", region: "GB",
    number-type: "lining", hyphenate: true, top-edge: 0.8em, bottom-edge: -0.2em)
  set par(justify: true, leading: body-pitch - body-size, spacing: body-pitch - body-size + parskip,
    first-line-indent: 0pt)
  show raw: set text(font: mono, size: small * 0.95 * 0.82)
  show link: set text(fill: accentdark)

  let hf(body) = sf(scriptsize, fill: muted, body)
  let sep = text(fill: rule-c)[ | ]
  set page(paper: "a4", margin: (x: 27mm, top: 26mm, bottom: 28mm),
    header-ascent: 10mm, footer-descent: 12mm - 0.8 * scriptsize * sfx, numbering: "i",
    header: context {
      let p = here().page()
      let starts = query(heading.where(level: 1)).filter(h => h.location().page() == p)
      let parts = query(<zihaf-part>).filter(m => m.location().page() == p)
      if starts.len() > 0 or parts.len() > 0 { return }
      let prev = query(heading.where(level: 1).before(here()))
      if prev.len() == 0 { return }
      let hd = prev.last()
      let num = if hd.numbering != none { numbering(hd.numbering, ..counter(heading).at(hd.location())) + h(1em) } else { "" }
      hf[#meta("project")#sep#meta("short-title") #h(1fr) #num#hd.body]
    },
    footer: context {
      let pat = here().page-numbering()
      let n = counter(page).get().first()
      hf[#meta("id")#sep;v#meta("version")#sep#meta("status") #h(1fr)
        #if pat != none { numbering(pat, n) }#text(fill: faint)[ \/ #counter(page).final().first()]]
    })

  // Headings. Spacings reproduce the original LaTeX layout.
  set heading(numbering: "1.1")
  show heading: set text(font: sans, weight: "semibold", fill: ink, hyphenate: false)
  show heading: set par(justify: false)
  show heading.where(level: 1): it => {
    pagebreak(weak: true)
    procedure-counter.update(0)
    counter(figure.where(kind: "quarto-float-fig")).update(0)
    counter(figure.where(kind: "quarto-float-tbl")).update(0)
    block(width: 100%, inset: (top: chapter-top), above: 0pt, below: 27pt)[
      #if it.numbering != none {
        let label = if in-appendix.get() { "Appendix" } else { "Chapter" }
        labelfont(small, [#label #counter(heading).display(it.numbering)])
        v(14.8pt)
      }
      #set par(leading: 29pt - 24pt)
      #text(size: 24pt, it.body)
      #v(11pt)
      #line(length: 100%, stroke: 0.6pt + rule-c)
    ]
  }
  // A show rule that returns its own block, so above/below apply to the heading.
  let heading-block(size, pitch, gap, above, below, it) = block(above: above, below: below,
    sticky: true, width: 100%, {
      set text(size: size)
      set par(leading: pitch - size)
      if it.numbering != none { text(fill: accent, counter(heading).display(it.numbering)) + h(gap) }
      it.body
    })
  show heading.where(level: 2): heading-block.with(14pt, 18pt, 0.8em, 28pt, 16pt)
  show heading.where(level: 3): heading-block.with(11pt, 14pt, 0.7em, 21pt, 11pt)

  // Lists: itemsep 0.25em, topsep 0.35em + \parskip; square accent bullets.
  let item-gap = body-pitch - body-size + 0.25 * body-size
  set list(marker: (box(baseline: -0.12em, square(size: 0.32em, fill: accent, stroke: none)),
      text(fill: faint)[–]), indent: 0pt, body-indent: 1.3em - 0.32em, spacing: item-gap)
  set enum(numbering: n => sf(small, weight: "medium", fill: accent, str(n)), indent: 0pt,
    body-indent: 0.8em, spacing: item-gap)
  show list: set block(above: body-pitch - body-size + parskip + 0.35 * body-size,
    below: body-pitch - body-size + parskip + 0.35 * body-size)
  show enum: set block(above: body-pitch - body-size + parskip + 0.35 * body-size,
    below: body-pitch - body-size + parskip + 0.35 * body-size)
  show terms: set block(above: body-pitch - body-size + parskip + 0.35 * body-size,
    below: body-pitch - body-size + parskip + 0.35 * body-size)
  show terms.item: it => block(above: 8.5pt, below: 8.5pt, breakable: true)[
    #headfont(small, it.term)
    #block(above: 5pt, inset: (left: 1.3em), it.description)
  ]

  // Cross-references: "§6.2", "Ch. 6", "App. B"; bare number when the supplement is empty.
  show ref: it => {
    let el = it.element
    if el == none or el.func() != heading { return it }
    let num = numbering(el.numbering, ..counter(heading).at(el.location()))
    let s = it.supplement
    let t = if s == auto or s == [§] { [§#num] } else if s == [] { [#num] } else { [#s~#num] }
    link(el.location(), t)
  }

  // Tables: Pandoc's own, in the theme's style. \footnotesize sans with
  // \linespread{1.08}; \arraystretch 1.3; 5pt padding (none at the left edge);
  // booktabs rules 0.8pt and 0.4pt.
  let table-size = footnotesize * sfx
  set table(stroke: none, align: left + top,
    inset: (x, y) => (left: if x == 0 { 0pt } else { 5pt }, right: 5pt, top: 4.8pt, bottom: 3.1pt))
  set table.hline(stroke: 0.4pt + rule-c)
  show table: set text(font: sans, size: table-size, fill: body-c)
  show table: set par(justify: false, leading: 11.88pt - table-size, spacing: 11.88pt - table-size)
  // Only tables over 10 body rows may break across pages; shorter ones move whole.
  show table: it => {
    let rows = it.children.filter(c => c.func() == table.cell).len() / it.columns.len()
    block(width: 100%, stroke: (y: 0.8pt + rule-c), breakable: rows > 11, it)
  }
  show table: set block(above: 19pt, below: 14pt)
  show table.cell.where(y: 0): set text(weight: "medium", size: scriptsize * sfx, fill: muted, tracking: 0.02em)
  show table.cell.where(y: 0): it => { show regex("\\p{Ll}+"): upper; it }

  // Figures and captions: \sffamily\small; label accent bold; tables captioned on top.
  set figure(gap: 5pt)
  show figure: set block(above: 1em + parskip, below: 1em + parskip)
  show figure.where(kind: "quarto-float-tbl"): set figure.caption(position: top)
  show figure.caption: it => context {
    set text(font: sans, size: small * sfx)
    set par(justify: false, leading: 12pt - small * sfx)
    let num = numbering(if in-appendix.get() { "A.1" } else { "1.1" },
      counter(heading).get().first(), it.counter.get().first())
    align(left)[#text(fill: accent, weight: "bold")[#it.supplement #num]#h(1em)#it.body]
  }

  titlepage()
  counter(page).update(1)
  body
}
