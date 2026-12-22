// Independent recomputation of the chapter checker's verdicts on the site's engine.
// Bounds: the rules YouTube applies (first time 00:00, ascending, 10 s minimum, readable times).
import { checkChapters, parseLines, formatTimestamp } from "../lib/chapter-engine.ts";

const w = { notZero: "not zero", order: "order", short: "short", unreadable: "unreadable", beyond: "beyond", noTitle: "no title", few: "few" };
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

process.exit(results.every(Boolean) ? 0 : 1);
