// SPDX-License-Identifier: GPL-2.0-only
// WP-DAT-03: metre catalogue export, round trip and lint (L-20–L-27,
// R-MTR-040). The legacy Meters.cs is not committed; the round trip is
// checked against the digest pinned from it (LEGACY_DIGEST).

import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import {
  cleanLegacy,
  digest,
  errors,
  exportCatalogue,
  type Foot,
  feetFile,
  type Issue,
  LEGACY_DIGEST,
  type LegacyMeters,
  type LegacyView,
  lintCatalogue,
  type Metre,
  metresFile,
  nameWords,
  parseMeters,
  readFeet,
  readMetres,
  toLegacy,
} from "../src/catalogue/index.ts";

const DIR = join(import.meta.dir, "..", "..", "..", "data", "catalogue");
const feetText = await Bun.file(join(DIR, "feet.tsv")).text();
const metresText = await Bun.file(join(DIR, "metres.tsv")).text();
const FEET = readFeet(feetText);
const METRES = readMetres(metresText);
const LEGACY = METRES.filter((m) => m.legacyIndex !== null);
/** The rebuilt arrays as the legacy reader gives them. */
const legacyArrays = (v: LegacyView): LegacyMeters => ({
  ...v,
  metersVaried: [],
  metersVariedNames: [],
  numMeters: v.meters.length,
  numVariedMeters: 0,
  numRubaiMeters: v.rubaiMeters.length,
  numSpecialMeters: v.specialMeters.length,
});

const byId = (id: string, ms: readonly Metre[] = METRES): Metre => {
  const m = ms.find((x) => x.id === id);
  if (m === undefined) throw new Error(`no metre ${id}`);
  return m;
};
const at = (legacyIndex: number): Metre => {
  const m = METRES.find((x) => x.legacyIndex === legacyIndex);
  if (m === undefined) throw new Error(`no metre at ${legacyIndex}`);
  return m;
};
/** The catalogue with one metre changed. */
const edit = (id: string, patch: Partial<Metre>): Metre[] =>
  METRES.map((m) => (m.id === id ? { ...m, ...patch } : m));
const lint = (ms: readonly Metre[], feet: readonly Foot[] = FEET, launch = false): Issue[] =>
  lintCatalogue(feet, ms, { launch, golden: new Set(["g:1", "g:2"]) });
const errorsFor = (ms: readonly Metre[], feet?: readonly Foot[]): string[] =>
  errors(lint(ms, feet)).map((i) => `${i.rule} ${i.id}`);

