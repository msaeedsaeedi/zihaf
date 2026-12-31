// SPDX-License-Identifier: GPL-2.0-only
// Golden lines copied from a published worked scansion (#116, ADR-036,
// ADR-040). The checks compare a copied row with itself, the catalogue and
// the corpora, never with the engine: a golden line must not depend on what
// it is meant to test.

import { type Foot, type Metre, weights as bare } from "../catalogue/index.ts";
import { lineHash, lineKey } from "./split.ts";

export const GOLDEN_HEADER = [
  "id",
  "poet",
  "text",
  /** The corpus line the text is, or `book`. */
  "text_source",
  "metre",
  /** The printed split: `piece=foot`, joined by ` | `. */
  "split",
  /** One weight per word of the text; `?` where the split does not settle it. */
  "weights",
  /** The rules the printed split shows (`docs/prosody/rules.md`), joined by `;`; may be empty. */
  "rules",
  "book",
  "page",
  "note",
  "checked",
] as const;
export type GoldenLine = { readonly [K in (typeof GOLDEN_HEADER)[number]]: string };

// `checked` is required: a line counts only after the maintainer's check (ADR-040).
const OPTIONAL: readonly string[] = ["rules", "note"];

/** Parses a golden table; fails on a wrong header, column count or empty required cell. */
export function readGolden(text: string, name: string): GoldenLine[] {
  const lines = text.replace(/\n$/u, "").split("\n");
  if (lines[0] !== GOLDEN_HEADER.join("\t"))
    throw new Error(`${name}: header is not ${GOLDEN_HEADER.join(", ")}`);
  return lines.slice(1).map((l, i) => {
    const cells = l.split("\t");
    if (cells.length !== GOLDEN_HEADER.length)
      throw new Error(`${name}:${i + 2}: ${cells.length} columns, not ${GOLDEN_HEADER.length}`);
    const row = Object.fromEntries(GOLDEN_HEADER.map((h, k) => [h, cells[k] ?? ""])) as GoldenLine;
    for (const h of GOLDEN_HEADER)
      if (row[h] === "" && !OPTIONAL.includes(h)) throw new Error(`${name}:${i + 2}: empty ${h}`);
    return row;
  });
}

/** Foot names without marks or spaces: the books write فاع لن for فاعلن. */
const footKey = (name: string): string => name.normalize("NFD").replace(/[\p{M}\s]/gu, "");

/**
 * Feet the catalogue has only as a foot and its extra short, as Bahr-ul-Fasahat
 * names them in its splits: فعلان with a still ع (p. 199) and with a moving ع (p. 250),
 * فاعلان and فاعلیان (p. 203), فاع (p. 278, the rubai's فع with its short). Name, foot.
 */
const WITH_SHORT: readonly (readonly [string, string])[] = [
  ["فعلان", "=="],
  ["فعلان", "--="],
  ["فاعلان", "=-="],
  ["فاعلیان", "=-=="],
  ["فاع", "="],
];

/** Ghalib's names as a book or a sheet may give them; his lines also are caught by their text. */
const GHALIB = /gh?aa?lib|غالب|اسد|asad|naushah|نوشہ/iu;

export interface GoldenContext {
  readonly feet: readonly Foot[];
  readonly metres: readonly Metre[];
  /** The corpora's lines by ID (`poem:n`). */
  readonly corpus: ReadonlyMap<string, { readonly poet: string; readonly text: string }>;
  readonly heldOut: ReadonlySet<string>;
  /** Ghalib's development lines, as `lineKey`s; a held-out one is caught by `heldOut`. */
  readonly ghalib: ReadonlySet<string>;
  /** The rule IDs of `docs/prosody/rules.md`; without it, `rules` is checked for its form only. */
  readonly ruleIds?: ReadonlySet<string>;
}

