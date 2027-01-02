// SPDX-License-Identifier: GPL-2.0-only
// The behaviour diff (WP-QA-01): outcomes, the diff, the report, the corpus
// lines it reads, and a real change found through the engine.

import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { mkdirSync, readFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import {
  brokenLines,
  type Change,
  type CorpusLine,
  developmentLines,
  diffSnapshots,
  engineAt,
  outcome,
  REPORT_MARK,
  REPORT_MAX,
  report,
  type ScanResult,
  snapshot,
  tally,
} from "../src/behaviour.ts";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { lineKey, splitOf } from "../src/corpus/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const r = (level: string, ...ms: [string, string, string | null][]): ScanResult => ({
  level,
  matches: ms.map(([metreId, variant, weights]) => ({ metreId, variant, weights })),
});
const line = (id: string, text = `text ${id}`): CorpusLine => ({ corpus: "c", id, text });

describe("WP-QA-01: outcomes and the diff", () => {
  test("an outcome is the level and the matches sorted, with variant and weights", () => {
    expect(outcome(r("noFit"))).toBe("noFit");
    expect(
      outcome(
        r(
          "fits",
          ["ramal", "finalShort", "=-==-"],
          ["hazaj", "base", "-==="],
          ["hindi-x", "base", null],
        ),
      ),
    ).toBe("fits; top ramal; hazaj -===; hindi-x ·; ramal[finalShort] =-==-");
    // Order of matches does not matter; a different weight does.
    // The engine lists matches cheapest first: the first is the metre shown,
    // so a change of which ranks first is a changed result.
    expect(outcome(r("fits", ["a", "base", "="], ["b", "base", "-"]))).toBe(
      "fits; top a; a =; b -",
    );
    expect(outcome(r("fits", ["b", "base", "-"], ["a", "base", "="]))).toBe(
      "fits; top b; a =; b -",
    );
    expect(outcome(r("fits", ["a", "base", "="]))).not.toBe(outcome(r("fits", ["a", "base", "-"])));
    expect(outcome(r("fits", ["a", "base", "="]))).not.toBe(outcome(r("fits", ["a", "both", "="])));
  });

  test("the diff lists each line and profile whose outcome changed, in profile then line order", () => {
    const lines = [line("1"), line("2"), line("3")];
    const base = { parity: ["fits; a =", "noFit", "x"], improved: ["fits; a =", "y", "z"] };
    const head = { parity: ["fits; a =", "fits; b -", "x"], improved: ["noFit", "y", "z2"] };
    expect(diffSnapshots(lines, base, head)).toEqual([
      {
        corpus: "c",
        id: "2",
        text: "text 2",
        profile: "parity",
        before: "noFit",
        after: "fits; b -",
      },
      {
        corpus: "c",
        id: "1",
        text: "text 1",
        profile: "improved",
        before: "fits; a =",
        after: "noFit",
      },
      { corpus: "c", id: "3", text: "text 3", profile: "improved", before: "z", after: "z2" },
    ]);
    expect(diffSnapshots(lines, base, base)).toEqual([]);
    expect(() => diffSnapshots(lines, { ...base, improved: ["a", "b"] }, head)).toThrow(
      "do not cover the 3 lines",
    );
  });

  test("the tally counts level moves per profile, largest first", () => {
    const c = (profile: "parity" | "improved", before: string, after: string): Change => ({
      ...line("1"),
      profile,
      before,
      after,
    });
    expect(
      tally([
        c("parity", "fits; a =", "noFit"),
        c("improved", "fits; a =", "fits; b ="),
        c("parity", "fits; x -", "noFit"),
      ]),
    ).toEqual([
      ["parity: fits → noFit", 2],
      ["improved: fits → fits", 1],
    ]);
  });
});

