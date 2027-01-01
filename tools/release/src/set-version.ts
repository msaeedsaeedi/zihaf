// SPDX-License-Identifier: GPL-2.0-only
// `bun run --cwd tools/release set-version 1.2.3`: the version of the next release.
import { setVersion } from "./release.ts";

const version = process.argv[2] ?? "";
await setVersion(version);
console.log(
  `The packages are ${version}. Now run: bun install && bun run --cwd apps/worker schema\nThen write its entry in CHANGELOG.md.`,
);
