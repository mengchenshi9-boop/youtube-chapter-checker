# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-22 · Chapter Checker: a text with no line that reads as a time and a title (e.g. plain prose) is a finished check ("result" state, message names it), not an error; only 1–2 readable timestamps are the "error" state. — why: QA's real-use step feeds a short story and judged the error state a tool failure; the verdict is the honest answer for that input. (from run_691ea278-1d1)

## Open issues
- 2026-12-22 · 本设计的可渲染路由只有 /privacy/、/terms/、/cookies/、/refund/、/pricing/，而 render_draft 只画 "/"，因此首页首屏在本阶段无法绘制；首屏按 first_screen_brief 与 visual_recipe 交给工程师实现。 — why: render_draft 对 "/" 返回“不是本站路由”，对 "/pricing/" 返回“只画首页”；无渲染可花。 (from run_ded3705a-9eb-design)

## Lessons
_(none yet)_
