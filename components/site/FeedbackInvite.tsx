"use client";
// The one-time feedback invite after a paid checkout returns to the site with
// ?paid=1 (the payment backend's success return). Shown once per browser
// session, never without a completed checkout, and it is not a checkout
// control — it only invites the buyer to tell us how the first check went.
import { useEffect, useState } from "react";
import { uiStringsFor } from "../../lib/ui-strings";

export function FeedbackInvite({ language }: { language?: string }) {
  const t = uiStringsFor(language ?? "en");
  const [show, setShow] = useState(false);
  useEffect(() => {
    let invited = false;
    try {
      const paid = new URLSearchParams(window.location.search).get("paid") === "1";
      invited = paid && !window.sessionStorage.getItem("ycc_feedback_invited");
      if (invited) window.sessionStorage.setItem("ycc_feedback_invited", "1");
    } catch { /* storage blocked: no invite */ }
    setShow(invited);
  }, []);
  if (!show) return null;
  return (
    <aside className="feedback-invite" role="status">
      <strong>{t.feedbackTitle}</strong>
      <p>{t.feedbackBody}</p>
      <a className="ss-button-link" href="/contact/">{t.feedbackAction}</a>
    </aside>
  );
}
