// SPDX-License-Identifier: GPL-2.0-only
// The two small parts the view stands on (#142): the engine's queue and the
// values shared with React.
import { describe, expect, test } from "bun:test";
import { createQueue } from "../src/engine/queue.ts";
import { createStore } from "../src/store.ts";

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("the engine's queue", () => {
  test("runs one job at a time, in order, an urgent one next", async () => {
    const log: string[] = [];
    const ends: (() => void)[] = [];
    const job = (name: string) => () =>
      new Promise<void>((done) => {
        log.push(name);
        ends.push(done);
      });
    const q = createQueue();
    q.add(job("poem"));
    q.add(job("islah"));
    q.add(job("typed"), true);
    expect(log).toEqual(["poem"]);
    for (let i = 0; i < 3; i++) {
      ends[i]?.();
      await settle();
    }
    expect(log).toEqual(["poem", "typed", "islah"]);
  });
  test("a job that fails does not stop the next, nor one added later", async () => {
    const log: string[] = [];
    const q = createQueue();
    q.add(() => Promise.reject(new Error("no")));
    q.add(async () => void log.push("next"));
    await settle();
    q.add(async () => void log.push("later"));
    await settle();
    expect(log).toEqual(["next", "later"]);
  });
});

describe("a shared value", () => {
  test("tells its listeners of each change, not of the same value, until they leave", () => {
    const s = createStore(1);
    const heard: number[] = [];
    const leave = s.subscribe((v) => heard.push(v));
    s.value = 1;
    s.value = 2;
    leave();
    s.value = 3;
    expect([heard, s.value]).toEqual([[2], 3]);
  });
});