describe("WP-DAT-03: legacy reader", () => {
  const SRC = [
    "\uFEFFnamespace Aruuz.Models { public class Meters {",
    "static public int numMeters = 2;",
    "static public int numVariedMeters = 0;",
    "static public int numRubaiMeters = 1;",
    "static public int numSpecialMeters = 1;",
    "static public int[] id = {13,",
    "13};",
    "static public int[] usage = {1,0};",
    'static public string[] meters = {"-===/-===", "=-=+=-="};',
    'static public string[] meterNames = {"ہزج مربع سالم", " رمل مربع "};',
    'static public string[] metersVaried = {"--=="}; // comment after the array',
    'static public string[] metersVeriedNames = {"v"};',
    'static public string[] rubaiMeters = {"==-/-=="};',
    'static public string[] rubaiMeterNames = {" r"};',
    'static public string[] specialMeters = {"=(=)/="};',
    'static public string[] specialMeterNames = {"s"};',
    'static public string[] specialMetersAfail = {"فعلن فع"};',
    'static public string[] feet = {"-===", "=-="};',
    'static public string[] feetNames = {"مفاعیلن", "فاعلن"};',
    "}}",
  ].join("\n");

  test("reads every array and the counts, ignoring a BOM and comments after arrays", () => {
    const m = parseMeters(SRC);
    expect(m.meters).toEqual(["-===/-===", "=-=+=-="]);
    expect(m.id).toEqual([13, 13]);
    expect(m.usage).toEqual([1, 0]);
    expect(m.metersVariedNames).toEqual(["v"]);
    expect(m.specialMetersAfail).toEqual(["فعلن فع"]);
    expect([m.numMeters, m.numVariedMeters, m.numRubaiMeters, m.numSpecialMeters]).toEqual([
      2, 0, 1, 1,
    ]);
  });
  test("a count that disagrees with its arrays is an error", () => {
    expect(() => parseMeters(SRC.replace("numMeters = 2", "numMeters = 3"))).toThrow(
      /regular lengths differ/,
    );
    expect(() => parseMeters(SRC.replace("{1,0}", "{1}"))).toThrow(/regular lengths differ/);
    expect(() => parseMeters(SRC.replace('{"-===", "=-="}', '{"-==="}'))).toThrow(
      /feet lengths differ/,
    );
    expect(() => parseMeters(SRC.replace('{"v"}', '{"v", "w"}'))).toThrow(/varied lengths differ/);
    expect(() => parseMeters(SRC.replace("numVariedMeters = 0", "numVariedMeters = 2"))).toThrow(
      /numVariedMeters 2 is outside 0–1/,
    );
    expect(() => parseMeters(SRC.replace("numVariedMeters = 0", "numVariedMeters = -1"))).toThrow(
      /numVariedMeters -1 is outside 0–1/,
    );
    expect(
      parseMeters(SRC.replace("numVariedMeters = 0", "numVariedMeters = 1")).numVariedMeters,
    ).toBe(1);
  });
  test("a comment, an escape or stray text inside an array is an error", () => {
    expect(() => parseMeters(SRC.replace('"-===/-===",', '"-===/-===", // x\n'))).toThrow(
      /comment inside meters/,
    );
    expect(() => parseMeters(SRC.replace('" r"', '" r\\"x"'))).toThrow(/unexpected text/);
    expect(() => parseMeters(SRC.replace("{13,", "{13a,"))).toThrow(/non-integer in id/);
    expect(() => parseMeters(SRC.replace('"-===/-===",', '"-===/-===", /* x */'))).toThrow(
      /comment inside meters/,
    );
  });
  test("a missing or repeated array is an error", () => {
    expect(() => parseMeters(SRC.replace(/static public string\[\] feetNames.*\n/, ""))).toThrow(
      /one array feetNames, found 0/,
    );
    expect(() => parseMeters(`${SRC}\nstatic public string[] feet = {"="};`)).toThrow(
      /one array feet, found 2/,
    );
  });
  test("cleaning trims names only, and lists each change", () => {
    const { meters, cleanings } = cleanLegacy(parseMeters(SRC));
    expect(meters.meterNames).toEqual(["ہزج مربع سالم", "رمل مربع"]);
    expect(meters.meters).toEqual(["-===/-===", "=-=+=-="]);
    expect(meters.rubaiMeterNames).toEqual(["r"]);
    expect(cleanings).toEqual([
      { where: "meterNames[1]", before: " رمل مربع ", after: "رمل مربع" },
      { where: "rubaiMeterNames[0]", before: " r", after: "r" },
    ]);
  });
});

