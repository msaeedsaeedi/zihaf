// SPDX-License-Identifier: GPL-2.0-only
// `bun run --cwd tools/release pack`: the folders to publish, in tools/release/dist.

import { pack } from "./pack.ts";

for (const { name, dir } of await pack()) console.log(`${name}: ${dir}`);
