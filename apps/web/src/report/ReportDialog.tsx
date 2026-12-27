// SPDX-License-Identifier: GPL-2.0-only
// The report form (WP-WEB-08, FR-REP-01/02, §8 "Web app views"): a dialog in
// the middle of the page, opened from the sign of a misra. What is sent is
// payload.ts's; consent starts off, the note can be written only with it, and
// the bot check is Turnstile, loaded when the form opens. A token is spent by
// one try, so the widget is reset after every answer. Every part has its place
// from the start: nothing the reporter does moves another part.
import { Dialog } from "@base-ui/react/dialog";
import { Switch } from "@base-ui/react/switch";
import { CheckCircle, X } from "@phosphor-icons/react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { LineResult, MetreEntry } from "@zihaf/engine";
import type { MessageKey } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { OWN } from "../taqti/own.ts";
import { TwoWays } from "../taqti/ZerAnswer.tsx";
import { Btn, IconBtn } from "../ui/controls.tsx";
import {
  buildReport,
  expectedFor,
  givenWeights,
  MAX_NOTE,
  MAX_WORD,
  MAX_REPORT_BYTES,
  outcome,
  type ReportKind,
  reportBytes,
  reportNumber,
  type SendOutcome,
} from "./payload.ts";
import { engineZers, one, phrase, pressed, type Span } from "./phrase.ts";
import { loadTurnstile, REPORT_ACTION, sitekeyFor, type TurnstileApi } from "./turnstile.ts";

export const REPORTS_URL = "/api/v1/reports";

type Status = "idle" | "sending" | "loadFailed" | "badExpected" | "longPhrase" | SendOutcome;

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
  longPhrase: "report.longPhrase",
};