describe("WP-QA-01: the report", () => {
  const change = (id: string, text = "دل ہے"): Change => ({
    corpus: "ghalib",
    id,
    text,
    profile: "parity",
    before: "fits; a =",
    after: "noFit",
  });
  const o = { base: "aaaaaaa", head: "bbbbbbb", lines: 22308, limit: 2 };

  test("with no change it says so, under the mark CI looks for", () => {
    expect(report([], o)).toBe(
      `${REPORT_MARK}\n## Behaviour diff\n\n22,308 development corpus lines × 2 profiles, aaaaaaa → bbbbbbb. The held-out part is not scanned.\n\nNo result changed.\n`,
    );
  });

  test("changes are counted and listed up to the limit; the rest are counted", () => {
    const text = report([change("g:1"), change("g:2", "a | b\tc"), change("g:3")], o);
    expect(text).toContain("**3 results changed.**");
    expect(text).toContain("| parity: fits → noFit | 3 |");
    expect(text).toContain("| parity | ghalib `g:1` | دل ہے | fits; a = | noFit |");
    // A pipe in the text would split the table cell; tabs collapse.
    expect(text).toContain("| parity | ghalib `g:2` | a \\| b c | fits; a = | noFit |");
    expect(text).not.toContain("`g:3`");
    expect(text).toContain("1 more in the job's `behaviour` artifact.");
    expect(report([change("g:1")], { ...o, limit: 5 })).not.toContain("more in the job");
    // Exactly the limit: all listed, nothing more to count.
    const two = report([change("g:1"), change("g:2")], o);
    expect([two.includes("`g:2`"), two.includes("more in the job")]).toEqual([true, false]);
  });

  test("the report fits in a GitHub comment however long the outcomes", () => {
    // Real outcomes reach about 1,300 characters (many metres, long lines).
    const long = "ا".repeat(400);
    const outcomeOf = (c: string): string =>
      `fits; top ${c}; ${Array.from({ length: 30 }, (_, i) => `${c}-metre-${i} ${"=-".repeat(20)}`).join("; ")}`;
    const many = Array.from({ length: 5000 }, (_, i) => ({
      ...change(`differential:${i}`, long),
      before: outcomeOf("m"),
      after: outcomeOf("n"),
    }));
    const text = report(many, { ...o, limit: 200 });
    expect(text.length).toBeLessThanOrEqual(REPORT_MAX);
    // Long cells are cut with an ellipsis; rows stop before the budget; the rest are counted.
    expect(text).toContain("…");
    const listed = text.split("\n").filter((l) => l.startsWith("| parity | ghalib")).length;
    expect(listed).toBeGreaterThan(0);
    expect(text).toContain(
      `${(5000 - listed).toLocaleString("en")} more in the job's \`behaviour\` artifact.`,
    );
  });
});

describe("WP-QA-01: the lines scanned", () => {
  const lines = developmentLines(ROOT);

  test("every development corpus line, as data/corpus/README.md counts them", () => {
    const n = (c: string): number => lines.filter((l) => l.corpus === c).length;
    expect([n("spot-check"), n("ghalib"), n("differential"), n("broken")]).toEqual([
      50, 2371, 19264, 618,
    ]);
    expect(lines.length).toBe(50 + 2371 + 19264 + 618);
    expect(new Set(lines.map((l) => `${l.corpus} ${l.id}`)).size).toBe(lines.length);
    expect(lines.every((l) => l.text.trim() !== "")).toBe(true);
  });

  test("a broken line a person found to scan is left out, and only such a line", () => {
    const row = (n: number, checked: string): string =>
      `broken:${n}\tدل ہی تو ہے\tghalib:1:1:${n}\tdrop\t${checked}\n`;
    const text = `id\ttext\tfrom\top\tchecked\n${[
      "",
      "broken (maintainer, 2027-01-02)",
      "scans (maintainer, 2027-01-02)",
      "unsure (maintainer, 2027-01-02)",
      // The verdict is the first word: a note that says "scans" is not one.
      "unsure (maintainer, 2027-01-02): scans in another reading",
    ]
      .map((c, i) => row(i + 1, c))
      .join("")}`;
    expect(brokenLines(text).map((l) => l.id)).toEqual([
      "broken:1",
      "broken:2",
      "broken:4",
      "broken:5",
    ]);
    // A cell that is not a verdict is refused, not read as unchecked.
    for (const bad of ["\tscan (", "\t scans (", "\tscans  (", "\tScans ("])
      expect(() => brokenLines(text.replace("\tscans (", bad)), bad).toThrow("broken:3");
  });

  test("the four sample lines the maintainer found to scan are not scanned", () => {
    const ids = new Set(lines.filter((l) => l.corpus === "broken").map((l) => l.id));
    for (const id of ["broken:1", "broken:634", "broken:728", "broken:821"])
      expect(ids.has(id), id).toBe(false);
    // One it marked broken, one unsure, one not in the sample.
    for (const id of ["broken:55", "broken:484", "broken:2"]) expect(ids.has(id), id).toBe(true);
  });

  test("no line is from the held-out part (§7), by the split rule", () => {
    // A poem the hash rule holds out stays in development only if it holds
    // a spot-check line (README, "Split"; lint L-33). Any other such poem
    // among the lines scanned would mean the held-out part was read.
    const spot = new Set(
      lines.filter((l) => l.corpus === "spot-check").map((l) => lineKey(l.text)),
    );
    const ghalib = lines.filter((l) => l.corpus === "ghalib");
    const poem = (id: string): string => id.replace(/:\d+$/u, "");
    const pinned = new Set(ghalib.filter((l) => spot.has(lineKey(l.text))).map((l) => poem(l.id)));
    const hashedOut = [...new Set(ghalib.map((l) => poem(l.id)))].filter(
      (p) => splitOf(p) === "test",
    );
    expect(hashedOut.length).toBeGreaterThan(0);
    expect(hashedOut.filter((p) => !pinned.has(p))).toEqual([]);
    expect(new Set(ghalib.map((l) => poem(l.id))).size).toBe(271 - 71);
  });
});

