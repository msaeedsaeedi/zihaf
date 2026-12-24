// SPDX-License-Identifier: GPL-2.0-only
// The report form (WP-WEB-08, FR-REP-01/02, §8 "Web app views"): a dialog in
// the middle of the page, opened from the sign of a misra. What is sent is
// payload.ts's; consent starts off, the note is asked for only with it, and
// the bot check is Turnstile, loaded when the form opens. A token is spent by
// one try, so the widget is reset after every answer.
import { Dialog } from "@base-ui/react/dialog";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Switch } from "@base-ui/react/switch";
import { CheckCircle, X } from "@phosphor-icons/react";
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
  /** The misra reported; null while the dialog is shut. */
  readonly result: LineResult | null;
  readonly metres: ReadonlyMap<string, MetreEntry>;
  readonly nameOf: (id: string) => string;
  /** What opened it, to take the focus back. */
  readonly opener: () => HTMLElement | null;
  readonly onClose: () => void;
}
export function ReportDialog(p: Props) {
  const back = useRef<HTMLElement | null>(null);
  // Shown until it has faded out.
  const last = useRef<LineResult | null>(null);
  if (p.result) last.current = p.result;
  useEffect(() => {
    if (p.result) back.current = p.opener();
  }, [p.result !== null]);
  return (
    <Dialog.Root
      open={p.result !== null}
      onOpenChange={(open) => {
        if (!open) p.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="scrim" />
        <Dialog.Viewport className="middle">
          <Dialog.Popup className="report" finalFocus={back}>
            {/* Keyed by the misra: consent and a note given for one text do not
                carry over to another. */}
            {last.current && (
              <Form
                key={last.current.input}
                result={last.current}
                metres={p.metres}
                nameOf={p.nameOf}
                onClose={p.onClose}
              />
            )}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Form(p: Omit<Props, "result" | "opener"> & { readonly result: LineResult }) {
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
  const head = (
    <header>
      <Dialog.Title>{t("report.title")}</Dialog.Title>
      <IconBtn icon={<X />} label={t("report.close")} onClick={p.onClose} />
    </header>
  );
  if (sent)
    return (
      <>
        {head}
        <div className="thanks">
          <CheckCircle weight="fill" aria-hidden="true" />
          <p role="status">{t("report.sent")}</p>
          <Btn kind="solid" label={t("report.close")} onClick={p.onClose} autoFocus />
        </div>
      </>
    );
  const waiting = token === null && status !== "loadFailed" && status !== "sending";
  // An answer is said before the wait for the next check.
  const saying = status !== "idle" ? t(STATUS_KEY[status]) : waiting ? t("report.checking") : "";
  return (
    <form onSubmit={(e) => void send(e)}>
      {head}
      <div className="ask">
        <blockquote lang="ur" dir="rtl">
          {p.result.input}
        </blockquote>
        <div className="field">
          <span className="name" id={`${id}-kind`}>
            {t("report.kind")}
          </span>
          <RadioGroup
            className="picks"
            aria-labelledby={`${id}-kind`}
            value={kind}
            onValueChange={(k: ReportKind) => setKind(k)}
          >
            {REPORT_KINDS.filter((k) => k !== "word" || p.result.words.length > 0).map((k) => (
              <Radio.Root key={k} value={k} nativeButton render={<button type="button" />}>
                {t(`report.kind.${k}` as MessageKey)}
              </Radio.Root>
            ))}
          </RadioGroup>
        </div>
        {kind === "word" && (
          <>
            <div className="field">
              <span className="name" id={`${id}-word`}>
                {t("report.word")}
              </span>
              <RadioGroup
                className="picks"
                lang="ur"
                aria-labelledby={`${id}-word`}
                value={word}
                onValueChange={(w: number) => setWord(w)}
              >
                {p.result.words.map((w, i) => (
                  <Radio.Root key={i} value={i} nativeButton render={<button type="button" />}>
                    {w.surface}
                  </Radio.Root>
                ))}
              </RadioGroup>
            </div>
            <div className="field">
              <label htmlFor={`${id}-weights`}>{t("report.expectedWeights")}</label>
              <input
                id={`${id}-weights`}
                aria-describedby={`${id}-weights-hint`}
                aria-invalid={status === "badExpected"}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                maxLength={60}
                value={weights}
                onChange={(e) => {
                  setWeights(e.currentTarget.value);
                  if (status === "badExpected") setStatus("idle");
                }}
              />
              <p className="hint" id={`${id}-weights-hint`}>
                {t("report.weightsHint")}
              </p>
            </div>
          </>
        )}
        {(kind === "line" || kind === "metre") && (
          <div className="field">
            <label htmlFor={`${id}-metre`}>{t("report.expectedMetre")}</label>
            <select
              id={`${id}-metre`}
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
          </div>
        )}
        <div className="field">
          <label className="switch-row">
            <Switch.Root
              className="switch consent"
              checked={consent}
              onCheckedChange={setConsent}
              aria-describedby={`${id}-consent`}
            >
              <Switch.Thumb />
            </Switch.Root>
            {t("report.consent")}
          </label>
          <p className="hint" id={`${id}-consent`}>
            {t("report.consentHint")}
          </p>
        </div>
        {consent && (
          <div className="field">
            <label htmlFor={`${id}-note`}>{t("report.note")}</label>
            <textarea
              id={`${id}-note`}
              rows={3}
              dir="auto"
              maxLength={MAX_NOTE}
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
            />
          </div>
        )}
        <div>
          <div className="turnstile" ref={box} />
          <p className="hint">{t("report.botCheck")}</p>
        </div>
      </div>
      <footer>
        <Btn
          type="submit"
          kind="solid"
          label={t("report.send")}
          disabled={token === null || status === "sending"}
        />
        <Btn label={t("report.close")} onClick={p.onClose} />
        <p role="status" className={status === "idle" || status === "sending" ? undefined : "no"}>
          {saying}
        </p>
      </footer>
    </form>
  );
}
