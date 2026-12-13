// SPDX-License-Identifier: GPL-2.0-only
// The bot check (FR-REP-01, §10): a Turnstile token, verified with
// Cloudflare's siteverify as its integration guide asks: form-encoded, a
// 10 s limit, and accepted only when the token is good, was made for this
// action, on this site. The visitor's IP address is not sent (QR-10).
export const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** The widget's action on the report form; the token must carry it. */
export const REPORT_ACTION = "report";
export const SITEVERIFY_TIMEOUT_MS = 10_000;
/**
 * Cloudflare's published test secrets (always passes, always fails, token
 * already spent), for `wrangler dev` with the test site key. Siteverify
 * answers them with hostname example.com and no action, so with these
 * only `success` is checked, and only for a request to this machine: a test
 * secret set in production by mistake leaves the bot check closed, not open.
 */
export const TURNSTILE_TEST_SECRETS = [
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
] as const;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface TurnstileCheck {
  readonly token: string;
  readonly secret: string;
  /** The action the widget was rendered with. */
  readonly action: string;
  /**
   * The hostname the token must come from: the host this request reached.
   * The Worker serves the site itself, so a page on another host has no
   * business sending its token here, and previews need no list.
   */
  readonly hostname: string;
}

export async function verifyTurnstile(
  check: TurnstileCheck,
  fetcher: (input: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<boolean> {
  if (check.token.length === 0 || check.token.length > 2048) return false;
  try {
    const res = await fetcher(SITEVERIFY, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: check.secret, response: check.token }).toString(),
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { success?: unknown; action?: unknown; hostname?: unknown };
    if ((TURNSTILE_TEST_SECRETS as readonly string[]).includes(check.secret))
      return LOCAL_HOSTS.has(check.hostname) && body.success === true;
    return (
      body.success === true && body.action === check.action && body.hostname === check.hostname
    );
  } catch {
    return false;
  }
}
