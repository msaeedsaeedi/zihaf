// SPDX-License-Identifier: GPL-2.0-only
// The finished words of the misra being typed, looked up ahead of the poem
// (WP-WEB-02). They are asked for at the key itself, so the engine works while
// the page is drawn (#144); drawing then asks again and is given the same answer.
import type { LineResult, ScanInput } from "@zihaf/engine";
import type { Queue } from "../engine/queue.ts";

type OwnWords = NonNullable<ScanInput["ownWords"]>;
/** Undefined when nothing came of it: other words were asked for, or it failed. */
type Answer = Promise<LineResult | null | undefined>;

export interface Words {
  lookUp(text: string, ownWords: OwnWords): Answer;
}

/** Enough for going back over a misra's words. */
export const KEPT = 50;

export function createWords(
  queue: Queue,
  scan: (input: ScanInput) => Promise<{ readonly result: { readonly lines: LineResult[] } }>,
): Words {
  const asked = new Map<string, Answer>();
  let latest = "";
  return {
    lookUp(text, ownWords) {
      const key = JSON.stringify([text, ownWords]);
      latest = key;
      const known = asked.get(key);
      if (known) return known;
      const answer: Answer = new Promise((done) => {
        queue.add(async () => {
          let line: LineResult | null | undefined;
          try {
            // Words typed over since are not worth the wait.
            if (key === latest) {
              const input = { lines: [text], ...(ownWords.length > 0 && { ownWords }) };
              line = (await scan(input)).result.lines[0] ?? null;
            }
          } finally {
            if (line === undefined) asked.delete(key);
            done(line);
          }
        }, true);
      });
      asked.set(key, answer);
      const [oldest] = asked.keys();
      if (asked.size > KEPT && oldest !== undefined) asked.delete(oldest);
      return answer;
    },
  };
}
