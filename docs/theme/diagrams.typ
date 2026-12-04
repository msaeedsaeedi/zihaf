// SPDX-License-Identifier: GPL-2.0-only
// diagrams.typ -- shared style for the diagrams in figures/*.typ.
//
// Built on fletcher (nodes and arrows on an elastic grid) and CeTZ. A figure
// file imports this module and draws with the helpers below, so every diagram
// has the same element kinds, colours, type and arrows:
//
//   #import "../theme/diagrams.typ": *
//   #fig(
//     system((0, 0), [Zihaf], [taqti · islah], name: <sys>),
//     person((-1, 0), [Poet], [browser], name: <poet>),
//     flow(<poet>, <sys>, [verse]),
//   )
//
// Nodes come first, then the edges between them (edges refer to node names).

#import "@preview/fletcher:0.6.0" as fletcher: diagram, node, edge
#import "zihaf.typ": (ink, body-c, accent, accentdark, accenttint, muted, faint, rule-c, panel,
  good, warn, bad, plum, sans, mono, naskh, labelfont, zurn, zwt, zid)

// ------------------------------------------------------------------ type
#let title-size = 7.6pt
#let sub-size = 6.3pt
#let label-size = 6.3pt

// Two-line node text: a title and an optional muted subtitle.
#let lbl(title, sub) = {
  set par(leading: 3.4pt, justify: false)
  text(weight: "semibold", size: title-size, fill: ink, title)
  if sub != none and sub != [] {
    linebreak()
    text(size: sub-size, fill: muted, sub)
  }
}

// ------------------------------------------------------------------ nodes
// Every kind takes the grid position, a title, an optional subtitle and any
// fletcher node option (name, width, height, ...).
#let _node(pos, title, sub, ..style) = node(pos, lbl(title, sub), ..style)

// The system or the part of it the diagram is about.
#let system(pos, title, sub: none, ..args) = _node(pos, title, sub,
  fill: accenttint, stroke: 0.8pt + accent, corner-radius: 4pt, ..args)
// A component, stage or other internal element.
#let comp(pos, title, sub: none, ..args) = _node(pos, title, sub,
  fill: white, stroke: 0.6pt + ink.transparentize(55%), corner-radius: 4pt, ..args)
// Something outside the system.
#let ext(pos, title, sub: none, ..args) = _node(pos, title, sub,
  fill: panel, stroke: (paint: faint, thickness: 0.6pt, dash: (2pt, 1.6pt)), corner-radius: 4pt, ..args)
// A person or role, or a client acting for one.
#let person(pos, title, sub: none, ..args) = _node(pos, title, sub,
  fill: white, stroke: 0.6pt + ink.transparentize(55%), corner-radius: 9pt, ..args)
// A data store: a drum. fletcher's own cylinder misplaces arrowheads, so this
// shape (registered in fig) keeps its outline inside the node box and draws
// the lid's front rim only on the visible shape, not on the snapping outline.
#let _drum(node) = {
  import fletcher.cetz.draw: arc, merge-path
  let (w, h) = node.size
  let (x, y) = (w / 2 + node.extrude, h / 2 + node.extrude)
  let r = calc.min(3.6pt / node.unit-length, h / 5)
  merge-path(close: true, {
    arc((-x, y - r), radius: (x, r), start: 180deg, stop: 0deg)
    arc((x, -y + r), radius: (x, r), start: 0deg, stop: -180deg)
  })
  if node.extrude == 0 {
    arc((-x, y - r), radius: (x, r), start: 180deg, stop: 360deg, fill: none)
  }
}
#let store(pos, title, sub: none, ..args) = _node(pos, title, sub,
  fill: white, stroke: 0.6pt + ink.transparentize(55%), shape: "drum", outset: 1.5pt, inset: 8pt, ..args)

// A tinted area grouping nodes, labelled at its top left.
#let zone(nodes, label, name: none, ..args) = node(
  enclose: nodes, name: name, fill: panel.transparentize(20%), stroke: 0.5pt + rule-c,
  corner-radius: 6pt, inset: 9pt, snap: false,
  align(top + left, move(dy: -8.5pt, dx: -1pt, labelfont(5.6pt, fill: muted, label))), ..args)

// A numbered step marker, for pipelines.
#let step(n) = box(circle(radius: 4.4pt, fill: accent, stroke: none,
  align(center + horizon, text(size: 5.6pt, weight: "bold", fill: white, str(n)))))

