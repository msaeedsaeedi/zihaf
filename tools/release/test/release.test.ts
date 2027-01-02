// SPDX-License-Identifier: GPL-2.0-only
// WP-OPS-06, ADR-053: what must be true of a tag before its packages are
// staged on npm, and how the shared version is set.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmod, cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PUBLISHED } from "../src/packages.ts";
import { ROOT } from "../src/pack.ts";
import {
  changelogProblem,
  releaseProblems,
  setVersion,
  stateOf,
  VERSION_FILE,
} from "../src/release.ts";

const entry = (v: string, en = "- a\n", ur = "- ا\n") =>
  `## ${v}\n\n### English\n\n${en}\n### اردو\n\n${ur}`;
const log = (...entries: string[]) => `# Changelog\n\nAbout it.\n\n${entries.join("\n")}`;

describe("WP-OPS-06: a version's changelog entry", () => {
  test("the newest entry, in both languages, passes", () => {
    expect(changelogProblem(log(entry("1.2.0"), entry("1.1.0")), "1.2.0")).toBeUndefined();
  });
  test("a version with no entry, or not the newest, is refused", () => {
    expect(changelogProblem(log(entry("1.1.0")), "1.2.0")).toContain("1.2.0");
    expect(changelogProblem(log(entry("1.2.0"), entry("1.1.0")), "1.1.0")).toContain("newest");
    // A dot is a dot.
    expect(changelogProblem(log(entry("1x2.0")), "1.2.0")).toBeDefined();
    expect(changelogProblem("", "1.2.0")).toBeDefined();
  });
  test("a language that is missing or lists nothing is refused, whatever the older entry has", () => {
    const old = entry("1.1.0");
    expect(changelogProblem(log("## 1.2.0\n\n### English\n\n- a\n", old), "1.2.0")).toContain(
      "اردو",
    );
    expect(changelogProblem(log(entry("1.2.0", "- a\n", "\n"), old), "1.2.0")).toContain("اردو");
    expect(changelogProblem(log(entry("1.2.0", "\n"), old), "1.2.0")).toContain("English");
  });
});

describe("WP-OPS-06: a release", () => {
  const good = { tag: "v1.2.0", version: "1.2.0", engine: "1.2.0", changelog: log(entry("1.2.0")) };
  test("a tag that names the packages' version passes; so does a rehearsal without a tag", () => {
    expect(releaseProblems(good)).toEqual([]);
    expect(releaseProblems({ ...good, tag: undefined })).toEqual([]);
  });
  test("any other tag is refused", () => {
    for (const tag of ["v1.2.1", "1.2.0", "v1.2.0-rc.1", "v1.2", ""])
      expect(releaseProblems({ ...good, tag })).toHaveLength(1);
  });
  test("a version npm would take but we do not release is refused", () => {
    for (const v of ["0.0.0", "1.2.0-rc.1", "01.2.0"])
      expect(
        releaseProblems({ tag: `v${v}`, version: v, engine: v, changelog: log(entry(v)) }).join(),
      ).toContain("not a version to release");
  });
  test("an engine that reports another version is refused", () => {
    expect(releaseProblems({ ...good, engine: "1.1.0" }).join()).toContain("ENGINE_VERSION");
  });
});

describe("WP-OPS-06: setting the version", () => {
  let root = "";
  const FILES = [...PUBLISHED.map((p) => join(p.dir, "package.json")), VERSION_FILE];
  const read = (f: string) => readFile(join(root, f), "utf8");
  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "zihaf-version-"));
    for (const f of FILES) await cp(join(ROOT, f), join(root, f));
  });
  afterAll(() => rm(root, { recursive: true, force: true }));

  test("every published package and the engine get it, and nothing else in them changes", async () => {
    const before = await Promise.all(FILES.map(read));
    await setVersion("97.1.0", root);
    const after = await Promise.all(FILES.map(read));
    after.forEach((text, i) => {
      expect(text).toContain("97.1.0");
      const line = (s: string) => s.split("\n");
      const changed = line(text).filter((l, n) => l !== line(before[i] ?? "")[n]);
      expect(changed).toHaveLength(1);
    });
  });
  test("a version that is not later is refused, and nothing is written", async () => {
    await setVersion("97.10.0", root); // Compared as numbers: later than 97.9.0.
    const before = await Promise.all(FILES.map(read));
    for (const bad of ["97.10.0", "97.9.0", "96.99.99", "98", "98.0.0-rc.1", "v98.0.0"])
      expect(
        await setVersion(bad, root).then(
          () => "it was set",
          (e: Error) => e.message,
        ),
      ).toStartWith(`${bad} is not`);
    expect(await Promise.all(FILES.map(read))).toEqual(before);
    expect(before.join()).toContain("97.10.0");
  });
});

