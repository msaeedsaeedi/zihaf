// SPDX-License-Identifier: GPL-2.0-only
// The zihaf command (INT-08, WP-ENG-12), run in process against artefacts
// built from data/ into a temporary directory, plus one run of the real
// entry point. Results are compared with the engine called directly with
// the same configuration: the CLI is an adapter, and what it must get right
// is which lines, options and ceilings reach the engine.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createEngine,
  type Engine,
  HEADER_WORDS,
  type EngineArtefacts,
  type IslahResult,
  type MetreEntry,
  type PoemResult,
  type Versions,
} from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "@zihaf/data/catalogue";
import { encodeLexicon, keyReadings, readLexicon } from "@zihaf/data/lexicon";
import { loadArtefacts } from "@zihaf/data";
import { EXIT, type Io, run, usageText } from "../src/cli.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const SCRIPTS = join(ROOT, "packages", "data", "scripts");
const USAGE = usageText(true);
let dir = "";
let artefacts: EngineArtefacts;
let engine: Engine;
let lexiconFile = "";

const sha = (b: Uint8Array | string): string => createHash("sha256").update(b).digest("hex");

// Builds the lexicon artefact from data/, which takes seconds when Turborepo
// runs other packages' tests alongside.
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "zihaf-cli-"));
  const lexicon = encodeLexicon(
    keyReadings(await readLexicon(join(ROOT, "data", "lexicon"))),
  ).bytes;
  const catalogue = `${JSON.stringify(
    catalogueArtefact(
      readMetres(await readFile(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
      readFeet(await readFile(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  )}\n`;
  lexiconFile = `lexicon.${sha(lexicon).slice(0, 16)}.bin`;
  const catFile = `catalogue.${sha(catalogue).slice(0, 16)}.json`;
  await writeFile(join(dir, lexiconFile), lexicon);
  await writeFile(join(dir, catFile), catalogue);
  const entry = (file: string, b: Uint8Array | string) => ({
    file,
    sha256: sha(b),
    bytes: typeof b === "string" ? Buffer.byteLength(b) : b.length,
  });
  await writeFile(
    join(dir, "version.json"),
    JSON.stringify({ lexicon: entry(lexiconFile, lexicon), catalogue: entry(catFile, catalogue) }),
  );
  artefacts = { lexicon, catalogue: JSON.parse(catalogue) as unknown };
  engine = createEngine(artefacts);
}, 60_000);
afterAll(() => rm(dir, { recursive: true, force: true }));

interface Ran {
  readonly code: number;
  readonly out: string;
  readonly err: string;
  readonly scripts: [string, string[]][];
}

/** Runs the CLI in process; `files` stands in for the file system. */
async function zihaf(
  args: string[],
  stdin = "",
  files: Record<string, string> = {},
  scriptCode = 0,
  repository: string | null = SCRIPTS,
): Promise<Ran> {
  let out = "";
  let err = "";
  const scripts: [string, string[]][] = [];
  const io: Io = {
    stdout: (t) => (out += t),
    stderr: (t) => (err += t),
    stdin: () => Promise.resolve(stdin),
    readFile: (p) => {
      const f = files[p];
      return f === undefined ? Promise.reject(new Error("ENOENT")) : Promise.resolve(f);
    },
    scripts: repository,
    runScript: (s, a) => {
      scripts.push([s, [...a]]);
      return Promise.resolve(scriptCode);
    },
    loadArtefacts,
  };
  // Every run reads the test's artefacts unless it names others.
  const withData = args.includes("--data") || !needsData(args[0]) ? args : [...args, "--data", dir];
  const code = await run(withData, io);
  return { code, out, err, scripts };
}
const needsData = (c: string | undefined): boolean =>
  c === "scan" || c === "islah" || c === "metres" || c === "version";

// Lines from the oracle's spot checks (packages/data/test/fixtures/scan.jsonl).
const C02 = "ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے";
const C03 = "دلِ ناداں تجھے ہوا کیا ہے";

