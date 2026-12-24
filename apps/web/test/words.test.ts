// SPDX-License-Identifier: GPL-2.0-only
// #144: the finished words are asked for at the key and drawn from one answer.
import { describe, expect, test } from "bun:test";
import type { LineResult, ScanInput } from "@zihaf/engine";
import { createQueue } from "../src/engine/queue.ts";
import { createWords, KEPT } from "../src/taqti/words.ts";

function setUp() {
  const ran: ScanInput[] = [];
  const holds: (() => void)[] = [];
  let hold = false;
  let fail = false;
  const queue = createQueue();
  const words = createWords(queue, async (input) => {
    ran.push(input);
    if (hold) await new Promise<void>((go) => holds.push(go));
    if (fail) throw new Error("no");
    return { result: { lines: [{ input: input.lines[0] } as LineResult] } };
  });
  return {
    words,
    queue,
    ran: () => ran.map((i) => i.lines[0]),
    inputs: ran,
    hold: (on: boolean) => {
      hold = on;
    },
    fail: (on: boolean) => {
      fail = on;
    },
    release: () => holds.splice(0).forEach((go) => go()),
  };
}

describe("#144: the words of the misra being typed", () => {
  test("asked for at the key and again when drawn, they are scanned once", async () => {
    const s = setUp();
    const [a, b] = await Promise.all([s.words.lookUp("دل", []), s.words.lookUp("دل", [])]);
    expect(a?.input).toBe("دل");
    expect(b).toBe(a);
    // Back to them later: known.
    await s.words.lookUp("دل ہی", []);
    expect(await s.words.lookUp("دل", [])).toBe(a);
    expect(s.ran()).toEqual(["دل", "دل ہی"]);
  });
  test("words typed over while they waited are left out, and can be asked for again", async () => {
    const s = setUp();
    s.hold(true);
    const first = s.words.lookUp("ایک", []);
    const second = s.words.lookUp("ایک دو", []);
    const third = s.words.lookUp("ایک دو تین", []);
    s.hold(false);
    s.release();
    expect((await first)?.input).toBe("ایک");
    expect(await second).toBeUndefined();
    expect((await third)?.input).toBe("ایک دو تین");
    expect((await s.words.lookUp("ایک دو", []))?.input).toBe("ایک دو");
    expect(s.ran()).toEqual(["ایک", "ایک دو تین", "ایک دو"]);
  });
  test("a failure is not kept, and does not stop the queue", async () => {
    const s = setUp();
    s.fail(true);
    expect(await s.words.lookUp("دل", [])).toBeUndefined();
    s.fail(false);
    expect((await s.words.lookUp("دل", []))?.input).toBe("دل");
  });
  test("a word's own weight is another question", async () => {
    const s = setUp();
    const own = [{ word: "دل", weights: "=" }] as unknown as NonNullable<ScanInput["ownWords"]>;
    await s.words.lookUp("دل", []);
    await s.words.lookUp("دل", own);
    expect(s.inputs).toEqual([{ lines: ["دل"] }, { lines: ["دل"], ownWords: own }]);
  });
  test("they go ahead of the poem's own requests", async () => {
    const s = setUp();
    const order: string[] = [];
    s.hold(true);
    const first = s.words.lookUp("ا", []);
    s.queue.add(async () => void order.push("poem"));
    s.hold(false);
    const next = s.words.lookUp("ب", []).then(() => order.push("words"));
    s.release();
    await Promise.all([first, next]);
    await new Promise((r) => setTimeout(r, 0));
    expect(order).toEqual(["words", "poem"]);
  });
  test("only the last are kept", async () => {
    const s = setUp();
    for (let i = 0; i <= KEPT; i++) await s.words.lookUp(`${i}`, []);
    await s.words.lookUp("1", []);
    expect(s.ran()).toHaveLength(KEPT + 1);
    await s.words.lookUp("0", []);
    expect(s.ran()).toHaveLength(KEPT + 2);
  });
});
