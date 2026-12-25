"use client";

import { useMemo, useRef, useState } from "react";
import { formatMessage, uiStringsFor } from "../../lib/ui-strings";
import type { UiStrings } from "../../lib/ui-strings";
import { checkChapters } from "../../lib/chapter-engine";
import { PrimaryAction } from "../Layout";
import { SiteEvents } from "../SiteEvents";

type Props = { t: UiStrings; id?: string };

const START_LINES = "00:00 Intro\n00:10 Gear\n00:20 The first question\n00:45 Questions\n1:30 Wrap up";
const EXAMPLE = "00:00 Intro\n00:45 Gear\n00:52 The first question\n2:10 Questions\n1:30 Wrap up";

/** The checker: one bounded frame; the chapter list goes in, the verdicts land right under the button. */
export default function ChapterChecker({ t, id = "chapter-tool" }: Props) {
  const [lines, setLines] = useState("");
  const [durationText, setDurationText] = useState("");
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState<"idle" | "ok" | "error">("idle");
  const [fileError, setFileError] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const durationRaw = durationText.trim();
  const durationInvalid = durationRaw !== "" && !/^\d+$/.test(durationRaw);
  const duration = durationInvalid || durationRaw === "" ? null : Number(durationRaw);
  const hasLines = lines.trim() !== "";
  const ready = hasLines && !durationInvalid;

  function changeLines(value: string) {
    setLines(value);
    setRun(0);
    setFileError("");
  }

  const result = useMemo(() => {
    if (!run || !ready) return null;
    return checkChapters({ lines, duration }, {
      notZero: t.reasonNotZero, order: t.reasonOrder, short: t.reasonShort,
      unreadable: t.reasonUnreadable, beyond: t.reasonBeyond, noTitle: t.reasonNoTitle, few: t.fewMessage, none: t.noneMessage,
      lastShort: (seconds: number) => formatMessage(t.reasonLastShort, { seconds }), lastUnverified: t.reasonLastUnverified, lastUnverifiedMessage: t.lastUnverifiedMessage,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const state = !result ? "idle" : result.state === "error" ? "error" : "result";

  function onRun() {
    if (!ready) {
      if (hasLines) document.getElementById(`${id}-duration`)?.focus();
      else box.current?.focus();
      return;
    }
    setCopied("idle");
    setRun((n) => n + 1);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  async function copy() {
    if (!result) return;
    try {
      const text = result.corrected.join("\n");
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // Clipboard API refused (permissions, an embedded browser): fall back to a selected textarea.
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.className = "cc-copy-fallback";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        if (!ok) throw new Error("copy refused");
      }
      setCopied("ok");
      window.setTimeout(() => setCopied("idle"), 2500);
    } catch {
      setCopied("error");
    }
  }

  return (
    <section
      id={id}
      aria-label={t.toolLabel}
      className="ss-tool cc-tool"
      data-capability="chapter-checker"
      data-operation="tool-spec"
      data-state={state}
      data-ready={ready ? "" : undefined}
      data-error={state === "error" ? "too_few_lines" : undefined}
    >
      <SiteEvents />
      <label className="cc-label" htmlFor={`${id}-lines`}>{t.linesLabel}</label>
      <textarea
        id={`${id}-lines`}
        ref={box}
        name="lines"
        data-tool-input="lines"
        className="cc-lines"
        rows={4}
        spellCheck={false}
        placeholder={t.linesPlaceholder}
        value={lines}
        onChange={(e) => changeLines(e.target.value)}
      />
      <div className="cc-input-actions">
        <label className="ss-secondary cc-file">
          {t.chooseFile}
          <input
            type="file"
            accept=".txt,text/plain"
            className="cc-file-input"
            aria-label={t.chooseFile}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              file.text().then((text) => changeLines(text)).catch(() => setFileError(t.fileUnreadable));
            }}
          />
        </label>
        <button type="button" className="cc-quiet" data-shipsite-example data-demo-sample onClick={() => { setLines(EXAMPLE); setDurationText("90"); setFileError(""); setRun((n) => n + 1); }}>{t.exampleButton}</button>
        <button type="button" className="cc-quiet" onClick={() => { setLines(""); setDurationText(""); setRun(0); setFileError(""); }}>{t.clearButton}</button>
        {fileError ? <span className="cc-error" role="alert">{fileError}</span> : null}
      </div>

      <PrimaryAction
        className="cc-check"
        data-jtbd-action="run-check"
        aria-disabled={!ready || undefined}
        hint={t.privacyNote}
        onClick={onRun}
      >
        {ready ? t.checkButton : hasLines ? t.checkInvalidDuration : t.checkNotReady}
      </PrimaryAction>

      <details className="ss-tool-more">
        <summary>{t.moreOptions}</summary>
        <div className="cc-duration">
          <div>
            <label className="cc-label" htmlFor={`${id}-duration`}>{t.durationLabel}</label>
            <input
              id={`${id}-duration`}
              name="duration"
              type="text"
              inputMode="numeric"
              data-tool-input="duration"
              className="cc-duration-input"
              placeholder={t.durationPlaceholder}
              value={durationText}
              aria-invalid={durationInvalid || undefined}
              aria-describedby={durationInvalid ? `${id}-duration-error` : `${id}-duration-hint`}
              onChange={(e) => { setDurationText(e.target.value); setRun(0); }}
            />
            <p id={`${id}-duration-hint`} className="ss-hint">{t.durationHint}</p>
            {durationInvalid ? <p id={`${id}-duration-error`} className="cc-error" role="alert">{t.durationInvalid}</p> : null}
          </div>
        </div>
      </details>

      {result ? (
        <div
          ref={resultRef}
          className="cc-result"
          data-tool-output={result.corrected.join("\n")}
          data-state={state}
          role="status"
          aria-live="polite"
        >
          <p className="cc-summary"><strong>{formatMessage(t.linesPass, { pass: result.verdicts.filter((v) => v.ok).length, total: result.verdicts.length })}</strong></p>
          <div className="chapter-bar" role="img" aria-label={t.barLabel}>
            {result.segments.map((s, i) => <span key={i} className={s.ok ? "ok" : "bad"} style={{ flexGrow: Math.max(s.seconds, 1) }} />)}
          </div>
          <ol className="cc-verdicts">
            {result.verdicts.map((v, i) => (
              <li key={i} className={v.ok ? "ok" : "bad"}>
                <span className="cc-raw">{v.raw}</span>
                <span className="cc-tag">{v.ok ? t.verdictPass : t.verdictFix}</span>
                {v.reasons.length ? <span className="cc-reasons">{v.reasons.join("; ")}.</span> : null}
              </li>
            ))}
          </ol>
          {result.message ? <p className="cc-message">{result.message}</p> : null}
          {result.corrected.length >= 3 ? (
            <div className="cc-corrected">
              <h3 className="cc-sub">{t.correctedTitle}</h3>
              <pre className="cc-fixed">{result.corrected.join("\n")}</pre>
              <p className="ss-hint">{t.correctedNote}</p>
              <button type="button" className="ss-secondary" data-copy-result onClick={copy}>{copied === "ok" ? t.copied : copied === "error" ? t.copyFailed : t.copyButton}</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export { uiStringsFor };