describe("WP-QA-01: a real change, through the engine", () => {
  const lexicon = encodeLexicon(keyReadings(rows)).bytes;
  const full = catalogueArtefact(
    readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
    readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
  );
  const lines = developmentLines(ROOT).slice(0, 600);
  const g2p = trainG2p(trainingWords(keyReadings(rows))).bytes;
  const before = createEngine({
    lexicon,
    catalogue: JSON.parse(JSON.stringify(full)) as unknown,
    g2p,
  });

  test("removing a metre changes exactly the lines that matched it, in each profile", () => {
    // The metre matched most often in the parity profile on these lines.
    const counts = new Map<string, number>();
    for (const l of lines)
      for (const m of before.scanLine(l.text, { profile: "parity" }).matches)
        counts.set(m.metreId, (counts.get(m.metreId) ?? 0) + 1);
    const [gone] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["?"];
    const after = createEngine({
      lexicon,
      g2p,
      catalogue: JSON.parse(
        JSON.stringify({ ...full, metres: full.metres.filter((m) => m.id !== gone) }),
      ) as unknown,
    });
    const changes = diffSnapshots(lines, snapshot(before, lines), snapshot(after, lines));
    for (const profile of ["parity", "improved"] as const) {
      const expected = lines
        .filter((l) => before.scanLine(l.text, { profile }).matches.some((m) => m.metreId === gone))
        .map((l) => l.id);
      expect(changes.filter((c) => c.profile === profile).map((c) => c.id)).toEqual(expected);
    }
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((c) => c.before.includes(gone) && !c.after.includes(gone))).toBe(true);
  });

  test("engineAt runs two checkouts' engines side by side: a metre removed in one shows", async () => {
    // A second checkout: this one's code and lexicon, a catalogue without one metre.
    const other = await mkdtemp(join(tmpdir(), "zihaf-tree-"));
    try {
      symlinkSync(join(ROOT, "packages"), join(other, "packages"));
      symlinkSync(join(ROOT, "node_modules"), join(other, "node_modules"));
      mkdirSync(join(other, "data", "catalogue"), { recursive: true });
      symlinkSync(join(ROOT, "data", "lexicon"), join(other, "data", "lexicon"));
      symlinkSync(
        join(ROOT, "data", "catalogue", "feet.tsv"),
        join(other, "data", "catalogue", "feet.tsv"),
      );
      const tsv = readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8").split("\n");
      const some = lines.slice(0, 200);
      const gone =
        before.scanLine(
          some.find((l) => before.scanLine(l.text, { profile: "parity" }).level === "fits")?.text ??
            "",
          { profile: "parity" },
        ).matches[0]?.metreId ?? "?";
      const kept = tsv.filter((l) => l.split("\t")[0] !== gone);
      expect(kept.length).toBe(tsv.length - 1);
      await writeFile(join(other, "data", "catalogue", "metres.tsv"), kept.join("\n"));
      const changes = diffSnapshots(
        some,
        snapshot(await engineAt(ROOT), some),
        snapshot(await engineAt(other), some),
      );
      const expected = some
        .filter((l) =>
          before.scanLine(l.text, { profile: "parity" }).matches.some((m) => m.metreId === gone),
        )
        .map((l) => l.id);
      expect(expected.length).toBeGreaterThan(0);
      expect(changes.filter((c) => c.profile === "parity").map((c) => c.id)).toEqual(expected);
    } finally {
      await rm(other, { recursive: true, force: true });
    }
  }, 60_000);

  test("engineAt builds this checkout's engine; its outcomes equal the engine's own", async () => {
    const here = await engineAt(ROOT);
    const some = lines.slice(0, 80);
    expect(snapshot(here, some)).toEqual(snapshot(before, some));
  });

  test("a checkout without the engine API is refused, naming the module", async () => {
    const dir = await mkdtemp(join(tmpdir(), "zihaf-old-"));
    try {
      mkdirSync(join(dir, "packages", "engine", "src"), { recursive: true });
      const index = join(dir, "packages", "engine", "src", "index.ts");
      const message = `packages/engine/src/index.ts at ${dir} has no createEngine (older than WP-ENG-12?)`;
      await writeFile(index, "export const x = 1;\n");
      // Awaited, so a resolved promise fails here rather than after the test.
      const failure = (root: string): Promise<string> =>
        engineAt(root).then(
          () => "resolved",
          (e: unknown) => String(e),
        );
      expect(await failure(dir)).toContain(message);
      // An export of that name that is not a function is no engine API either.
      const other = await mkdtemp(join(tmpdir(), "zihaf-old-"));
      try {
        mkdirSync(join(other, "packages", "engine", "src"), { recursive: true });
        await writeFile(
          join(other, "packages", "engine", "src", "index.ts"),
          "export const createEngine = 1;\n",
        );
        expect(await failure(other)).toContain(
          `packages/engine/src/index.ts at ${other} has no createEngine`,
        );
      } finally {
        await rm(other, { recursive: true, force: true });
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("WP-QA-01: the script", () => {
  test(
    "against HEAD: a temporary worktree, JSON and report written, the worktree removed",
    async () => {
      const dir = await mkdtemp(join(tmpdir(), "zihaf-diff-"));
      try {
        const git = (args: string[]): string =>
          Bun.spawnSync(["git", ...args], { cwd: ROOT })
            .stdout.toString()
            .trim();
        const head = git(["rev-parse", "HEAD"]);
        const p = Bun.spawn(
          [
            "bun",
            join(ROOT, "packages", "data", "scripts", "behaviour-diff.ts"),
            "--base",
            "HEAD",
            "--out",
            join(dir, "r.md"),
            "--json",
            join(dir, "c.json"),
            // More passes only steady the wall times, which nothing here reads.
            "--runs",
            "1",
          ],
          { cwd: ROOT, stdout: "pipe", stderr: "pipe" },
        );
        expect(await p.exited).toBe(0);
        const json = JSON.parse(await readFile(join(dir, "c.json"), "utf8")) as {
          base: string;
          head: string;
          lines: number;
          changes: Change[];
        };
        expect([json.base, json.head, json.lines]).toEqual([head, head, 22303]);
        const md = await readFile(join(dir, "r.md"), "utf8");
        expect(md.startsWith(REPORT_MARK)).toBe(true);
        // Only uncommitted engine or data edits can change results against HEAD.
        const touched = git([
          "status",
          "--porcelain",
          "--",
          "packages/engine/src",
          "packages/data/src",
          "data",
        ]);
        if (touched === "")
          expect([json.changes, md]).toEqual([[], expect.stringContaining("No result changed.")]);
        // The temporary base checkout is gone (another checkout's branch may change meanwhile).
        expect(git(["worktree", "list"])).not.toContain("zihaf-base-");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    { timeout: 120_000 },
  );

  test("a base that is not a commit fails without leaving a worktree", () => {
    const p = Bun.spawnSync(
      [
        "bun",
        join(ROOT, "packages", "data", "scripts", "behaviour-diff.ts"),
        "--base",
        "no-such-ref-x",
      ],
      { cwd: ROOT },
    );
    expect(p.exitCode).not.toBe(0);
    expect(p.stderr.toString()).toContain("git rev-parse --verify no-such-ref-x^{commit}");
  });
});
