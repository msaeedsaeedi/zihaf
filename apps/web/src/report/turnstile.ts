// SPDX-License-Identifier: GPL-2.0-only
// The report form's bot check (FR-REP-01): the Turnstile widget's public site
// key and the action the Worker requires (apps/worker/src/turnstile.ts). The
// secret is never here: it is the Worker's secret TURNSTILE_SECRET. The form
// that renders the widget is WP-WEB-08 (#55).
export const TURNSTILE_SITEKEY = "0x4AAAAAAGtbJDDf66MiLCXS";
export const REPORT_ACTION = "report";
