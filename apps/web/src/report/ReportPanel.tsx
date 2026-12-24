// SPDX-License-Identifier: GPL-2.0-only
// The report form (WP-WEB-08, FR-REP-01/02, §8 "Web app views"): in a misra's
// panel, opened from "More". What is sent is
// payload.ts's; consent starts unticked, the note can be typed only with it,
// and the bot check is Turnstile, loaded when the form opens. A token is
// spent by one try, so the widget is reset after every answer.
import { X } from "@phosphor-icons/react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { LineResult, MetreEntry } from "@zihaf/engine";
import type { MessageKey } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, IconBtn } from "../ui/controls.tsx";
import {
  buildReport,
  expectedFor,
  MAX_NOTE,
  MAX_REPORT_BYTES,
  outcome,
  REPORT_KINDS,
  type ReportKind,
  reportBytes,
  type SendOutcome,
} from "./payload.ts";
import { loadTurnstile, REPORT_ACTION, sitekeyFor, type TurnstileApi } from "./turnstile.ts";

export const REPORTS_URL = "/api/v1/reports";

type Status = "idle" | "sending" | "loadFailed" | "badExpected" | SendOutcome;

const STATUS_KEY: Record<Exclude<Status, "idle">, MessageKey> = {
  sending: "report.sending",
  sent: "report.sent",
  malformed: "report.malformed",
  botCheck: "report.botCheckFailed",
  tooLarge: "report.tooLarge",
  tooMany: "report.tooMany",
  closed: "report.closed",
  offline: "report.offline",
  loadFailed: "report.loadFailed",
  badExpected: "report.badExpected",
};

interface Props {
  readonly result: LineResult;
  readonly metres: ReadonlyMap<string, MetreEntry>;
  readonly nameOf: (id: string) => string;
  readonly onClose: () => void;
}

export function ReportPanel(p: Props) {
  const { t } = useTexts();
  const id = useId();
  const [kind, setKind] = useState<ReportKind>("line");
  const [word, setWord] = useState(0);
  const [weights, setWeights] = useState("");
  const [metre, setMetre] = useState("");
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null);

  useEffect(() => {
    let gone = false;
    loadTurnstile()
      .then((api) => {
        if (gone || !box.current) return;
        const w = api.render(box.current, {
          sitekey: sitekeyFor(location.hostname),
          action: REPORT_ACTION,
          callback: (tok) => setToken(tok),
          "expired-callback": () => setToken(null),
          "error-callback": () => setToken(null),
        });
        if (w !== undefined) widget.current = { api, id: w };
      })
      .catch(() => {
        if (!gone) setStatus("loadFailed");
      });
    return () => {
      gone = true;
      if (widget.current) widget.current.api.remove(widget.current.id);
      widget.current = null;
    };
  }, []);

  async function send(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (token === null || status === "sending") return;
    const typed = expectedFor(kind, weights, metre);
    if (typed === null) {
      setStatus("badExpected");
      return;
    }
    const body = buildReport(
      p.result,
      { kind, consent, word: kind === "word" ? word : null, expected: typed, note },
      token,
    );
    if (reportBytes(body) > MAX_REPORT_BYTES) {
      setStatus("tooLarge");
      return;
    }
    setStatus("sending");
    let next: Status;
    try {
      const res = await fetch(REPORTS_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      next = outcome(res.status);
    } catch {
      next = "offline";
    }
    // The token is spent whatever the answer; a new one is needed to try again.
    setToken(null);
    if (widget.current) widget.current.api.reset(widget.current.id);
    setStatus(next);
  }

  const sent = status === "sent";
  const metreOptions = [...p.metres.keys()].filter((m, i, all) => {
    // One option per name, as the result lists them.
    const name = p.nameOf(m);
    return all.findIndex((x) => p.nameOf(x) === name) === i;
  });
  return (
    <form className="panel report" aria-labelledby={`${id}-title`} onSubmit={(e) => void send(e)}>
      <header>
        <h3 className="small" id={`${id}-title`}>
          {t("report.title")}
        </h3>
        <IconBtn icon={<X />} label={t("report.close")} onClick={p.onClose} />
      </header>
      <fieldset disabled={sent}>
        <legend>{t("report.kind")}</legend>
        {REPORT_KINDS.map((k) => (
          <label key={k}>
            <input
              type="radio"
              name={`${id}-kind`}
              checked={kind === k}
              onChange={() => setKind(k)}
            />
            {t(`report.kind.${k}` as MessageKey)}
          </label>
        ))}
      </fieldset>
      {kind === "word" && p.result.words.length > 0 && (
        <p className="report-row">
          <label htmlFor={`${id}-word`}>{t("report.word")}</label>
          <select
            id={`${id}-word`}
            lang="ur"
            disabled={sent}
            value={word}
            onChange={(e) => setWord(Number(e.currentTarget.value))}
          >
            {p.result.words.map((w, i) => (
              <option key={i} value={i}>
                {w.surface}
              </option>
            ))}
          </select>
          <label htmlFor={`${id}-weights`}>{t("report.expectedWeights")}</label>
          <input
            id={`${id}-weights`}
            dir="ltr"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={60}
            disabled={sent}
            value={weights}
            onChange={(e) => setWeights(e.currentTarget.value)}
          />
        </p>
      )}
      {(kind === "line" || kind === "metre") && (
        <p className="report-row">
          <label htmlFor={`${id}-metre`}>{t("report.expectedMetre")}</label>
          <select
            id={`${id}-metre`}
            disabled={sent}
            value={metre}
            onChange={(e) => setMetre(e.currentTarget.value)}
          >
            <option value="">{t("report.none")}</option>
            {metreOptions.map((m) => (
              <option key={m} value={m}>
                {p.nameOf(m)}
              </option>
            ))}
          </select>
        </p>
      )}
      <p className="report-row">
        <label>
          <input
            type="checkbox"
            checked={consent}
            disabled={sent}
            onChange={(e) => setConsent(e.currentTarget.checked)}
          />
          {t("report.consent")}
        </label>
      </p>
      <p className="hint">{t("report.consentHint")}</p>
      <p className="report-row">
        <label htmlFor={`${id}-note`}>{t("report.note")}</label>
        <textarea
          id={`${id}-note`}
          rows={2}
          dir="auto"
          maxLength={MAX_NOTE}
          disabled={!consent || sent}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </p>
      <div className="turnstile" ref={box} />
      <p className="hint">{t("report.botCheck")}</p>
      <p className="report-row">
        <Btn
          type="submit"
          kind="solid"
          label={t("report.send")}
          disabled={token === null || status === "sending" || sent}
        />
      </p>
      <p className={`report-status ${status}`} role="status" aria-live="polite">
        {status !== "idle" && t(STATUS_KEY[status])}
      </p>
    </form>
  );
}
