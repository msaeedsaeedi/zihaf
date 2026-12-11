// SPDX-License-Identifier: GPL-2.0-only
// The behaviour diff (WP-QA-01): outcomes, the diff, the report, the corpus
// lines it reads, and a real change found through the engine.

import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import {
  type Change,
  type CorpusLine,
  developmentLines,
  diffSnapshots,
  engineAt,
  outcome,
  REPORT_MARK,
  report,
  type ScanResult,
  snapshot,
  tally,
} from "../src/behaviour.ts";
import { catalogueArtefact, readMetres } from "../src/catalogue/index.ts";
import { lineKey, splitOf } from "../src/corpus/index.ts";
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
    ).toBe("fits; hazaj -===; hindi-x ·; ramal[finalShort] =-==-");
    // Order of matches does not matter; a different weight does.
    expect(outcome(r("fits", ["a", "base", "="], ["b", "base", "-"]))).toBe(
      outcome(r("fits", ["b", "base", "-"], ["a", "base", "="])),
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

  test("the report fits in a GitHub comment at the default limit", () => {
    const long = "ا".repeat(120);
    const many = Array.from({ length: 5000 }, (_, i) => ({
      ...change(`differential:${i}`, long),
      before: `fits; ${"m".repeat(40)} ${"=-".repeat(10)}`,
      after: `fits; ${"n".repeat(40)} ${"-=".repeat(10)}`,
    }));
    expect(report(many, { ...o, limit: 200 }).length).toBeLessThan(65536);
  });
});

describe("WP-QA-01: the lines scanned", () => {
  const lines = developmentLines(ROOT);

  test("every development corpus line, as data/corpus/README.md counts them", () => {
    const n = (c: string): number => lines.filter((l) => l.corpus === c).length;
    expect([n("spot-check"), n("ghalib"), n("differential"), n("broken")]).toEqual([
      50, 2372, 19264, 622,
    ]);
    expect(lines.length).toBe(50 + 2372 + 19264 + 622);
    expect(new Set(lines.map((l) => `${l.corpus} ${l.id}`)).size).toBe(lines.length);
    expect(lines.every((l) => l.text.trim() !== "")).toBe(true);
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
  );
  const lines = developmentLines(ROOT).slice(0, 600);
  const before = createEngine({ lexicon, catalogue: JSON.parse(JSON.stringify(full)) as unknown });

  test("removing a metre changes exactly the lines that matched it, in each profile", () => {
    // The metre matched most often in the parity profile on these lines.
    const counts = new Map<string, number>();
    for (const l of lines)
      for (const m of before.scanLine(l.text, { profile: "parity" }).matches)
        counts.set(m.metreId, (counts.get(m.metreId) ?? 0) + 1);
    const [gone] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["?"];
    const after = createEngine({
      lexicon,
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
      expect(engineAt(dir)).rejects.toThrow(message);
      // An export of that name that is not a function is no engine API either.
      const other = await mkdtemp(join(tmpdir(), "zihaf-old-"));
      try {
        mkdirSync(join(other, "packages", "engine", "src"), { recursive: true });
        await writeFile(
          join(other, "packages", "engine", "src", "index.ts"),
          "export const createEngine = 1;\n",
        );
        expect(engineAt(other)).rejects.toThrow(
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
        expect([json.base, json.head, json.lines]).toEqual([head, head, 22308]);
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
