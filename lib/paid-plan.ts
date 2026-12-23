// The one place the page's own code learns that the signed-in visitor is on a paid plan.
// components/AccountArea publishes the account it fetched; a component that should act
// only for a paid plan subscribes here instead of calling /api/auth or guessing from a price.
export type PaidPlan = { tier: string };

const EVENT = "shipsite:plan";
const KEY = "__shipsitePlan";

export function publishPlan(plan: PaidPlan | null): void {
  const w = window as unknown as Record<string, unknown>;
  if (plan) w[KEY] = plan; else delete w[KEY];
  window.dispatchEvent(new Event(EVENT));
}

/** True when a signed-in visitor's plan is a paid one (any tier but "free" or empty). */
export function readPaidPlan(): PaidPlan | null {
  const plan = (window as unknown as Record<string, PaidPlan | undefined>)[KEY];
  return plan && typeof plan.tier === "string" && plan.tier !== "free" ? plan : null;
}

/** Calls fn now and on every plan change; returns the unsubscribe. */
export function subscribePlan(fn: (plan: PaidPlan | null) => void): () => void {
  const run = () => fn(readPaidPlan());
  run();
  window.addEventListener(EVENT, run);
  return () => window.removeEventListener(EVENT, run);
}
