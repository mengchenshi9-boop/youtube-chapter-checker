// Independent recomputation of the chapter checker's verdicts on the site's engine.
// Bounds: the rules YouTube applies (first time 00:00, ascending, 10 s minimum, readable times).
import { checkChapters, parseLines, formatTimestamp } from "../lib/chapter-engine.ts";

const w = { notZero: "not zero", order: "order", short: "short", unreadable: "unreadable", beyond: "beyond", noTitle: "no title", few: "few", none: "none", lastShort: (s) => `last short ${s}`, lastUnverified: "last unverified", lastUnverifiedMessage: "last unverified message" };
const run = (lines, duration = null) => checkChapters({ lines, duration }, w);
const flagged = (r, word) => r.verdicts.filter((v) => v.reasons.includes(word)).length;
const results = [];
const m = (name, ok, value, unit, detail) => { results.push(ok); console.log(`MEASURE ${JSON.stringify({ name, ok, value, unit, detail })}`); };

const clean = "00:00 Intro\n00:10 Gear\n00:20 The first question\n00:45 Questions\n1:30 Wrap up";
const r1 = run(clean, 120);
m("clean 4-line list passes", r1.state === "result" && r1.verdicts.every((v) => v.ok) && r1.corrected.length === 5, `${r1.state}/${r1.corrected.length}`, "state/chapters", "expected result/5, no flagged line");

const r2 = run("00:10 Intro\n00:30 Gear\n01:00 End");
m("starts at 00:10 flagged and fixed to 00:00", flagged(r2, "not zero") === 1 && r2.corrected[0].startsWith("00:00"), flagged(r2, "not zero"), "flagged", "expected 1, corrected line starts 00:00");

const r3 = run("00:00 A\n00:30 B\n00:20 C\n01:00 D");
m("out-of-order line flagged", flagged(r3, "order") >= 1 && !r3.verdicts[2].ok, flagged(r3, "order"), "flagged", "expected >=1 on line 3");

const r4 = run("00:00 A\n00:05 B\n00:30 C\n01:00 D", 90);
m("under-10s chapter flagged", flagged(r4, "short") === 1, flagged(r4, "short"), "flagged", "expected 1");

const r5 = run("00:00 A\n00:30 B\n02:10 C\n03:00 D", 120);
m("beyond video length flagged", flagged(r5, "beyond") === 2, flagged(r5, "beyond"), "flagged", "expected 2 with a 2:00 video");

const r6 = run("00:00 A\n00:30 B");
m("two lines is too few", r6.state === "error", r6.state, "state", "expected error");

const r7 = run("hello there\nno times here\nstill none");
m("text with no timestamps finishes with a message", r7.state === "result" && r7.verdicts.length > 0 && r7.verdicts.every((v) => v.reasons.includes("unreadable")), r7.state, "state", "expected result, every line unreadable, no throw");

// One timestamp format round-trips: 3725 s -> 1:02:05 and back.
const t = formatTimestamp(3725);
m("hour-long timestamps round-trip", t === "1:02:05", t, "text", "expected 1:02:05");

const big = Array.from({ length: 400 }, (_, i) => `${formatTimestamp(i * 10)} Line ${i}`).join("\n");
const t0 = performance.now();
const r8 = run(big);
const ms = Math.round(performance.now() - t0);
m("400-line list judged in < 500 ms", ms < 500 && r8.verdicts.length === 400, ms, "ms", "400 verdicts");

const parsed = parseLines("00:00 Intro 00:10 Gear");
m("two timestamps on one line split into two chapters", parsed.length === 2, parsed.length, "entries", "expected 2");

// The last chapter runs to the video length: it is judged, never auto-fixed, and flagged when unchecked.
const three = "00:00 Intro\n00:30 Demo\n01:20 Recap";
const lastOf = (r, word) => { const v = r.verdicts[2]; return `${r.summary}|Recap:${v.ok ? "ok" : "fail"}:${v.reasons.join("+")}|fixed:${v.fixed === null ? "out" : "kept"}|corrected:${r.corrected.length}|message:${r.message}`; };
const lastsOk = (r, recapOk, inCorrected, message, reason) =>
  r.verdicts[0].ok && r.verdicts[0].reasons.length === 0 && r.verdicts[1].ok && r.verdicts[1].reasons.length === 0
  && r.verdicts[2].ok === recapOk && (r.verdicts[2].fixed !== null) === inCorrected
  && r.corrected.includes("00:00 Intro") && r.corrected.includes("00:30 Demo") && r.corrected.includes("01:20 Recap") === inCorrected
  && r.message === message && (!reason || r.verdicts[2].reasons.includes(reason));

const r9 = run(three, 90);
m("90 s video: last chapter of 10 s passes, 3 of 3, no message", lastsOk(r9, true, true, null) && r9.summary === "3 of 3 lines pass" && r9.segments.length === 3 && r9.segments[2].seconds === 10, lastOf(r9), "summary|last verdict", "expected 3 of 3 lines pass, Recap ok and kept, message null");