describe("WP-DAT-03: committed catalogue", () => {
  test("has the legacy counts: 129 regular, 12 rubai, 8 Hindi, 3 zamzama; 32 + 5 feet", () => {
    const count = (g: string): number => LEGACY.filter((m) => m.group === g).length;
    expect([count("regular"), count("rubai"), count("hindi"), count("zamzama")]).toEqual([
      129, 12, 8, 3,
    ]);
    expect(FEET.filter((f) => f.legacyIndex !== null)).toHaveLength(32);
    expect(FEET).toHaveLength(37);
    expect(LEGACY.map((m) => m.legacyIndex)).toEqual([...Array(152).keys()]);
    // The metres legacy lacks come after its own (#207).
    expect(METRES.slice(0, 152)).toEqual(LEGACY);
    expect(METRES).toHaveLength(155);
  });
  test("matches values read by hand from Meters.cs", () => {
    // Meters.cs:153, :283, :17 (first entries); :156 (caesura); :419; :422, :433; :444ff.
    expect([at(0).pattern, at(0).nameUr, at(0).legacyId]).toEqual([
      "-===/-===/-===/-===",
      "ہزج مثمن سالم",
      13,
    ]);
    expect([at(3).pattern, at(3).caesura]).toEqual(["=-=/-===+=-=/-===", [2]]);
    expect(at(129).pattern).toBe("==-/-==-/-==-/-=");
    expect(at(141).pattern).toBe("=(=)/=(=)/=(=)/=(=)/=(=)/=(=)/=(=)/=");
    expect(at(149).nameUr).toBe("بحرِ زمزمہ/ متدارک مثمن مضاعف");
    const f21 = FEET.find((f) => f.legacyIndex === 21);
    expect([f21?.pattern, f21?.nameUr]).toEqual(["===-", "مفعولاتُ"]);
  });
  test("counts checked independently of the export: usage, caesuras, repeated IDs", () => {
    // 13 unused metres, 9 with a caesura (rules.md, "Metres"), 14 repeated IDs (LD-16).
    const v = toLegacy(FEET, METRES);
    expect(v.usage.filter((u) => u === 0)).toHaveLength(13);
    expect(v.meters.filter((p) => p.includes("+"))).toHaveLength(9);
    const ids = v.id;
    const repeated = new Set(ids.filter((x, i) => ids.indexOf(x) !== i));
    expect(repeated.size).toBe(14);
  });
  test("round trip: the files rebuild the legacy arrays (digest pinned from Meters.cs)", () => {
    expect(digest(toLegacy(FEET, METRES))).toBe(LEGACY_DIGEST);
  });
  test("the anomaly report names the same digest", async () => {
    expect(await Bun.file(join(DIR, "anomalies.md")).text()).toContain(LEGACY_DIGEST);
  });
  test("files are in canonical form: reading and writing gives the same bytes", () => {
    expect(feetFile(FEET)).toBe(feetText);
    expect(metresFile(METRES)).toBe(metresText);
  });
  test("lint: no errors, and exactly the six known legacy entries are waived", () => {
    const issues = lint(METRES);
    expect(errors(issues)).toEqual([]);
    expect(
      [...new Set(issues.filter((i) => i.level === "waived").map((i) => i.id))].sort(),
    ).toEqual([
      "hazaj-murabba-mahzuf-2",
      "hazaj-murabba-salim",
      "hazaj-murabba-salim-2",
      "madid-murabba-salim",
      "munsareh-musamman-salim",
      "sari-musaddas-salim",
    ]);
  });
  test("export of the rebuilt legacy arrays gives the committed rows, but for the reviewed edits", () => {
    // The files are the source since the first reviewed edit (§7, #207): the
    // frequencies, and these entries. Every other cell is still the export's.
    const out = exportCatalogue(legacyArrays(toLegacy(FEET, METRES)));
    expect(feetFile(out.feet)).toBe(feetText);
    const EDITED = [
      "hindi-mutaqarib-murabba-mahzuf",
      "hindi-mutaqarib-musaddas-mahzuf",
      "hindi-mutaqarib-musamman-mahzuf",
      "mutaqarib-murabba-aslam-salim-muzaaf",
      "muzare-musamman-akhrab",
      "ramal-musamman-mashkul-musakkan",
      "tavil-musamman-salim",
      "zamzama-mutadarik-murabba-muzaaf",
    ];
    const cells = (m: Metre): Metre => ({ ...m, frequency: "common", note: "" });
    const differ = out.metres.filter(
      (m, i) => JSON.stringify(cells(m)) !== JSON.stringify(cells(LEGACY[i] as Metre)),
    );
    expect(differ.map((m) => m.id).sort()).toEqual(EDITED);
  });
});