interface Props {
  /** The misra reported; null while the dialog is shut. */
  readonly result: LineResult | null;
  /** The word it is about, if it was opened from one: its weight in use is what is expected. */
  readonly word: number | null;
  readonly metres: ReadonlyMap<string, MetreEntry>;
  readonly nameOf: (id: string) => string;
  /** What opened it, to take the focus back. */
  readonly opener: () => HTMLElement | null;
  readonly onClose: () => void;
}
export function ReportDialog(p: Props) {
  const back = useRef<HTMLElement | null>(null);
  // Shown until it has faded out.
  const last = useRef<{ result: LineResult; word: number | null } | null>(null);
  if (p.result) last.current = { result: p.result, word: p.word };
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
                key={`${last.current.word} ${last.current.result.input}`}
                {...last.current}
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
  /** What is wrong: the whole result, the bahr, or words of the misra side by side. */
  const [target, setTarget] = useState<"line" | "metre" | Span>(
    p.word === null ? "line" : one(p.word),
  );
  const span = typeof target === "string" ? null : target;
  const kind: ReportKind = typeof target === "string" ? target : "word";
  /** The words followed by an izafat, as the reporter has it: at first as the engine does. */
  const [zers, setZers] = useState(() => engineZers(p.result));
  const words = span && phrase(p.result, span, zers);
  const [weights, setWeights] = useState(() => givenWeights(p.result, p.word));
  const [metre, setMetre] = useState("");
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  /** The sent report's number. */
  const [number, setNumber] = useState<string | null>(null);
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
          // The normal one is 300 px wide.
          size: box.current.clientWidth < 300 ? "compact" : "normal",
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
    // Cut short, it would name another phrase.
    if (consent && words !== null && words.length > MAX_WORD) {
      setStatus("longPhrase");
      return;
    }
    const body = buildReport(
      p.result,
      { kind, consent, word: words, expected: typed, note },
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
      // The report is stored whatever becomes of the answer's body, so the
      // thanks do not wait for it; unread, only the number is missing.
      if (next === "sent")
        void res.json().then(
          (answer) => setNumber(reportNumber(answer)),
          () => undefined,
        );
    } catch {
      next = "offline";
    }
    // The token is spent whatever the answer; a new one is needed to try again.
    setToken(null);
    if (widget.current) widget.current.api.reset(widget.current.id);
    setStatus(next);
  }

  const sent = status === "sent";
  const ours = [...p.metres.keys()].filter((m) => m !== OWN);
  const metreOptions = ours.filter((m, i, all) => {
    // One option per name, as the result lists them.
    const name = p.nameOf(m);
    return all.findIndex((x) => p.nameOf(x) === name) === i;
  });
  const waiting = token === null && status !== "loadFailed" && status !== "sending";
  // An answer is said before the wait for the next check.
  const saying = status !== "idle" ? t(STATUS_KEY[status]) : waiting ? t("report.checking") : "";
  const choose = (to: "line" | "metre" | Span): void => {
    setTarget(to);
    if (status === "badExpected" || status === "longPhrase") setStatus("idle");
  };
  const inSpan = (i: number): boolean => span !== null && span.from <= i && i <= span.to;
  const pairs = span ? Array.from({ length: span.to - span.from }, (_, k) => span.from + k) : [];
  return (
    <>
      <header>
        <Dialog.Title>{t("report.title")}</Dialog.Title>
        <IconBtn icon={<X />} label={t("report.close")} onClick={p.onClose} />
      </header>
      {sent && (
        // Over the form, which keeps the dialog's size.
        <div className="thanks">
          <CheckCircle weight="fill" aria-hidden="true" />
          <p role="status">{t("report.sent")}</p>
          {number !== null && (
            <div className="number">
              <p>{t("report.number")}</p>
              <code dir="ltr" translate="no">
                {number}
              </code>
              <p className="hint">{t("report.numberHint")}</p>
            </div>
          )}
          <Btn kind="solid" label={t("report.close")} onClick={p.onClose} autoFocus />
        </div>
      )}
      <form className={sent ? "done" : undefined} onSubmit={(e) => void send(e)}>
        <div className="ask">
          <div className="field">
            <span className="name" id={`${id}-target`}>
              {t("report.target")}
            </span>
            <div className="target" role="group" aria-labelledby={`${id}-target`}>
              <div className="words" lang="ur" dir="rtl">
                {p.result.words.map((w, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={inSpan(i)}
                    onClick={() => choose(pressed(span, i))}
                  >
                    {w.surface}
                  </button>
                ))}
              </div>
              <div className="whole">
                {(["line", "metre"] as const).map((x) => (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={target === x}
                    onClick={() => choose(x)}
                  >
                    {t(`report.kind.${x}`)}
                  </button>
                ))}
              </div>
              {/* The place of one pair is kept, so choosing a second word moves nothing. */}
              <div className="pairs">
                {pairs.length === 0 && <p className="hint">{t("report.phraseHint")}</p>}
                {pairs.map((i) => {
                  const two = phrase(p.result, { from: i, to: i + 1 }, zers);
                  return (
                    <div className="zer-row" key={i} role="group" aria-label={two}>
                      <bdi lang="ur" className="w">
                        {two}
                      </bdi>
                      <TwoWays
                        value={zers.has(i)}
                        onPress={(is) =>
                          setZers(
                            (was) => new Set(is ? [...was, i] : [...was].filter((x) => x !== i)),
                          )
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${id}-right`}>{t("report.right")}</label>
            {span === null ? (
              <select
                id={`${id}-right`}
                aria-describedby={`${id}-right-hint`}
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
            ) : (
              <input
                id={`${id}-right`}
                aria-describedby={`${id}-right-hint`}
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
            )}
            <p className="hint" id={`${id}-right-hint`}>
              {t(span === null ? "report.metreHint" : "report.weightsHint")}
            </p>
          </div>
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
            <textarea
              rows={2}
              dir="auto"
              aria-label={t("report.note")}
              placeholder={t(consent ? "report.note" : "report.noteOff")}
              disabled={!consent}
              maxLength={MAX_NOTE}
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
            />
          </div>
          <div>
            <div className="turnstile" ref={box} />
            <p className="hint">
              {t("report.botCheck")}{" "}
              <a href="/privacy/" target="_blank" rel="noopener">
                {t("report.privacy")}
              </a>
            </p>
          </div>
        </div>
        <footer>
          <p role="status" className={status === "idle" || status === "sending" ? undefined : "no"}>
            {sent ? "" : saying}
          </p>
          <Btn
            type="submit"
            kind="solid"
            label={t("report.send")}
            disabled={token === null || status === "sending"}
          />
        </footer>
      </form>
    </>
  );
}
