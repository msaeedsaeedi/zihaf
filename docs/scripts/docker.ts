// SPDX-License-Identifier: GPL-2.0-only
// Docker helpers for the PDF builds (docs/, research/): build the image (cached
// unless its Dockerfile changes) and run a command in it as the current user,
// with the folder mounted, so the outputs belong to the user.
import { userInfo } from "node:os";

/** Builds `image` from the Dockerfile in `dir`; exits on failure. */
export function dockerBuild(image: string, dir: string): void {
  const r = Bun.spawnSync(["docker", "build", "-q", "-t", image, dir], {
    stdout: "ignore",
    stderr: "pipe",
  });
  if (r.exitCode !== 0) {
    console.error(r.stderr.toString());
    process.exit(1);
  }
}

/** Runs `command` in `image` with `dir` mounted at `mount`; returns the combined log. */
export function dockerRun(
  image: string,
  dir: string,
  mount: string,
  options: readonly string[],
  command: readonly string[],
): { ok: boolean; log: string } {
  const { uid, gid } = userInfo();
  const r = Bun.spawnSync(
    [
      "docker",
      "run",
      "--rm",
      "-u",
      `${uid}:${gid}`,
      "-v",
      `${dir}:${mount}`,
      "-w",
      mount,
      ...options,
      image,
      ...command,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  return { ok: r.exitCode === 0, log: r.stdout.toString() + r.stderr.toString() };
}

/** Prints the log lines matching `errors` (or its tail) and `message`, then exits 1. */
export function fail(log: string, errors: RegExp, message: string): never {
  const lines = log.split("\n");
  const hits = lines.filter((l) => errors.test(l));
  const shown = hits.length > 0 ? hits : lines.slice(-30);
  if (log !== "") console.error(shown.join("\n"));
  console.error(message);
  process.exit(1);
}
