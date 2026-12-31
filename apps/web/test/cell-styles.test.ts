// SPDX-License-Identifier: GPL-2.0-only
// A taqti cell carries short class names ("cell s bad del"). A style of that
// name for something else moved the extra syllable out of its misra (#142).
import { expect, test } from "bun:test";
import { Glob } from "bun";

/** What `Rack.tsx` calls a cell; its foot's colour is left out, as the trays share it. */
const CELL = new Set(["wait", "gap", "l", "s", "x", "bad", "opens", "sub", "ins", "del"]);
/** Selectors that style whatever has one of the names, without asking for a cell or another class. */
const bare = (css: string): string[] =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)]
    .flatMap((m) => (m[1] ?? "").replace(/:not\([^)]*\)/g, "").split(","))
    .map((s) => s.trim())
    .filter((s) => {
      // The element styled is the last one named.
      const last = s.split(/[\s>+~(]+/).findLast((part) => part.includes(".")) ?? "";
      const classes = [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1] ?? "");
      return classes.length > 0 && classes.every((c) => CELL.has(c));
    });

test("#142: the check finds a cell's class name on its own, in any form", () => {
  for (const s of [
    ".del",
    ".del:hover",
    ".del::before",
    ".del[data-x]",
    ".del:not(.q)",
    ".del:is(:hover)",
    ".cell-wrap .del",
    ".a:not(.cell) > .del",
    ".misra:hover :is(.nth, .del)",
  ])
    expect(bare(`${s} { top: 0 }`)).toHaveLength(1);
  for (const s of [".cell.del", ".cell:not(.wait)", ".tray.bad", ".del .icon", ".nth"])
    expect(bare(`${s} { top: 0 }`)).toEqual([]);
});

test("#142: no style of another element reaches a taqti cell by its class name", async () => {
  const dir = `${import.meta.dir}/../src/styles`;
  const found: string[] = [];
  for await (const f of new Glob("*.css").scan(dir))
    found.push(...bare(await Bun.file(`${dir}/${f}`).text()).map((s) => `${f}: ${s}`));
  expect(found).toEqual([]);
});