const r10 = run(three, 89);
m("89 s video: 9-second last chapter flagged, not passed, not fixed", lastsOk(r10, false, false, null, "last short 9") && r10.summary === "2 of 3 lines pass" && r10.segments.length === 2, lastOf(r10), "summary|last verdict", "expected 2 of 3 lines pass, Recap fails with 9-second reason and is out of the corrected list");

for (const seconds of [80, 50]) {
  const r = run(three, seconds);
  m(`${seconds} s video: last chapter beyond the video length`, lastsOk(r, false, false, null, "beyond") && r.summary === "2 of 3 lines pass", lastOf(r), "summary|last verdict", "expected 2 of 3 lines pass, Recap fails with beyond and is out of the corrected list");
}

const r11 = run(three, null);
m("no video length: last chapter reported as not checked, kept in the corrected list", lastsOk(r11, false, true, "last unverified message", "last unverified") && r11.summary === "2 of 3 lines pass", lastOf(r11), "summary|last verdict", "expected 2 of 3 lines pass, Recap fails with the not-checked reason, kept in the corrected list, message shown");

const r12 = run(clean, null);
m("no video length, clean 5-line list: first four pass, last not checked, corrected length 5", r12.summary === "4 of 5 lines pass" && r12.verdicts.slice(0, 4).every((v) => v.ok) && !r12.verdicts[4].ok && r12.verdicts[4].reasons.includes("last unverified") && r12.verdicts[4].fixed !== null && r12.corrected.length === 5 && r12.message === "last unverified message", `${r12.summary}/corrected ${r12.corrected.length}`, "summary/chapters", "expected 4 of 5 lines pass, corrected 5, message shown");

// Pricing-copy regressions: the page's money words must come from the backend
// contract (backend/site-api.mjs TIERS + INTRO), never drift from it.
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const api = read("../backend/site-api.mjs");
const copyResults = [];
const mCopy = (name, ok, value, unit, detail) => { copyResults.push(m(name, ok, value, unit, detail)); };
const tier = (id) => { const m2 = api.match(new RegExp(`"?${id}"?:\\s*\\{[^}]*price:\\s*(\\d+)`)); if (!m2) throw new Error(`tier ${id} not found`); return Number(m2[1]); };
const introUsd = Number(api.match(/INTRO\s*=\s*\{[^}]*firstPeriodUsd:\s*(\d+)/)?.[1]);
const proMonthly = tier("pro");
const strings = read("../lib/ui-strings.ts");
const str = (k) => strings.match(new RegExp(`\\b${k}:\\s*"([^"]*)"`))?.[1] ?? "";

m("intro terms string quotes TIERS.pro + INTRO", str("proIntroTerms") === `$${introUsd} for your first month for new customers, then $${proMonthly}/mo`, str("proIntroTerms"), "text", `expected $${introUsd} first month then $${proMonthly}/mo, straight from TIERS.pro and INTRO`);
m("Pro buy button names intro and renewal price", str("buyPro") === `Get Pro — $${introUsd} first month, then $${proMonthly}/month`, str("buyPro"), "text", `expected Get Pro — $${introUsd} first month, then $${proMonthly}/month`);
m("yearly buttons quote TIERS yearly prices", str("buyProYearly") === `Get Pro yearly — $${tier("pro-annual")}/year` && str("buyStudioYearly") === `Get Studio yearly — $${tier("studio-annual")}/year` && str("buyStudio") === `Get Studio — $${tier("studio")}/month`, `${str("buyProYearly")} | ${str("buyStudio")} | ${str("buyStudioYearly")}`, "text", "expected $79/year, $19/month, $169/year from TIERS");

const purchaseKeys = [...strings.matchAll(/^\s*(buy\w*|\w*[Tt]erms|planNotOnSale|\w*Feature\d|perMonth|checkedOn):/gm)].map((mm) => mm[1]);
const qmark = purchaseKeys.filter((k) => str(k).includes("?"));
m("no purchase-card string carries a ? placeholder", qmark.length === 0 && purchaseKeys.length >= 8, qmark.join(","), "keys with ?", `expected none across ${purchaseKeys.length} purchase-card strings`);

const pricing = read("../components/native/PricingPage.tsx");
m("paid cards no longer read Coming soon", !pricing.includes("planSoon") && pricing.includes("planNotOnSale") && !pricing.includes("Coming soon"), planNotOnSaleProbe(pricing), "state", "expected planNotOnSale reason text, no Coming soon badge");

const analytics = read("../components/Analytics.tsx");
m("visit event fires once per session through dataLayer", /event:\s*"visit"/.test(analytics) && analytics.includes("sessionStorage"), /event:\s*"visit"/.test(analytics) ? "present" : "absent", "source", "expected a sessionStorage-guarded anonymous visit event pushed to dataLayer");

function planNotOnSaleProbe(src) {
  return src.includes("planNotOnSale") ? "planNotOnSale" : "missing";
}

process.exit(results.every(Boolean) ? 0 : 1);