/** The rule IDs a rule specification defines, one per `#### R-…` heading. */
export function ruleIdsOf(spec: string): Set<string> {
  return new Set([...spec.matchAll(/^#### (R-[A-Z0-9]+-\d{3}) /gmu)].map((m) => m[1] ?? ""));
}

/** What is wrong with the rows, each finding after its row's ID; empty when nothing is. */
export function checkGolden(rows: readonly GoldenLine[], context: GoldenContext): string[] {
  // A printed name, with each pattern it may stand for; `short`: only as a foot and its extra short.
  const named = new Map<string, { readonly pattern: string; readonly short: boolean }[]>();
  const add = (name: string, pattern: string, short: boolean): void => {
    named.set(footKey(name), [...(named.get(footKey(name)) ?? []), { pattern, short }]);
  };
  for (const f of context.feet) if (f.group === "regular") add(f.nameUr, f.pattern, false);
  for (const [name, pattern] of WITH_SHORT) add(name, `${pattern}-`, true);
  const footPattern = new Map(context.feet.map((f) => [f.id, f.pattern]));
  const metres = new Map(context.metres.map((m) => [m.id, m]));

  const out: string[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const err = (message: string): void => {
      out.push(`${r.id}: ${message}`);
    };
    if (seen.has(r.id)) err("listed twice");
    seen.add(r.id);
    if (GHALIB.test(r.poet) || context.ghalib.has(lineKey(r.text)))
      err("Ghalib is not taken from a book");
    if (context.heldOut.has(lineHash(r.text))) err("is a held-out line");
    if (r.text_source !== "book") {
      const line = context.corpus.get(r.text_source);
      if (line === undefined) err(`no corpus line ${r.text_source}`);
      else {
        if (lineKey(line.text) !== lineKey(r.text)) err(`the text is not that of ${r.text_source}`);
        if (line.poet !== r.poet.toLowerCase()) err(`${r.text_source} is by ${line.poet}`);
      }
    }

    const metre = metres.get(r.metre);
    if (metre === undefined) {
      err(`${r.metre} is not in the catalogue`);
      continue;
    }
    const pieces = r.split.split(" | ").map((p) => p.split("="));
    const unread = pieces.filter(([, foot]) => !named.has(footKey(foot ?? "")));
    for (const [piece, foot] of unread)
      err(foot === undefined ? `no foot for ${piece ?? ""}` : `unknown foot ${foot}`);
    if (unread.length > 0) continue;

    // A name may stand for two patterns (فعلن): the metre's is meant, if it is one of them.
    let fits = pieces.length === metre.feet.length;
    const patterns = pieces.map(([, foot], i) => {
      const of = named.get(footKey(foot ?? "")) ?? [];
      const plain = bare(footPattern.get(metre.feet[i] ?? "") ?? "");
      const short =
        (i === metre.feet.length - 1 && metre.variants.includes("final_short")) ||
        (metre.caesura.includes(i + 1) && metre.variants.includes("caesura_short"));
      const found = of.find(
        (p) => (!p.short && p.pattern === plain) || (short && p.pattern === `${plain}-`),
      );
      if (found === undefined) fits = false;
      return (found ?? of[0])?.pattern ?? "";
    });
    if (!fits) err(`the feet are not those of ${r.metre}`);

    const words = r.text.split(" ");
    const given = r.weights.split(" ");
    if (words.length !== given.length) {
      err(`${words.length} words, ${given.length} weights`);
      continue;
    }
    const wrong = given.filter((w) => !/^(?:[=-]+|\?)$/u.test(w));
    for (const w of wrong) err(`weight ${w}`);
    if (wrong.length > 0) continue;
    if (given.includes("?") && r.note === "") err("an open word needs a note");
    const ids = r.rules === "" ? [] : r.rules.split(";");
    for (const id of ids)
      if (!/^R-[A-Z0-9]+-\d{3}$/u.test(id)) err(`rule ${id} is not a rule ID`);
      else if (context.ruleIds !== undefined && !context.ruleIds.has(id))
        err(`rule ${id} is not in the rule specification`);
    if (new Set(ids).size < ids.length) err("a rule is listed twice");
    const line = patterns.join("");
    if (!new RegExp(`^${given.join("").replaceAll("?", "[=-]+")}$`, "u").test(line))
      err(`the weights ${given.join("")} are not those of the feet ${line}`);
  }
  return out;
}