describe("WP-ENG-12 INT-08: zihaf scan", () => {
  test("JSON output is the engine's poem result for the same lines and profile", async () => {
    for (const profile of ["parity", "improved"] as const) {
      const r = await zihaf(["scan", "--format", "json", "--profile", profile], `${C02}\n${C03}\n`);
      expect([r.code, r.err]).toEqual([EXIT.ok, ""]);
      expect(JSON.parse(r.out) as PoemResult).toEqual(
        JSON.parse(JSON.stringify(engine.scanPoem([C02, C03], { profile }))) as PoemResult,
      );
    }
  });

  test("the parity profile finds legacy's metre for C02 (metre 0 in the oracle fixture)", async () => {
    const r = await zihaf(["scan", "--format", "json", "--profile", "parity"], C02);
    const poem = JSON.parse(r.out) as PoemResult;
    const legacy0 = (
      artefacts.catalogue as { metres: { id: string; legacyIndex: number | null }[] }
    ).metres.find((m) => m.legacyIndex === 0)?.id;
    expect(poem.lines[0]?.level).toBe("fits");
    expect(poem.lines[0]?.matches.map((m) => m.metreId)).toEqual([legacy0 ?? "?"]);
  });

  test("blank lines are skipped, CRLF and a BOM are read, text output keeps input line numbers", async () => {
    const r = await zihaf(["scan", "--profile", "parity"], `﻿${C02}\r\n\r\n  \r\n${C03}\r\n`);
    expect(r.code).toBe(EXIT.ok);
    const heads = r.out.split("\n").filter((l) => /^\d+: /.test(l));
    expect(heads).toEqual([`1: fits  ${C02}`, expect.stringMatching(/^4: /) as unknown as string]);
    const json = await zihaf(["scan", "--format", "json"], `${C02}\r\n\r\n${C03}`);
    expect((JSON.parse(json.out) as PoemResult).lines.map((l) => l.input)).toEqual([C02, C03]);
  });

  test("text output names each metre and prints its weights and diagnostics", async () => {
    const r = await zihaf(["scan", "--profile", "parity"], C02);
    const line = engine.scanLine(C02, { profile: "parity" });
    const m = line.matches[0];
    expect(r.out).toContain(`${engine.metre(m?.metreId ?? "")?.nameEn} (${m?.metreId}`);
    expect(r.out).toContain(`  ${m?.weights}`);
    const unknown = await zihaf(["scan"], "ززکیٔ");
    expect(unknown.out).toContain("error lex.unknown_word:");
    expect(unknown.out).toContain("1: not checked  ززکیٔ");
  });

  test("R-POEM-010: the poem's metre ends the output, with the input numbers of the lines off it", async () => {
    const id = engine.scanLine(C02).matches[0]?.metreId ?? "";
    const r = await zihaf(["scan"], `${C02}\n\n${C02}\n${C03}\n${C02}`);
    expect(r.out.trimEnd().split("\n").slice(-2)).toEqual([
      `poem: ${engine.metre(id)?.nameEn} (${id})`,
      "   not in it: 4",
    ]);
    expect((await zihaf(["scan"], C02)).out).not.toContain("poem:");
    const two = `${C02}\n${C03}`;
    expect((await zihaf(["scan"], two)).out.trimEnd()).toEndWith(
      "\npoem: no one metre fits most of the lines",
    );
    expect((await zihaf(["scan", "--profile", "parity"], two)).out).not.toContain("poem:");
    const held = await zihaf(["islah"], `${C02}\n\n${C02}\n${C03}\n${C02}`);
    expect(held.out.split("\n")[0]).toMatch(/^4: /);
    expect(held.out).toContain(`Held to ${engine.metre(id)?.nameEn} (${id}).`);
  });

  test("R-CRW-012: a match that supplies an izafat gives the line with its mark", async () => {
    // M. H. Azad, "Hubb-e vatan", with no izafat marks.
    const scan = async (line: string) => (await zihaf(["scan"], line)).out.trimEnd().split("\n");
    const bare = await scan("اے آفتاب حب وطن تو کدھر ہے آج");
    expect(bare[0]).toStartWith("1: fits");
    const at = bare.findIndex((l) => l.includes("(muzare-musamman-akhrab-makfuf-mahzuf"));
    expect(bare[at + 1]).toBe("      with izafat not typed: اے آفتاب حبِ وطن تو کدھر ہے آج");
    const typed = await scan("اے آفتاب حبِ وطن تو کدھر ہے آج");
    const same = typed.findIndex((l) => l.includes("(muzare-musamman-akhrab-makfuf-mahzuf"));
    expect(typed[same + 1] ?? "").not.toContain("izafat");
  });

  test("R-POEM-030: free verse names its foot and gives each line's feet", async () => {
    // Amir Minai's and Ghalib's mutaqarib, laid out again in lines of two to six feet.
    const lines = [
      "ہوئے نامور بے نشاں کیسے کیسے",
      "نکیلے سجیلے",
      "نہ گل ہیں نہ غنچے نو بوٹے نہ پتے زمیں کھا",
      "گماں کیسے کیسے زمیں کھا",
      "قیامت کے فتنے کو کم دیکھتے",
      "ہیں تماشا نکیلے سجیلے وہاں ان کو گزرے",
    ];
    const r = await zihaf(["scan"], [...lines.slice(0, 2), "", ...lines.slice(2), C02].join("\n"));
    const out = r.out.slice(r.out.indexOf("poem:")).trimEnd().split("\n");
    const feet = out.slice(1, -1).map((l) => l.trim().replace(/ {2}\S+$/, ""));
    expect(out[0]).toBe("poem: free verse, foot fauulun (fauulun)");
    expect(feet).toEqual([
      "1: fauulun fauulun fauulun fauulun",
      "2: fauulun fauulun",
      "4: fauulun fauulun fauulun fauulun fauulun",
      "5: fauulun fauulun fauulun",
      "6: fauulun fauulun fauulun fauulun…",
      "7: …fauulun fauulun fauulun fauulun fauulun fauulun",
    ]);
    expect(out.at(-1)).toBe("   not in it: 8");
  });

  test("a file is read; - and no file read standard input", async () => {
    const f = await zihaf(["scan", "--format", "json", "poem.txt"], "", { "poem.txt": C03 });
    expect((JSON.parse(f.out) as PoemResult).lines[0]?.input).toBe(C03);
    const dash = await zihaf(["scan", "--format", "json", "-"], C02);
    expect((JSON.parse(dash.out) as PoemResult).lines[0]?.input).toBe(C02);
    const missing = await zihaf(["scan", "nope.txt"]);
    expect([missing.code, missing.err]).toEqual([EXIT.failed, "zihaf: cannot read nope.txt\n"]);
  });

  test("--groups and --max-readings reach the engine's configuration", async () => {
    const r = await zihaf(
      ["scan", "--format", "json", "--groups", "rubai, regular", "--max-readings", "1"],
      C03,
    );
    expect(r.code).toBe(EXIT.ok);
    const want = engine.scanPoem([C03], {
      metreGroups: ["regular", "rubai"],
      maxReadingsPerWord: 1,
    });
    expect(JSON.parse(r.out) as PoemResult).toEqual(JSON.parse(JSON.stringify(want)) as PoemResult);
    // The configuration hash differs from the default's: the options were not dropped.
    expect(want.lines[0]?.versions.config).not.toBe(engine.versions.config);
  });

  test("the CLI's ceiling: 1,000 lines run, 1,001 are refused, not cut", async () => {
    const at = await zihaf(["scan", "--format", "json"], Array(1000).fill(C03).join("\n"));
    expect([at.code, (JSON.parse(at.out) as PoemResult).lines.length]).toEqual([EXIT.ok, 1000]);
    const over = await zihaf(["scan"], Array(1001).fill(C03).join("\n"));
    expect([over.code, over.out]).toEqual([EXIT.usage, ""]);
    expect(over.err).toContain("1001 lines are over the CLI's ceiling of 1000");
  });

  test("input with no text is a failure, not an empty result", async () => {
    const r = await zihaf(["scan"], "\n  \n");
    expect([r.code, r.err]).toEqual([EXIT.failed, "zihaf: no lines to scan\n"]);
  });
});

