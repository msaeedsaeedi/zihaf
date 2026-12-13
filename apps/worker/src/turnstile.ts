// SPDX-License-Identifier: GPL-2.0-only
// The bot check (FR-REP-01, §10): a Turnstile token, verified with
// Cloudflare's siteverify. The visitor's IP address is not sent (QR-10).
export const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstile(
  token: string,
  secret: string,
  fetcher: (input: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<boolean> {
  try {
    const res = await fetcher(SITEVERIFY, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { success?: unknown };
    return body.success === true;
  } catch {
    return false;
  }
}