describe("WP-DAT-03: the round trip notices every change", () => {
  const changed = (feet: readonly Foot[], ms: readonly Metre[]): boolean =>
    digest(toLegacy(feet, ms)) !== LEGACY_DIGEST;
  const a = at(5);
  const b = at(6);

  test("reordering, renaming, a new ID, a moved caesura, a dropped metre", () => {
    expect(
      changed(
        FEET,
        edit(a.id, { legacyIndex: 6 }).map((m) => (m.id === b.id ? { ...m, legacyIndex: 5 } : m)),
      ),
    ).toBe(true);
    expect(changed(FEET, edit(a.id, { nameUr: `${a.nameUr} ` }))).toBe(true);
    expect(changed(FEET, edit(a.id, { legacyId: 99 }))).toBe(true);
    expect(changed(FEET, edit(at(3).id, { caesura: [1] }))).toBe(true);
    expect(changed(FEET, edit(at(3).id, { caesura: [] }))).toBe(true);
    expect(
      changed(
        FEET,
        METRES.filter((m) => m.legacyIndex !== 140),
      ),
    ).toBe(true);
    expect(changed(FEET, edit(at(0).id, { usage: 0 }))).toBe(true);
    // A missing usage flag is written back as legacy's -1, never as a valid flag.
    expect(toLegacy(FEET, edit(at(0).id, { usage: null })).usage[0]).toBe(-1);
  });
  test("a legacy pattern that a correction keeps", () => {
    for (const m of METRES.filter((x) => x.legacyPattern !== null))
      expect([m.id, changed(FEET, edit(m.id, { legacyPattern: null }))]).toEqual([m.id, true]);
    expect(METRES.filter((m) => m.legacyPattern !== null)).toHaveLength(5);
    for (const m of METRES.filter((x) => x.legacyName !== null))
      expect([m.id, changed(FEET, edit(m.id, { legacyName: null }))]).toEqual([m.id, true]);
    expect(METRES.filter((m) => m.legacyName !== null)).toHaveLength(2);
  });
  test("a foot's weights or name", () => {
    const f = FEET.map((x) => (x.id === "fi" ? { ...x, pattern: "-" } : x));
    expect(changed(f, METRES)).toBe(true);
    const g = FEET.map((x) => (x.id === "hindi-fa" ? { ...x, nameUr: "فعل" } : x));
    expect(changed(g, METRES)).toBe(true);
  });
  test("patterns are rebuilt from the feet: a pattern-only edit passes the round trip but fails L-21", () => {
    const ms = edit(a.id, { pattern: "==-/-==-/-==-/-==-" });
    expect(changed(FEET, ms)).toBe(false);
    expect(errorsFor(ms)).toContain(`L-21 ${a.id}`);
  });
});

