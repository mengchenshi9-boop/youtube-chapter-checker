"use client";

import { useEffect, useState } from "react";
import type { UiStrings } from "../lib/ui-strings";
import { readPaidPlan, subscribePlan, type PaidPlan } from "../lib/paid-plan";

/**
 * One modest line inviting feedback, shown only after a finished check by a signed-in
 * visitor on a paid plan (the account components/AccountArea fetched). With no account
 * or the free plan it renders nothing, so the free tier is unchanged and nothing is guessed.
 */
export function PaidReviewInvite({ t }: { t: UiStrings }) {
  const [paid, setPaid] = useState<PaidPlan | null>(null);
  useEffect(() => subscribePlan(setPaid), []);
  if (!paid) return null;
  return (
    <p className="ss-hint cc-review" data-paid-review>
      {t.reviewInvite}{" "}
      <a href="/contact/">{t.reviewInviteLink}</a>
    </p>
  );
}
