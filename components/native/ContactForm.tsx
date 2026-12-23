"use client";

import { useState, type FormEvent } from "react";
import type { UiStrings } from "../../lib/ui-strings";

type Props = { t: UiStrings };

/** The contact form: posts to the site's own Worker and says in the status line whether the message was stored. */
export function ContactForm({ t }: Props) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [detail, setDetail] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = { name: String(data.get("name") ?? ""), email: String(data.get("email") ?? ""), message: String(data.get("message") ?? "") };
    if (!body.email || !body.message) { setStatus("error"); setDetail(t.contactMissing); return; }
    setPending(true);
    setStatus("sending"); setDetail(t.contactSending);
    try {
      const response = await fetch("/api/_site/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        const problem = await response.json().catch(() => ({}) as { error?: string });
        throw new Error(problem.error === "rate_limited" ? t.contactRateLimited : problem.error === "invalid_input" ? t.contactInvalid : t.contactFailed);
      }
      const answer = await response.json().catch(() => ({}) as { ok?: boolean });
      if (answer.ok !== true) throw new Error(t.contactFailed);
      form.reset();
      setStatus("sent"); setDetail(t.contactSent);
    } catch (error) {
      setStatus("error");
      setDetail(error instanceof Error && known.has(error.message) ? error.message : t.contactFailed);
    } finally {
      setPending(false);
    }
  }

  const known = new Set([t.contactRateLimited, t.contactInvalid, t.contactFailed]);
  const state = status === "sent" ? "sent" : status === "error" ? "error" : undefined;

  return (
    <form className="cc-form contact-form" data-shipsite-contact data-state={state} onSubmit={submit} noValidate>
      <div className="contact-fields">
        <label className="cc-field">
          <span className="cc-label">{t.contactName}</span>
          <input name="name" type="text" maxLength={100} autoComplete="name" />
        </label>
        <label className="cc-field">
          <span className="cc-label">{t.contactEmail}</span>
          <input name="email" type="email" maxLength={200} required autoComplete="email" aria-describedby="contact-status" />
        </label>
        <label className="cc-field">
          <span className="cc-label">{t.contactMessage}</span>
          <textarea name="message" maxLength={4000} rows={7} required aria-describedby="contact-status" />
        </label>
      </div>
      <div className="contact-actions">
        <button className="cc-submit" type="submit" aria-busy={pending} data-state={state}>{pending ? t.contactSending : t.contactSend}</button>
        <p data-shipsite-status role="status" aria-live="polite" className="cc-status">{status === "idle" ? "" : detail}</p>
      </div>
      <p className="contact-retention">{t.contactRetention}</p>
    </form>
  );
}