describe("WP-DAT-03: catalogue lint rejects malformed entries", () => {
  const m0 = at(0); // hazaj-musamman-salim, -===/-===/-===/-===

  test("L-20: a pattern outside the notation", () => {
    expect(errorsFor(edit(m0.id, { pattern: "-=x=/-===/-===/-===" }))).toContain(`L-20 ${m0.id}`);
    expect(errorsFor(edit(m0.id, { pattern: "-(=)==/-===/-===/-===" }))).toContain(`L-20 ${m0.id}`);
    const feet = FEET.map((f) => (f.id === "fi" ? { ...f, pattern: "(=)" } : f));
    expect(errorsFor(METRES, feet)).toContain("L-20 fi");
  });
  test("L-21: unknown foot, wrong foot group, feet that do not give the pattern, bad caesura", () => {
    expect(
      errorsFor(edit(m0.id, { feet: ["mafaaiilun", "nope", "mafaaiilun", "mafaaiilun"] })),
    ).toContain(`L-21 ${m0.id}`);
    expect(
      errorsFor(
        edit(m0.id, {
          feet: ["mafaaiilun", "mafaaiilun", "mafaaiilun", "hindi-fa"],
          pattern: "-===/-===/-===/=",
        }),
      ),
    ).toContain(`L-21 ${m0.id}`);
    expect(errorsFor(edit(m0.id, { feet: ["mafaaiilun", "mafaaiilun", "mafaaiilun"] }))).toContain(
      `L-21 ${m0.id}`,
    );
    for (const caesura of [[0], [4], [2, 2], [3, 1]])
      expect(errorsFor(edit(m0.id, { caesura }))).toContain(`L-21 ${m0.id}`);
    expect(errorsFor(edit(m0.id, { caesura: [2] }))).toContain(`L-21 ${m0.id}`);
  });
  test("L-22: duplicate metre ID", () => {
    expect(errorsFor(edit(at(1).id, { id: m0.id }))).toContain(`L-22 ${m0.id}`);
  });
  test("L-23 and R-MTR-040: the same pattern twice in one group", () => {
    const other = at(1);
    const ms = edit(other.id, { feet: m0.feet, pattern: m0.pattern });
    const e = errorsFor(ms);
    expect(e).toContain(`L-23 ${m0.id}`);
    expect(e).toContain(`L-23 ${other.id}`);
    expect(e).toContain(`R-MTR-040:duplicate ${other.id}`);
  });
  test("R-MTR-040 without L-23: the same pattern in another group, under another name", () => {
    const r = at(129);
    const reg = METRES.find((m) => m.group === "regular" && m.pattern === r.pattern);
    expect(reg).toBeUndefined();
    const ms = edit(r.id, { feet: m0.feet, pattern: m0.pattern });
    const e = errorsFor(ms);
    expect(e).toContain(`R-MTR-040:duplicate ${r.id}`);
    expect(e).not.toContain(`L-23 ${r.id}`);
  });
  test("R-MTR-040: three shorts in a row, a final short, a caesura at an edge", () => {
    const three = edit(m0.id, { feet: ["faailaatu", "failun"], pattern: "=-=-/--=" });
    expect(errorsFor(three)).toContain(`R-MTR-040:three-shorts ${m0.id}`);
    const short = edit(m0.id, { feet: ["mafaaiilun", "mafaaiil"], pattern: "-===/-==-" });
    expect(errorsFor(short)).toContain(`R-MTR-040:final-short ${m0.id}`);
    for (const pattern of ["+-===/-===/-===/-===", "-===/-===/-===/-===+", "-===+/-===/-===/-==="])
      expect(errorsFor(edit(m0.id, { pattern }))).toContain(`R-MTR-040:caesura-edge ${m0.id}`);
  });
  test("R-MTR-040: a rubai pattern must start with two longs and end in one", () => {
    const r = at(130);
    for (const [feet, pattern] of [
      [["fauulun", "mafaaiilun"], "-==/-==="],
      [["mafuulun", "mafaaiil"], "===/-==-"],
    ] as const)
      expect(errorsFor(edit(r.id, { feet, pattern }))).toContain(`R-MTR-040:rubai-shape ${r.id}`);
  });
  test("R-MTR-002: only ہزج مثمن سالم lacks the extra final short", () => {
    expect(METRES.filter((m) => !m.variants.includes("final_short")).map((m) => m.nameUr)).toEqual([
      "ہزج مثمن سالم",
    ]);
  });
  test("a waiver turns a known legacy finding into a listed one; removing it is an error", () => {
    const m = byId("munsareh-musamman-salim");
    expect(lint(METRES).some((i) => i.id === m.id && i.level === "waived")).toBe(true);
    expect(errorsFor(edit(m.id, { waive: [] }))).toContain(`R-MTR-040:final-short ${m.id}`);
    const dup = byId("hazaj-murabba-salim-2");
    expect(errorsFor(edit(dup.id, { waive: [] }))).toContain(`L-23 ${dup.id}`);
  });
  test("L-26: a waiver that is not needed, or not explained, is an error", () => {
    expect(errorsFor(edit(m0.id, { waive: ["R-MTR-040:final-short"], note: "x" }))).toContain(
      `L-26 ${m0.id}`,
    );
    const m = byId("sari-musaddas-salim");
    expect(errorsFor(edit(m.id, { note: "" }))).toContain(`L-26 ${m.id}`);
  });
  test("L-24 and L-25: examples must exist; fewer than two warn, and fail at launch", () => {
    expect(errorsFor(edit(m0.id, { examples: ["g:9"] }))).toContain(`L-24 ${m0.id}`);
    // With no golden corpus given, every example is unknown.
    const noGolden = lintCatalogue(FEET, edit(m0.id, { examples: ["g:1"] }), { launch: false });
    expect(errors(noGolden).map((i) => `${i.rule} ${i.id}`)).toEqual([`L-24 ${m0.id}`]);
    const two = edit(m0.id, { examples: ["g:1", "g:2"] });
    expect(errorsFor(two)).toEqual([]);
    expect(lint(two).filter((i) => i.rule === "L-25" && i.id === m0.id)).toEqual([]);
    const w = lint(METRES).find((i) => i.rule === "L-25" && i.id === m0.id);
    expect(w?.level).toBe("warning");
    expect(errors(lint(METRES, FEET, true)).filter((i) => i.rule === "L-25")).toHaveLength(155);
  });
  test("L-27: IDs, enumerations, references, legacy fields", () => {
    const cases: [Partial<Metre>, string][] = [
      [{ id: "Hazaj_1" }, "Hazaj_1"],
      [{ group: "ghazal" as Metre["group"] }, m0.id],
      [{ frequency: "often" as Metre["frequency"] }, m0.id],
      [{ variants: ["final_short", "half"] as unknown as Metre["variants"] }, m0.id],
      [{ variants: ["caesura_short"] }, m0.id],
      [{ family: "no-such-metre" }, m0.id],
      [{ usage: null }, m0.id],
      [{ usage: 2 }, m0.id],
      [{ nameUr: "" }, m0.id],
      [{ legacyIndex: 1 }, at(1).id], // reported on the second row
      [{ waive: ["L-21"], note: "x" }, m0.id],
    ];
    for (const [patch, id] of cases) expect(errorsFor(edit(m0.id, patch))).toContain(`L-27 ${id}`);
    expect(errorsFor(edit(at(129).id, { usage: 1 }))).toContain(`L-27 ${at(129).id}`);
    const twice = [...FEET, { ...(FEET[0] as Foot), legacyIndex: null }];
    expect(errorsFor(METRES, twice)).toContain(`L-27 ${FEET[0]?.id}`);
    const relabel = FEET.map((f) => (f.id === "hindi-fa" ? { ...f, legacyIndex: 40 } : f));
    expect(errorsFor(METRES, relabel)).toContain("L-27 hindi-fa");
  });
  test("L-27 and L-20 on what differs from legacy (#207)", () => {
    const added = "mutadarik-musamman-maqtu-mahzuf";
    const fixed = "hindi-mutaqarib-murabba-mahzuf";
    const old = "ramal-musamman-mashkul-musakkan";
    const now = byId("muzare-musamman-akhrab");
    const cases: [string, Partial<Metre>, string][] = [
      [added, { usage: 1 }, "L-27"],
      [added, { legacyId: 5 }, "L-27"],
      [added, { legacyPattern: "=-=" }, "L-27"],
      [added, { supersededBy: "mutadarik-musamman-salim" }, "L-27"],
      [fixed, { legacyPattern: byId(fixed).pattern }, "L-27"],
      [fixed, { legacyPattern: "=(=)/=x" }, "L-20"],
      [fixed, { note: "" }, "L-27"],
      [old, { supersededBy: "no-such-metre" }, "L-27"],
      [old, { supersededBy: old }, "L-27"],
      [old, { supersededBy: "hazaj-musamman-salim" }, "L-27"],
      // Without the link the two are duplicates again.
      [old, { supersededBy: null }, "L-23"],
      [old, { supersededBy: null }, "R-MTR-040:duplicate"],
      [old, { nameUr: "رمل" }, "L-27"],
      [old, { family: old }, "L-27"],
    ];
    for (const [id, patch, rule] of cases)
      expect([id, patch, errorsFor(edit(id, patch))]).toEqual([
        id,
        patch,
        expect.arrayContaining([`${rule} ${id}`]),
      ]);
    expect(errorsFor(edit(now.id, { aliases: [] }))).toEqual([`L-27 ${old}`]);
  });
  test("L-27 and L-20 on feet: ID, group, Urdu name, special notation", () => {
    const foot = (id: string, patch: Partial<Foot>): string[] =>
      errorsFor(
        METRES,
        FEET.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      ).filter((e) => !e.startsWith("L-21"));
    expect(foot("hindi-fa", { nameUr: "" })).toEqual(["L-27 hindi-fa"]);
    expect(foot("hindi-fa", { group: "other" as Foot["group"] })).toContain("L-27 hindi-fa");
    expect(foot("hindi-fa", { id: "Hindi_Fa" })).toContain("L-27 Hindi_Fa");
    // One optional weight in brackets, never two.
    expect(foot("zamzama-final", { pattern: "(==)" })).toEqual(["L-20 zamzama-final"]);
    expect(foot("zamzama-final", { pattern: "(=)" })).toEqual([]);
  });
});

