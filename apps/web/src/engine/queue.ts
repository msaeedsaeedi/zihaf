// SPDX-License-Identifier: GPL-2.0-only
// One request to the engine worker at a time. The worker runs only the latest
// it was sent, so requests that all matter wait here: the misra being typed
// goes ahead of the poem's.
export type Job = () => Promise<void>;

export interface Queue {
  /** Runs `job` when those before it are done; an urgent one goes first. */
  add(job: Job, urgent?: boolean): void;
}

export function createQueue(): Queue {
  const jobs: Job[] = [];
  let running = false;
  async function pump(): Promise<void> {
    running = true;
    for (let job = jobs.shift(); job; job = jobs.shift())
      // A job reports its own failure; one that throws must not stop the rest.
      await job().catch(() => undefined);
    running = false;
  }
  return {
    add(job, urgent = false) {
      if (urgent) jobs.unshift(job);
      else jobs.push(job);
      if (!running) void pump();
    },
  };
}