test("WP-OPS-06: the repository as it stands could be released", async () => {
  expect(releaseProblems({ ...(await stateOf(ROOT)), tag: undefined })).toEqual([]);
});

describe("ADR-053: only a tag on main can reach npm", () => {
  interface Job {
    readonly if?: string;
    readonly needs?: string;
    readonly environment?: string;
    readonly permissions?: unknown;
    readonly steps: readonly {
      readonly uses?: string;
      readonly if?: string;
      readonly run?: string;
    }[];
  }
  interface Workflow {
    readonly on: Readonly<Record<string, unknown>>;
    readonly permissions: unknown;
    readonly jobs: Readonly<Record<string, Job>>;
  }
  const read = async (): Promise<Workflow> =>
    Bun.YAML.parse(
      await readFile(join(ROOT, ".github", "workflows", "release.yml"), "utf8"),
    ) as Workflow;

  test("tags and pull requests start it, and nothing else", async () => {
    const { on } = await read();
    expect(Object.keys(on).sort()).toEqual(["pull_request", "push"]);
    expect(on["push"]).toEqual({ tags: ["v*"] });
  });

  test("the job that can publish runs for a push alone, after the packages passed, and checks out nothing", async () => {
    const { jobs, permissions } = await read();
    expect(Object.keys(jobs)).toEqual(["pack", "stage"]);
    const stage = jobs["stage"] as Job;
    expect(stage.if).toBe("github.event_name == 'push'");
    expect(stage.needs).toBe("pack");
    expect(stage.environment).toBe("npm");
    expect(stage.permissions).toEqual({ "id-token": "write" });
    const uses = stage.steps.flatMap((s) => s.uses ?? []);
    expect(uses.map((u) => u.split("@")[0])).toEqual(["actions/download-artifact"]);
    expect(permissions).toEqual({ contents: "read" });
  });

  test("the job that builds has no secret and only rehearses", async () => {
    const pack = (await read()).jobs["pack"] as Job;
    expect([pack.permissions, pack.environment]).toEqual([undefined, undefined]);
    expect(JSON.stringify(pack)).not.toContain("secrets.");
    const npm = pack.steps.flatMap((s) => s.run?.match(/\bpublish\b.*/g) ?? []);
    expect(npm).toHaveLength(1);
    expect(npm[0]).toContain("--dry-run");
    const onMain = pack.steps.find((s) => s.run?.includes("--is-ancestor"));
    expect(onMain?.if).toBe("github.event_name == 'push'");
  });

  /** Runs the "Rehearse" step with an `npx` that only records what it was asked. */
  const rehearse = async (event: string, onNpm: readonly string[]) => {
    const pack = (await read()).jobs["pack"] as Job;
    const script = pack.steps.find((s) => s.run?.includes("--dry-run"))?.run as string;
    const dir = await mkdtemp(join(tmpdir(), "rehearse-"));
    try {
      for (const p of ["engine", "data", "cli"])
        await Bun.write(
          join(dir, p, "package.json"),
          JSON.stringify({ name: `@zihaf/${p}`, version: "1.2.0" }),
        );
      await Bun.write(
        join(dir, "bin", "npx"),
        `#!/bin/sh
if [ "$3" = view ]; then
  case " $ON_NPM " in *" $4 "*) echo 1.2.0 ;; *) exit 1 ;; esac
else
  basename "$PWD" >> "$CALLS"
fi
`,
      );
      await chmod(join(dir, "bin", "npx"), 0o755);
      const calls = join(dir, "calls");
      await Bun.write(calls, "");
      const run = Bun.spawnSync(["bash", "-e", "-c", script], {
        cwd: dir,
        env: {
          ...process.env,
          PATH: `${join(dir, "bin")}:${process.env["PATH"]}`,
          NPM: "npm@0",
          GITHUB_EVENT_NAME: event,
          ON_NPM: onNpm.join(" "),
          CALLS: calls,
        },
      });
      expect(run.exitCode).toBe(0);
      return (await readFile(calls, "utf8")).split("\n").filter(Boolean);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  };

  test("a pull request rehearses only the versions that npm does not have yet", async () => {
    expect(await rehearse("pull_request", [])).toEqual(["engine", "data", "cli"]);
    expect(await rehearse("pull_request", ["@zihaf/data@1.2.0"])).toEqual(["engine", "cli"]);
    // Another version on npm is not this one.
    expect(await rehearse("pull_request", ["@zihaf/data@1.1.0"])).toEqual([
      "engine",
      "data",
      "cli",
    ]);
  });

  test("a tag rehearses every package, whatever npm has", async () => {
    const all = ["@zihaf/engine@1.2.0", "@zihaf/data@1.2.0", "@zihaf/cli@1.2.0"];
    expect(await rehearse("push", all)).toEqual(["engine", "data", "cli"]);
  });
});