describe("R-MTR-040: the size in the name is the number of feet (#262)", () => {
  const FINDING = "R-MTR-040:feet-count";
  /** The findings on a metre given these names, with its own feet kept. */
  const named = (id: string, patch: Partial<Metre>): string[] =>
    errorsFor(edit(id, patch)).filter((e) => e.startsWith(FINDING));

  test("the three entries have the feet and names of the sources", () => {
    // Thiesen, Appendix One, no. 76 (p. 235); Pybus p. 55.
    const tavil = METRES.find((m) => m.id === "tavil-musamman-salim");
    expect([tavil?.pattern, tavil?.legacyPattern]).toEqual(["-==/-===/-==/-===", "-===/-==/-==="]);
    // Size words: Pybus p. 9, handbook §6.1. The feet are legacy's (Meters.cs:422-432).
    expect([146, 147].map((i) => [at(i).id, at(i).nameUr, at(i).pattern])).toEqual([
      ["hindi-mutaqarib-musaddas-mahzuf", "بحرِ ہندی/ متقارب مسدس محذوف", "=(=)/=(=)/="],
      [
        "hindi-mutaqarib-musaddas-mahzuf-muzaaf",
        "بحرِ ہندی/ متقارب مسدس محذوف مضاعف",
        "=(=)/=(=)/=(=)/=(=)/=(=)/==",
      ],
    ]);
    expect([146, 147].map((i) => at(i).legacyName)).toEqual([
      "بحرِ ہندی/ متقارب مثمن محذوف",
      "بحرِ ہندی/ متقارب مسدس محذوف",
    ]);
  });
  test("a wrong size is found in the Urdu name, the English name and the ID", () => {
    const id = "hazaj-musamman-salim"; // four feet
    expect(named(id, { nameUr: "ہزج مسدس سالم" })).toEqual([`${FINDING} ${id}`]);
    expect(named(id, { nameUr: "ہزج مثمّن سالم" })).toEqual([]);
    expect(named(id, { nameUr: "ہزج مسدّس سالم" })).toEqual([`${FINDING} ${id}`]);
    expect(named(id, { nameEn: "Hazaj murabba salim" })).toEqual([`${FINDING} ${id}`]);
    expect(named(id, { id: "hazaj-musaddas-salim-x" })).toEqual([
      `${FINDING} hazaj-musaddas-salim-x`,
    ]);
  });
  test("a doubled metre has twice the feet, and the doubling must be said", () => {
    const id = "hazaj-musamman-salim-muzaaf"; // eight feet
    expect(named(id, { nameUr: "ہزج مثمن سالم" })).toEqual([`${FINDING} ${id}`]);
    expect(named(id, { nameUr: "ہزج/مثمن سالم، مضاعف۔" })).toEqual([]);
    expect(named(id, { nameUr: "ہزج مسدس سالم مضاعف" })).toEqual([`${FINDING} ${id}`]);
    expect(named("hazaj-musamman-salim", { nameUr: "ہزج مثمن سالم مضاعف" })).toEqual([
      `${FINDING} hazaj-musamman-salim`,
    ]);
  });
  test("a name without a size is no finding, and the finding cannot be waived", () => {
    expect(named("hazaj-musamman-salim", { nameUr: "ہزج سالم" })).toEqual([]);
    const id = "hazaj-musamman-salim";
    const patch = { nameUr: "ہزج مسدس سالم", waive: [FINDING], note: "x" };
    expect(errorsFor(edit(id, patch))).toEqual(
      expect.arrayContaining([`${FINDING} ${id}`, `L-27 ${id}`]),
    );
  });
  test("L-27: legacy_name needs a legacy metre, a note and another name", () => {
    const id = "hindi-mutaqarib-musaddas-mahzuf";
    const added = METRES.find((m) => m.legacyIndex === null)?.id ?? "";
    expect(errorsFor(edit(id, { note: "" }))).toContain(`L-27 ${id}`);
    expect(errorsFor(edit(id, { legacyName: at(146).nameUr }))).toContain(`L-27 ${id}`);
    expect(errorsFor(edit(added, { legacyName: "رمل" }))).toContain(`L-27 ${added}`);
  });
});