describe("WP-ENG-12 INT-08: zihaf islah", () => {
  const poem = `${C02}\n\nمیں کل بازار گیا تھا اور وہاں سے سبزی خریدی\n${C03}`;

  test("--focus is a line number of the input; the result is the engine's", async () => {
    const r = await zihaf(
      ["islah", "--format", "json", "--focus", "4", "--profile", "parity"],
      poem,
    );
    expect(r.code).toBe(EXIT.ok);
    const want = engine.islah([C02, "میں کل بازار گیا تھا اور وہاں سے سبزی خریدی", C03], 2, {
      profile: "parity",
    });
    expect(JSON.parse(r.out) as IslahResult).toEqual(
      JSON.parse(JSON.stringify(want)) as IslahResult,
    );
    expect(want.line.input).toBe(C03);
  });

  test("without --focus the default line is shown with its input line number", async () => {
    const r = await zihaf(["islah", "--profile", "parity"], poem);
    expect(r.code).toBe(EXIT.ok);
    // The prose line, the first that does not fit, is line 3 of the input.
    expect(r.out.split("\n")[0]).toBe(
      "3: does not fit  میں کل بازار گیا تھا اور وہاں سے سبزی خریدی",
    );
    expect(r.out).toContain("info api.islah_not_built:");
    expect(r.out).toContain("   no candidates");
  });

  test("a repeated line is shown with the number of the one diagnosed", async () => {
    const twice = `${C03}\n${C02}\n\n${C03}`;
    const r = await zihaf(["islah", "--focus", "4"], twice);
    expect(r.out.split("\n")[0]).toMatch(/^4: /);
    // Without --focus the engine takes the first line that does not fit;
    // identical lines scan alike, so that is the first copy.
    const prose = "میں کل بازار گیا تھا اور وہاں سے سبزی خریدی";
    const d = await zihaf(["islah", "--profile", "parity"], `${C02}\n${prose}\n${prose}`);
    expect(d.out.split("\n")[0]).toBe(`2: does not fit  ${prose}`);
  });

  test("R-ISL-040: a word the lexicon lacks is named with a close one, not as a typo", async () => {
    const r = await zihaf(
      ["islah", "--metre", "khafif-musaddas-makhbun-mahzuf-maqtu"],
      "ہم ہیں مستاق اور وہ بیزار",
    );
    expect(r.code).toBe(EXIT.ok);
    expect(r.out).toContain("مستاق: not in the word list; a close word is مشتاق, which fits ");
    expect(r.out).not.toContain("typo");
    expect(r.out).not.toContain("no candidates");
  });

  test("R-ISL-020: --metre holds the line to one metre; an unknown one is refused", async () => {
    const id = engine.scanLine(C02).matches[0]?.metreId ?? "";
    const free = await zihaf(["islah"], C02.split(" ").slice(1).join(" "));
    expect(free.out).toContain(
      "No metre was given and the lines do not settle one, so these are guesses.",
    );
    const r = await zihaf(["islah", "--metre", id], C02.split(" ").slice(1).join(" "));
    expect(r.code).toBe(EXIT.ok);
    expect(r.out).toContain(`1. ${engine.metre(id)?.nameEn} (${id}): `);
    expect(r.out).not.toContain("   2. ");
    expect(r.out).not.toContain("guesses");
    const bad = await zihaf(["islah", "--metre", "none"], C02);
    expect([bad.code, bad.err]).toEqual([
      EXIT.usage,
      'zihaf: no metre "none"\n(zihaf --help for usage)\n',
    ]);
  });

  test("a focus on a blank or missing line is refused", async () => {
    for (const f of ["2", "5", "0"]) {
      const r = await zihaf(["islah", "--focus", f], poem);
      expect([f, r.code, r.err]).toEqual([
        f,
        EXIT.usage,
        `zihaf: --focus ${f} is not a line with text\n(zihaf --help for usage)\n`,
      ]);
    }
  });

  test("the edit budget's ceiling: 3 runs, 4 is refused", async () => {
    expect((await zihaf(["islah", "--budget", "3"], C03)).code).toBe(EXIT.ok);
    const over = await zihaf(["islah", "--budget", "4"], C03);
    expect([over.code, over.out]).toEqual([EXIT.usage, ""]);
    expect(over.err).toContain("an edit budget of 4 is over the CLI's ceiling of 3");
  });
});

