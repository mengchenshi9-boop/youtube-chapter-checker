// The mounted events kit must record exactly one page_view per page load and per client-side
// navigation (checks/page-view.mjs, run on a served dist/): PORT=4173 node checks/page-view.mjs
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:4173";
const views = () => window.__shipsiteEvents?.filter((e) => e.name === "page_view" && e.props?.probe !== true) ?? [];

// In aggregate mode the kit holds its own page_view briefly (OWN_HELPER_MS) before
// recording it, so wait for the record instead of reading the moment navigation settles.
async function settled(n) {
  await page.waitForFunction(([want]) => window.__shipsiteEvents?.filter((e) => e.name === "page_view" && e.props?.probe !== true).length >= want, [n], { timeout: 8000 });
}

const browser = await chromium.launch();
const context = await browser.newContext();
await context.addInitScript(() => { window.__shipsiteMark = true; });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

// One page_view per load, on every route.
for (const route of ["/", "/pricing/", "/refund/", "/privacy/"]) {
  await page.goto(base + route, { waitUntil: "networkidle" });
  await settled(1);
  const n = await page.evaluate(views);
  if (n.length !== 1) throw new Error(`${route}: ${n.length} page_view events, expected 1`);
}
// One page_view per client-side navigation.
await page.goto(base + "/", { waitUntil: "networkidle" });
const before = (await page.evaluate(views)).length;
await page.click('a[href="/pricing/"]');
await page.waitForURL("**/pricing/");
await settled(before + 1);
  await page.waitForTimeout(1_500); // any duplicate would be recorded by now
const after = await page.evaluate(views);
if (after.length !== before + 1) throw new Error(`client navigation: ${after.length - before} page_view, expected 1`);
if (errors.length) throw new Error(`page errors: ${errors.join(" | ")}`);
console.log("page_view: 1 per load on /, /pricing/, /refund/, /privacy/; +1 on client-side navigation; no page errors");
await browser.close();
