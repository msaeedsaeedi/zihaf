// SPDX-License-Identifier: GPL-2.0-only
// `bun run --cwd tools/release check-release [tag]`: fails, with the reasons,
// if the checkout may not be released under that tag (.github/workflows/release.yml).
import { releaseProblems, stateOf } from "./release.ts";

const state = await stateOf();
const problems = releaseProblems({ ...state, tag: process.argv[2] });
for (const p of problems) console.error(p);
if (problems.length > 0) process.exit(1);
console.log(`${state.version} may be released`);