describe("WP-ENG-12 INT-08: zihaf metres and version", () => {
  test("the list is the catalogue's, filtered by --group and --query", async () => {
    const all = await zihaf(["metres", "--format", "json"]);
    expect((JSON.parse(all.out) as MetreEntry[]).length).toBe(154);
    const rubai = await zihaf(["metres", "--format", "json", "--group", "rubai"]);
    expect((JSON.parse(rubai.out) as MetreEntry[]).map((m) => m.group)).toEqual(
      Array(12).fill("rubai"),
    );
    const first = engine.metres()[0];
    const q = await zihaf(["metres", "--format", "json", "--query", first?.nameEn ?? "?"]);
    expect((JSON.parse(q.out) as MetreEntry[]).map((m) => m.id)).toContain(first?.id ?? "?");
    const text = await zihaf(["metres", "--group", "zamzama"]);
    expect(
      text.out
        .trimEnd()
        .split("\n")
        .map((l) => l.split("\t")[1]),
    ).toEqual(["zamzama", "zamzama", "zamzama"]);
  });

  test("one metre by id; an unknown id fails; an id with filters is a usage error", async () => {
    const m = engine.metres()[5];
    const r = await zihaf(["metres", m?.id ?? "?", "--format", "json"]);
    expect(JSON.parse(r.out) as MetreEntry).toEqual(JSON.parse(JSON.stringify(m)) as MetreEntry);
    expect((await zihaf(["metres", m?.id ?? "?"])).out).toContain(`pattern: ${m?.pattern}`);
    const none = await zihaf(["metres", "no-such-metre"]);
    expect([none.code, none.err]).toEqual([EXIT.failed, 'zihaf: no metre "no-such-metre"\n']);
    expect((await zihaf(["metres", m?.id ?? "?", "--group", "rubai"])).code).toBe(EXIT.usage);
  });

  test("version prints the artefacts' and configuration's versions", async () => {
    const r = await zihaf(["version", "--format", "json", "--profile", "parity"]);
    const want = createEngine(artefacts, { profile: "parity" }).versions;
    expect(JSON.parse(r.out) as Versions).toEqual(want);
    expect(want.config).not.toBe(engine.versions.config);
    const text = await zihaf(["version"]);
    expect(text.out).toContain(`lexicon: ${engine.versions.lexicon}\n`);
    expect(text.out).toContain("g2p: none\n");
  });
});