// ------------------------------------------------------------------ edges
#let _label(body) = text(size: label-size, fill: muted, body)
// A request, call or data flow.
#let flow(..args) = edge(..args.pos().map(a => if type(a) == content { _label(a) } else { a }),
  marks: "-}>", stroke: 0.6pt + ink.transparentize(35%), ..args.named())
// A highlighted flow (deployment, critical path).
#let main-flow(..args) = edge(..args.pos().map(a => if type(a) == content { _label(a) } else { a }),
  marks: "-}>", stroke: 0.9pt + accent, ..args.named())
// A response, a dependency at build time or another secondary relation.
#let soft(..args) = edge(..args.pos().map(a => if type(a) == content { _label(a) } else { a }),
  marks: "-}>", stroke: (paint: faint, thickness: 0.6pt, dash: (2.2pt, 1.6pt)), ..args.named())

// ------------------------------------------------------------------ figure
// A diagram in the house style, centred on the text width.
#let fig(spacing: (11mm, 9mm), ..items) = align(center, {
  set text(font: sans, size: title-size, fill: ink, top-edge: "cap-height", bottom-edge: "baseline",
    hyphenate: false)
  set par(justify: false)
  diagram(spacing: spacing, node-drum: (width: auto, height: auto, draw: _drum), node-inset: 6.5pt, edge-label-fill: white, edge-label-sep: 2pt,
    mark-scale: 0.9, ..items)
})

// ------------------------------------------------------------------ sequences
// A sequence diagram: participants left to right, messages top to bottom.
//
//   #sequence(
//     ("Poet", "Site UI"),
//     (
//       (0, 1, [keystroke]),                 // call: from, to, label
//       (1, 0, [weights], kind: "reply"),    // reply (dashed)
//       (1, 1, [scan edited line]),          // to itself
//     ),
//   )
//
// kind: "call" (default), "reply" or "main" (highlighted, e.g. a scheduled job).
#let sequence(parts, msgs, width: 146mm, box-width: 23mm, gap: 7.5mm) = align(center, {
  import fletcher.cetz.draw: *
  set text(font: sans, size: label-size, fill: muted, top-edge: "cap-height", bottom-edge: "baseline",
    hyphenate: false)
  set par(justify: false)
  let n = parts.len()
  let x(i) = box-width / 2 / 1mm + i * (width - box-width) / 1mm / (n - 1)
  let msgs = msgs.map(m => if type(m) == array { (from: m.at(0), to: m.at(1), label: m.at(2), kind: "call") } else { m })
  let rows = msgs.map(m => if m.from == m.to { 1.8 } else { 1 }).sum()
  let bottom = -(4.5 + rows * gap / 1mm + 3)
  fletcher.cetz.canvas(length: 1mm, {
    for (i, p) in parts.enumerate() {
      line((x(i), -4.5), (x(i), bottom), stroke: (paint: rule-c, thickness: 0.6pt, dash: (2pt, 1.8pt)))
      content((x(i), 0), box(width: box-width, fill: white, stroke: 0.6pt + ink.transparentize(55%),
        radius: 3pt, height: 15pt, align(center + horizon, text(weight: "semibold", size: title-size, fill: ink, p))))
      circle((x(i), bottom), radius: 0.45, fill: rule-c, stroke: none)
    }
    let y = -4.5
    for (k, m) in msgs.enumerate() {
      let label = [#text(weight: "semibold", fill: accent)[#(k + 1)]#h(3pt)#m.label]
      let style = if m.kind == "reply" { (paint: faint, thickness: 0.6pt, dash: (2.2pt, 1.6pt)) }
        else if m.kind == "main" { 0.9pt + accent } else { 0.6pt + ink.transparentize(35%) }
      let head = (end: "stealth", fill: if type(style) == dictionary { style.paint } else { style.paint },
        scale: 0.7, stroke: 0pt)
      y -= gap / 1mm
      if m.from == m.to {
        let x0 = x(m.from)
        line((x0, y + 2), (x0 + 8, y + 2), (x0 + 8, y - 3), (x0 + 0.4, y - 3), stroke: style, mark: head)
        content((x0 + 10, y - 0.5), anchor: "west", label)
        y -= 0.8 * gap / 1mm
      } else {
        let (a, b) = (x(m.from), x(m.to))
        line((a, y), (b + if b > a { -0.4 } else { 0.4 }, y), stroke: style, mark: head)
        content(((a + b) / 2, y + 1.2), anchor: "south", box(fill: white, inset: (x: 2pt, y: 1pt), label))
      }
    }
  })
})