describe("WP-DAT-03: TSV reader rejects malformed files", () => {
  test("header, column count, line endings, BOM, final newline, integers", () => {
    expect(() => readMetres(metresText.replace("legacy_id", "legacyid"))).toThrow(/header/);
    expect(() => readMetres(metresText.replace(/\n([^\n]*)\n/, "\n$1\textra\n"))).toThrow(
      /22 columns, expected 21/,
    );
    expect(() => readMetres(metresText.replace(/\n([^\n]*)\t[^\t\n]*\n/, "\n$1\n"))).toThrow(
      /20 columns, expected 21/,
    );
    expect(() => readFeet(feetText.replace("\n", "\r\n"))).toThrow(/CR/);
    expect(() => readFeet(`${String.fromCharCode(0xfeff)}${feetText}`)).toThrow(/byte-order mark/);
    expect(() => readFeet(feetText.slice(0, -1))).toThrow(/final newline/);
    expect(() => readFeet(feetText.replace("mafuulun\t0", "mafuulun\tzero"))).toThrow(
      /not an integer/,
    );
  });
});

describe("WP-DAT-03: export fails on legacy data it cannot place", () => {
  const base = legacyArrays(toLegacy(FEET, METRES));
  const set = <K extends keyof LegacyMeters>(k: K, i: number, x: string): LegacyMeters => ({
    ...base,
    [k]: (base[k] as readonly string[]).map((y, j) => (j === i ? x : y)),
  });

  test("a foot that is not in the table", () => {
    expect(() =>
      exportCatalogue({ ...base, feet: base.feet.slice(1), feetNames: base.feetNames.slice(1) }),
    ).toThrow(/expected 32 feet/);
    // Searched varied metres would be lost and shift every later index.
    expect(() => exportCatalogue({ ...base, numVariedMeters: 1 })).toThrow(
      /numVariedMeters is 1; the export assumes legacy searches no varied metre/,
    );
    expect(() => exportCatalogue(set("meters", 0, "-===/-=-=-="))).toThrow(
      /no regular foot "-=-=-="/,
    );
  });
  test("a name word with no romanisation", () => {
    expect(() => exportCatalogue(set("meterNames", 0, "ہزج مثمن نیا"))).toThrow(/no romanisation/);
    expect(() => nameWords("بحرِ ہندی/ متقارب")).not.toThrow();
  });
  test("Hindi feet names that do not rebuild legacy's list", () => {
    expect(() => exportCatalogue(set("specialMetersAfail", 0, "فعلن"))).toThrow(/feet names/);
  });
  test("a special metre whose name does not match its legacy group", () => {
    expect(() =>
      exportCatalogue(set("specialMeterNames", 9, "بحرِ ہندی/ متقارب مسدس مضاعف")),
    ).toThrow(/is not zamzama/);
  });
  test("repeated names are numbered in legacy order", () => {
    const ms = exportCatalogue(base).metres;
    expect(ms.filter((m) => m.nameUr === "مدید مثمن مخبون").map((m) => m.id)).toEqual([
      "madid-musamman-makhbun",
      "madid-musamman-makhbun-2",
      "madid-musamman-makhbun-3",
      "madid-musamman-makhbun-4",
      "madid-musamman-makhbun-5",
    ]);
  });
});
