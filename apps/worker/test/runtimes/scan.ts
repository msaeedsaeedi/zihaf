// SPDX-License-Identifier: GPL-2.0-only
// What each runtime runs for the cross-runtime comparison (QR-07,
// runtimes.test.ts): bundled once, so Node and workerd get the same script.
import { createEngine, type EngineArtefacts, type Profile } from "@zihaf/engine";

/** Each line's whole result, and the islah of every tenth, as the bytes a caller is sent. */
export function scan(artefacts: EngineArtefacts, lines: readonly string[]): string {
  const engine = createEngine(artefacts);
  const profiles: readonly Profile[] = ["parity", "improved"];
  return profiles
    .flatMap((profile) => [
      ...lines.map((l) => JSON.stringify(engine.scanLine(l, { profile }))),
      ...lines
        .filter((_, i) => i % 10 === 0)
        .map((l) => JSON.stringify(engine.islah([l], 0, { profile }))),
    ])
    .join("\n");
}