describe("WP-ENG-12 INT-08: usage, artefacts and repository commands", () => {
  test("usage errors exit 2 and say what is wrong", async () => {
    const cases: [string[], string][] = [
      [["frobnicate"], 'unknown command "frobnicate"'],
      [["scan", "--profile", "fast"], '--profile must be one of parity, improved, not "fast"'],
      [
        ["scan", "--groups", "regular,epic"],
        '--groups must be one of regular, rubai, hindi, zamzama, not "epic"',
      ],
      [["scan", "--groups", ""], "--groups must be one of"],
      [["scan", "--format", "yaml"], '--format must be one of text, json, not "yaml"'],
      [["scan", "--max-readings=-1"], '--max-readings must be a whole number, not "-1"'],
      [["islah", "--focus=-1"], '--focus must be a whole number, not "-1"'],
      [["scan", "--max-readings", "2.5"], '--max-readings must be a whole number, not "2.5"'],
      [["scan", "--max-readings", "0"], "maxReadingsPerWord"],
      [["scan", "--budget", "2"], "scan does not take --budget"],
      [["metres", "--profile", "parity"], "metres does not take --profile"],
      [["scan", "a.txt", "b.txt"], "scan takes at most one argument"],
      [["version", "x"], "version takes no argument"],
      [["build-data", "--report"], "build-data takes no arguments"],
    ];
    for (const [args, msg] of cases) {
      const r = await zihaf(args, C03);
      expect([args, r.code, r.out]).toEqual([args, EXIT.usage, ""]);
      expect(r.err).toContain(msg);
    }
    // No command: the usage goes to standard error, as for any usage error.
    const bare = await zihaf([]);
    expect([bare.code, bare.out, bare.err]).toEqual([EXIT.usage, "", USAGE]);
    for (const h of [["--help"], ["help"], ["scan", "--help"]]) {
      const r = await zihaf(h);
      expect([r.code, r.out]).toEqual([EXIT.ok, USAGE]);
    }
  });

  test("commands of INT-08 not built yet fail and name their work package", async () => {
    for (const [c, wp] of [["mcp", "WP-API-01"]] as const) {
      const r = await zihaf([c]);
      expect([r.code, r.err]).toEqual([EXIT.failed, `zihaf: ${c} is not built yet (${wp})\n`]);
    }
  });

  test("lint, diff, bench and build-data run the data scripts and return their exit code", async () => {
    const lint = await zihaf(["lint", "--warnings"], "", {}, 3);
    expect(lint.code).toBe(3);
    expect(lint.scripts).toEqual([
      [join(ROOT, "packages/data/scripts/lint-data.ts"), ["--warnings"]],
    ]);
    const diff = await zihaf(["diff", "--base", "v1"], "", {}, 0);
    expect(diff.scripts).toEqual([
      [join(ROOT, "packages/data/scripts/behaviour-diff.ts"), ["--base", "v1"]],
    ]);
    const bench = await zihaf(["bench", "--report"]);
    expect(bench.scripts).toEqual([[join(ROOT, "packages/data/scripts/bench.ts"), ["--report"]]]);
    const build = await zihaf(["build-data"]);
    expect(build.scripts.map(([s]) => s)).toEqual([
      join(ROOT, "packages/data/scripts/build-lexicon.ts"),
      join(ROOT, "packages/data/scripts/build-catalogue.ts"),
      join(ROOT, "packages/data/scripts/build-g2p.ts"),
    ]);
    // A failed lexicon build stops before the catalogue.
    const failed = await zihaf(["build-data"], "", {}, 1);
    expect([failed.code, failed.scripts.length]).toEqual([1, 1]);
  });

  test("WP-OPS-06: outside the repository the commands of its scripts are unknown, and nothing names them", async () => {
    for (const c of ["lint", "diff", "bench", "build-data", "mcp"]) {
      const r = await zihaf([c], "", {}, 0, null);
      expect([r.code, r.scripts, r.err]).toEqual([
        EXIT.usage,
        [],
        `zihaf: unknown command "${c}"\n(zihaf --help for usage)\n`,
      ]);
    }
    const help = (await zihaf(["--help"], "", {}, 0, null)).out;
    expect(help).toBe(usageText(false));
    expect(help).not.toContain("build-data");
    const none = await zihaf(["scan", "--data", join(dir, "none")], C03, {}, 0, null);
    expect(none.err).toBe(`zihaf: no artefacts in ${join(dir, "none")}\n`);
  });

  test("missing, mismatched or corrupt artefacts fail before scanning", async () => {
    const empty = await mkdtemp(join(tmpdir(), "zihaf-cli-empty-"));
    try {
      const none = await zihaf(["scan", "--data", empty], C03);
      expect(none.code).toBe(EXIT.failed);
      expect(none.err).toContain(`no artefacts in ${empty}; run \`zihaf build-data\``);

      const manifest = JSON.parse(await readFile(join(dir, "version.json"), "utf8")) as Record<
        string,
        { file: string; sha256: string; bytes: number }
      >;
      const write = (m: unknown) => writeFile(join(empty, "version.json"), JSON.stringify(m));
      // A manifest naming a file outside the directory is refused.
      await write({ ...manifest, lexicon: { ...manifest["lexicon"], file: "../x.bin" } });
      expect((await zihaf(["scan", "--data", empty], C03)).err).toContain(
        'no valid "lexicon" entry',
      );
      // Files whose bytes differ from the manifest are refused.
      const lex = new Uint8Array(await readFile(join(dir, lexiconFile)));
      const cat = manifest["catalogue"]?.file ?? "";
      await writeFile(join(empty, cat), await readFile(join(dir, cat)));
      // The second alphabet symbol made equal to the first (read.ts checks the order).
      const at = HEADER_WORDS * 4;
      lex.copyWithin(at + 4, at, at + 4);
      await writeFile(join(empty, lexiconFile), lex);
      await write(manifest);
      const changed = await zihaf(["scan", "--data", empty], C03);
      expect([changed.code, changed.err]).toEqual([
        EXIT.failed,
        `zihaf: ${lexiconFile} does not match version.json; run \`zihaf build-data\` or pass --data\n`,
      ]);
      // With a matching manifest, the engine's own check refuses the corrupt lexicon.
      await write({
        ...manifest,
        lexicon: { file: lexiconFile, sha256: sha(lex), bytes: lex.length },
      });
      const corrupt = await zihaf(["scan", "--data", empty], C03);
      expect(corrupt.code).toBe(EXIT.failed);
      expect(corrupt.err).toMatch(/^zihaf: lexicon: /);
    } finally {
      await rm(empty, { recursive: true, force: true });
    }
  });

  test("the entry point runs as a process: standard input in, exit code out", async () => {
    const p = Bun.spawn(
      [
        "bun",
        join(import.meta.dir, "..", "src", "main.ts"),
        "scan",
        "--format",
        "json",
        "--data",
        dir,
      ],
      { stdin: new TextEncoder().encode(C03), stdout: "pipe", stderr: "pipe" },
    );
    const out = await new Response(p.stdout).text();
    expect(await p.exited).toBe(EXIT.ok);
    expect((JSON.parse(out) as PoemResult).lines[0]?.input).toBe(C03);
    const bad = Bun.spawn(
      ["bun", join(import.meta.dir, "..", "src", "main.ts"), "scan", "--format", "x"],
      {
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    expect(await bad.exited).toBe(EXIT.usage);
  });
});
