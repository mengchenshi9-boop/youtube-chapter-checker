// YouTube Chapter Checker: real-use test on the deployed site.
// SHIPSITE_URL, SHIPSITE_BROWSER (chromium|webkit), SHIPSITE_FIXTURES (optional manifest path).
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const URL_ = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const controls = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
// responses the test itself expects to fail (the contact endpoint until this site's D1 database exists)
const allowResponse = [];
let allowContact503 = false;
const realInput = [];
const contact = { ok: false };
const pricing = { ok: false };
const clean = (s) => String(s).replace(/\s+/g, " ").trim();

function watch(page) {
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (/\[Report Only\]|report-only mode/i.test(text)) return;
    // the browser's own notice of the expected contact 503 (see allowResponse)
    if (allowContact503 && /status of 503/.test(text)) return;
    consoleErrors.push(clean(text).slice(0, 160));
  });
  page.on("requestfailed", (r) => {
    if (r.url().startsWith(URL_) && !/favicon|site\.webmanifest/.test(r.url()) && !/cancel/i.test(r.failure()?.errorText || "")) failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText}`);
  });
  page.on("response", (r) => {
    if (r.url().startsWith(URL_) && r.status() >= 400 && !allowResponse.some((f) => f(r))) failedRequests.push(`${r.status()} ${r.url()}`);
  });
}

async function checkOverflow(page, name) {
  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
  if (w.sw > w.vw + 1) overflow.push(`${name}: ${w.sw} > ${w.vw}`);
}

async function toolFlow(ctx, { phone = false, label = "" } = {}) {
  const page = await ctx.newPage();
  watch(page);
  await page.goto(URL_ + "/", { waitUntil: "networkidle" });
  const tag = label ? `${label} ` : "";
  const sel = "[data-capability='chapter-checker']";
  const lines = page.locator("[data-tool-input='lines']");
  const check = page.locator("[data-jtbd-action='run-check']");
  const out = page.locator("[data-capability='chapter-checker'] [data-tool-output]");

  // Fresh load: empty state, no result, start not ready.
  await check.scrollIntoViewIfNeeded();
  controls.push({ name: `${tag}idle`, ok: (await out.count()) === 0 && (await check.getAttribute("aria-disabled")) === "true", detail: "no result box, start not ready" });
  await check.click({ force: true });
  controls.push({ name: `${tag}press when not ready`, ok: (await lines.evaluate((e) => document.activeElement === e)), detail: "focus moved to the empty input" });

  // Example, then check.
  await page.locator(sel, { hasText: "" }).getByRole("button", { name: /example/i }).first().click();
  await check.click();
  await out.waitFor({ timeout: 5000 });
  const firstOut = await out.getAttribute("data-tool-output");
  const verdicts = await page.locator(".cc-verdicts li").count();
  controls.push({ name: `${tag}example + check`, ok: !!firstOut && verdicts >= 5, detail: `${verdicts} lines judged` });
  const badCount = await page.locator(".cc-verdicts li.bad").count();
  controls.push({ name: `${tag}example shows faults`, ok: badCount >= 2, detail: `${badCount} lines to fix` });

  // Copy.
  await page.locator("[data-copy-result]").click();
  await page.locator("[data-copy-result]").filter({ hasText: /copied|failed/i }).waitFor({ timeout: 5000 }).catch(() => {});
  const copied = clean(await page.locator("[data-copy-result]").innerText());
  controls.push({ name: `${tag}copy`, ok: /copied/i.test(copied), detail: copied.slice(0, 40) });

  // Duration: invalid, then valid.
  const more = page.locator("summary", { hasText: /more options/i });
  const dur = page.locator("[data-tool-input='duration']");
  if (await more.count() && !(await dur.isVisible())) await more.click();
  await dur.fill("abc");
  controls.push({ name: `${tag}invalid duration`, ok: (await page.locator(".cc-error[role='alert']").count()) >= 1, detail: "error beside field" });
  await dur.fill("300");
  await check.click();
  await page.waitForTimeout(300);
  controls.push({ name: `${tag}duration 300`, ok: /beyond|past the end|longer than/i.test(await page.locator(sel).innerText()), detail: "line past the video length flagged" });

  // A clean list passes.
  await lines.fill("00:00 Intro\n00:30 Gear\n01:00 The first question\n02:00 Wrap up");
  await check.click();
  await page.waitForTimeout(300);
  const cleanOut = (await out.getAttribute("data-tool-output")) || "";
  controls.push({ name: `${tag}clean list passes`, ok: await page.locator(".cc-verdicts li.bad").count() === 0 && cleanOut.startsWith("00:00"), detail: cleanOut.slice(0, 40) });

  // Clear.
  await page.getByRole("button", { name: /^clear/i }).click();
  controls.push({ name: `${tag}clear`, ok: (await lines.inputValue()) === "" && (await out.count()) === 0, detail: "input and result emptied" });

  // Real file first, when a manifest is given.
  if (process.env.SHIPSITE_FIXTURES) {
    const m = JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES, "utf8"));
    const a = m.assignments.find((x) => x.tool === "chapter-checker");
    const fx = a && m.fixtures[a.fixture];
    if (fx) {
      const file = path.join(process.cwd(), m.dir, fx.file);
      const t0 = Date.now();
      await page.locator("input[type=file]").first().setInputFiles(file);
      await page.waitForFunction(() => (document.querySelector("[data-tool-input='lines']")?.value || "").length > 1000, null, { timeout: 15000 });
      await check.click();
      await out.waitFor({ timeout: 15000 });
      const n = await page.locator(".cc-verdicts li").count();
      const unreadable = await page.locator(".cc-verdicts li.bad").count();
      realInput.push({ tool: "chapter-checker", fixtures: [a.fixture], ok: n >= 3 && unreadable >= 3, finished: true, seconds: Math.round((Date.now() - t0) / 1000), detail: `prose: ${unreadable} of ${n} lines unreadable as chapters` });
    }
  }

  await checkOverflow(page, `${tag}home`);
  if (!phone) {
    const geo = await page.evaluate(() => {
      const q = (s) => document.querySelector(s)?.getBoundingClientRect();
      return { ih: innerHeight, lines: q("[data-tool-input='lines']")?.bottom, check: q("[data-jtbd-action='run-check']")?.bottom };
    });
    controls.push({ name: "first screen holds tool", ok: geo.lines <= geo.ih && geo.check <= geo.ih, detail: `lines ${Math.round(geo.lines)}, start ${Math.round(geo.check)}, screen ${geo.ih}` });
  }
  await page.screenshot({ path: `.cache/shots/verify-${tag || "desk"}${phone ? "-phone" : ""}.jpg`, type: "jpeg", quality: 60 });
  await page.close();
}

async function contactFlow(ctx) {
  const page = await ctx.newPage();
  watch(page);
  allowContact503 = true;
  allowResponse.push((r) => r.url().includes("/api/_site/contact") && r.status() === 503);
  await page.goto(URL_ + "/contact/", { waitUntil: "networkidle" });
  const form = page.locator("form[data-shipsite-contact]");
  if (!(await form.count())) { contact.detail = "no form"; await page.close(); return; }
  await form.locator("textarea[name='message']").fill("Verify run: does the checker accept HH:MM:SS timestamps?");
  await form.locator("input[name='email']").fill("qa@example.com");
  await form.locator("button[type='submit'],button:not([type])").first().click();
  const status = page.locator("[data-shipsite-status]");
  await page.waitForFunction(() => { const f = document.querySelector("form[data-shipsite-contact]"); const s = f?.getAttribute("data-state"); return s === "sent" || s === "error" || /try again|later|stored|sent/i.test(document.querySelector("[data-shipsite-status]")?.textContent || ""); }, null, { timeout: 10000 });
  const text = clean(await status.innerText());
  contact.ok = /stored|received|sent|not connected|unavailable|try again|later/i.test(text);
  contact.detail = text.slice(0, 90);
  await checkOverflow(page, "contact");
  await page.close();
}

async function pricingFlow(ctx) {
  const page = await ctx.newPage();
  watch(page);
  await page.goto(URL_ + "/pricing/", { waitUntil: "networkidle" });
  const sw = page.locator("button[aria-pressed]").first();
  if (await sw.count()) {
    const before = clean(await page.locator("main").innerText());
    await sw.click();
    await page.waitForTimeout(200);
    const after = clean(await page.locator("main").innerText());
    pricing.ok = before !== after;
    pricing.detail = "period toggle changes the prices shown";
    await page.locator("button[aria-pressed]").nth(1).click();
  } else { pricing.ok = true; pricing.detail = "no toggle"; }
  const dead = await page.locator("a[href='/pricing/']", { hasText: /upgrade|buy|choose/i }).count();
  controls.push({ name: "pricing buy links", ok: dead === 0, detail: `${dead} buy links pointing at the pricing page itself` });
  await checkOverflow(page, "pricing");
  await page.close();
}

async function pageSweep(ctx, paths) {
  const page = await ctx.newPage();
  watch(page);
  for (const p of paths) {
    const r = await page.goto(URL_ + p, { waitUntil: "domcontentloaded" });
    if (!r || r.status() !== 200) failedRequests.push(`${r?.status()} ${p}`);
    await checkOverflow(page, p);
  }
  await page.close();
}

const paths = ["/", "/contact/", "/pricing/", "/privacy/", "/terms/", "/cookies/", "/refund/"];
const launcher = BROWSER === "webkit" ? webkit : chromium;
const browser = await launcher.launch();
try {
  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await toolFlow(desk, { label: "desktop " });
  await contactFlow(desk);
  await pricingFlow(desk);
  await pageSweep(desk, paths);
  await desk.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await toolFlow(phone, { phone: true, label: "phone " });
  await pageSweep(phone, paths);
  await phone.close();
} finally {
  await browser.close();
}

const all = [...controls, contact, pricing].every((c) => c.ok) && realInput.every((r) => r.ok) && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
console.log("VERIFY_LIVE " + JSON.stringify({ controls, realInput, contact, pricing, overflow, consoleErrors, failedRequests }));
process.exit(all ? 0 : 1);
