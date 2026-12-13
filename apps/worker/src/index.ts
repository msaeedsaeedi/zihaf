// SPDX-License-Identifier: GPL-2.0-only
// The Worker's entry (WP-API-01, ADR-019): requests go to the router, the
// hourly Cron Trigger to the triage job (ADR-022). The Workers runtime reads
// the module's default export, so this one file has one.
import { createApp } from "./app.ts";
import type { Env } from "./env.ts";
import { triage } from "./triage.ts";

const app = createApp();

const worker = {
  fetch: (request: Request, env: Env, ctx: unknown) => app.fetch(request, env, ctx as never),
  scheduled: (_controller: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) => {
    ctx.waitUntil(triage(env));
  },
};

export default worker;
