// YouTube Chapter Checker: the site's own API. Google sign-in, PayPal
// subscriptions (checkout, return, webhook, plan, portal), saved chapter
// checks, the contact form and the kit's events. Everything it keeps lives in
// the D1 binding `DB`; without it every route answers 503 database_missing and
// the free checker on the page keeps working (it never calls these).
const TIERS = {
  free: { name: "Free", limits: { videos_per_batch: 1, saved_reports: 0 } },
  pro: { name: "Pro", period: "month", price: 9, limits: { videos_per_batch: 10, saved_reports: 30 } },
  "pro-annual": { name: "Pro", period: "year", price: 79, limits: { videos_per_batch: 10, saved_reports: 30 } },
  studio: { name: "Studio", period: "month", price: 19, limits: { videos_per_batch: 40, saved_reports: 200 } },
  "studio-annual": { name: "Studio", period: "year", price: 169, limits: { videos_per_batch: 40, saved_reports: 200 } },
};
// Pro's first month costs $1 for a customer's first paid subscription (PayPal
// bills it as a paid trial cycle); the plan's own pricing.md sets it.
const INTRO = { tier: "pro", firstPeriodUsd: 1, offer: "pro-first-month" };
const SESSION_COOKIE = "ycc_session";
const SESSION_DAYS = 30;
const DAY = 86400000;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
const redirect = (url, status = 302) => new Response(null, { status, headers: { Location: url, "Cache-Control": "no-store" } });
const err = (status, error, extra = {}) => json({ error, ...extra }, status);
const now = () => Date.now();
const id = (prefix, bytes = 16) => prefix + "_" + [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rateBucket = new Map();

function siteUrl(env) {
  return env.NEXT_PUBLIC_SITE_URL || "https://" + (env.PAYPAL_RETURN_HOST || "example.workers.dev");
}
function safeNext(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

// ---------- payments: PayPal REST Subscriptions ----------
function payEnv(env) {
  const live = env.SHIPSITE_ENVIRONMENT === "production";
  const base = live ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const clientId = live ? env.PAYMENT_CLIENT_ID : env.PAYMENT_TEST_CLIENT_ID;
  const secret = live ? env.PAYMENT_CLIENT_SECRET : env.PAYMENT_TEST_CLIENT_SECRET;
  return { live, base, clientId, secret, ready: Boolean(clientId && secret) };
}
let payToken = { value: null, until: 0 };
async function payHeaders(env) {
  const p = payEnv(env);
  if (!p.ready) return null;
  if (!payToken.value || payToken.until < now()) {
    const res = await fetch(p.base + "/v1/oauth2/token", {
      method: "POST",
      headers: { Authorization: "Basic " + btoa(p.clientId + ":" + p.secret), "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!res.ok) throw new Error("paypal_token_" + res.status);
    const data = await res.json();
    payToken = { value: data.access_token, until: now() + Math.max(60, (data.expires_in ?? 3600) - 120) * 1000 };
  }
  return { Authorization: "Bearer " + payToken.value, "Content-Type": "application/json" };
}
async function pay(env, path, init = {}) {
  const headers = await payHeaders(env);
  if (!headers) throw new Error("payment_not_connected");
  const res = await fetch(payEnv(env).base + path, { ...init, headers: { ...headers, ...(init.headers || {}) } });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  return { status: res.status, ok: res.ok, data };
}

// Every paid tier is one PayPal billing plan under a fixed custom id, created
// on its first checkout and looked up by that id after.
const PAYPAL_PLANS = {
  pro: { productId: "YCC-PRO", productName: "YouTube Chapter Checker Pro", cycles: [
    { frequency: { interval_unit: "MONTH", interval_count: 1 }, tenure_type: "TRIAL", sequence: 1, total_cycles: 1, pricing_scheme: { fixed_price: { value: String(INTRO.firstPeriodUsd), currency_code: "USD" } } },
    { frequency: { interval_unit: "MONTH", interval_count: 1 }, tenure_type: "REGULAR", sequence: 2, total_cycles: 0, pricing_scheme: { fixed_price: { value: "9", currency_code: "USD" } } },
  ] },
  "pro-annual": { productId: "YCC-PRO", productName: "YouTube Chapter Checker Pro", cycles: [
    { frequency: { interval_unit: "YEAR", interval_count: 1 }, tenure_type: "REGULAR", sequence: 1, total_cycles: 0, pricing_scheme: { fixed_price: { value: "79", currency_code: "USD" } } },
  ] },
  studio: { productId: "YCC-STUDIO", productName: "YouTube Chapter Checker Studio", cycles: [
    { frequency: { interval_unit: "MONTH", interval_count: 1 }, tenure_type: "REGULAR", sequence: 1, total_cycles: 0, pricing_scheme: { fixed_price: { value: "19", currency_code: "USD" } } },
  ] },
  "studio-annual": { productId: "YCC-STUDIO", productName: "YouTube Chapter Checker Studio", cycles: [
    { frequency: { interval_unit: "YEAR", interval_count: 1 }, tenure_type: "REGULAR", sequence: 1, total_cycles: 0, pricing_scheme: { fixed_price: { value: "169", currency_code: "USD" } } },
  ] },
};
async function ensureProduct(env, productId, name) {
  const found = await pay(env, "/v1/catalog/products/" + productId);
  if (found.status === 404) {
    const made = await pay(env, "/v1/catalog/products", { method: "POST", body: JSON.stringify({ id: productId, name, type: "SERVICE", category: "SOFTWARE", description: "YouTube chapter list checking: more videos per check and saved reports." }) });
    if (!made.ok && made.status !== 422) throw new Error("paypal_product_" + made.status);
  }
}
async function ensurePlan(env, tier) {
  const spec = PAYPAL_PLANS[tier];
  const planId = "YCC-PLAN-" + tier.toUpperCase();
  const found = await pay(env, "/v1/billing/plans/" + planId);
  if (found.status === 404) {
    await ensureProduct(env, spec.productId, spec.productName);
    const made = await pay(env, "/v1/billing/plans", { method: "POST", body: JSON.stringify({
      id: planId, product_id: spec.productId, name: spec.productName + " " + (TIERS[tier].period === "year" ? "yearly" : "monthly"),
      status: "ACTIVE", description: spec.productName, billing_cycles: spec.cycles,
      payment_preferences: { auto_bill_outstanding: true, setup_fee_failure_action: "CONTINUE", payment_failure_threshold: 2 },
    }) });
    if (!made.ok) throw new Error("paypal_plan_" + made.status);
    return planId;
  }
  if (!found.ok) throw new Error("paypal_plan_" + found.status);
  return planId;
}

// ---------- database ----------
async function session(env, request) {
  const cookie = (request.headers.get("Cookie") || "").split(";").map((c) => c.trim()).find((c) => c.startsWith(SESSION_COOKIE + "="))?.slice(SESSION_COOKIE.length + 1);
  if (!cookie || !env.DB) return null;
  const row = await env.DB.prepare("SELECT s.token AS token, s.user_id AS user_id, u.email AS email FROM sessions s LEFT JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?").bind(await sha256(cookie), now()).first();
  return row ? { token: cookie, userId: row.user_id, email: row.email } : null;
}
async function touchSession(env, request, response) {
  const cookie = (request.headers.get("Cookie") || "").split(";").map((c) => c.trim()).find((c) => c.startsWith(SESSION_COOKIE + "="))?.slice(SESSION_COOKIE.length + 1);
  if (!cookie) return response;
  await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE id = ?").bind(now() + SESSION_DAYS * DAY, await sha256(cookie)).run();
  response.headers.append("Set-Cookie", sessionCookie(env, cookie));
  return response;
}
function sessionCookie(env, token) {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; SameSite=Lax${env.SHIPSITE_ENVIRONMENT === "production" || !env.DB ? "; Secure" : ""}`;
}
async function ensureSession(env, request, userId = null) {
  const token = id("s", 24);
  await env.DB.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), userId, now() + SESSION_DAYS * DAY).run();
  return sessionCookie(env, token);
}
async function planFor(env, userId) {
  const plan = userId ? await env.DB.prepare("SELECT tier, period, status FROM plans WHERE user_id = ?").bind(userId).first() : null;
  const tier = plan && plan.status === "active" ? plan.tier : "free";
  const saved = userId ? await env.DB.prepare("SELECT COUNT(*) AS n FROM chapter_reports WHERE user_id = ?").bind(userId).first("n") : 0;
  return { tier, period: plan?.period ?? null, limits: TIERS[tier].limits, saved_reports_used: Number(saved || 0), renews_at: plan?.renews_at ?? null };
}
async function grant(env, userId, tier, period, subscriptionId) {
  if (!TIERS[tier] || tier === "free") return;
  const active = await env.DB.prepare("SELECT tier FROM plans WHERE user_id = ? AND status = 'active'").bind(userId).first();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO plans (user_id, tier, period, status, subscription_id, saved_reports_used, renews_at, updated_at) VALUES (?, ?, ?, 'active', ?, 0, ?, ?) ON CONFLICT(user_id) DO UPDATE SET tier = excluded.tier, period = excluded.period, status = 'active', subscription_id = excluded.subscription_id, renews_at = excluded.renews_at, updated_at = excluded.updated_at").bind(userId, tier, period, subscriptionId, now() + (period === "year" ? 365 : 30) * DAY, now()),
    env.DB.prepare("UPDATE orders SET status = 'granted', updated_at = ? WHERE user_id = ? AND tier = ? AND status IN ('created','approved')").bind(now(), userId, tier),
  ]);
  return { upgradedFrom: active?.tier ?? "free" };
}

// ---------- webhook signature ----------
let payCert = { url: null, key: null };
async function verifyWebhook(env, request, body) {
  const h = (n) => request.headers.get(n);
  const transmissionId = h("paypal-transmission-id"), time = h("paypal-transmission-time"), certUrl = h("paypal-cert-url"), sig = h("paypal-transmission-sig"), algo = h("paypal-auth-algo");
  if (!transmissionId || !time || !certUrl || !sig || !algo) return false;
  if (!/^https:\/\/api(-m)?\.paypal\.com\//.test(certUrl) && !/^https:\/\/api\.sandbox\.paypal\.com\//.test(certUrl)) return false;
  const p = payEnv(env);
  if (!certUrl.startsWith(p.live ? "https://api-m.paypal.com/" : "https://api-m.sandbox.paypal.com/")) return false;
  if (payCert.url !== certUrl) {
    const res = await fetch(certUrl);
    if (!res.ok) return false;
    const pem = await res.text();
    const der = Uint8Array.from(atob(pem.replace(/-----BEGIN CERTIFICATE-----|-----END CERTIFICATE-----|\s/g, "")), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey("spki", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    payCert = { url: certUrl, key };
  }
  const crc = crc32(transmissionId + "|" + time + "|" + body + "|" + p.clientId);
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5", payCert.key, Uint8Array.from(atob(sig), (c) => c.charCodeAt(0)), new TextEncoder().encode(crc));
}
function crc32(text) {
  const bytes = new TextEncoder().encode(text);
  let crc = 0xffffffff;
  for (const b of bytes) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return String((crc ^ 0xffffffff) >>> 0);
}

async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

// ---------- routes ----------
export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (!path.startsWith("/api/")) return null;
  const method = request.method;
  let out;
  try {
    out = await route(request, env, url, path, method);
  } catch (e) {
    const message = String(e?.message || e);
    if (message === "payment_not_connected") out = err(503, "payment_not_connected");
    else out = err(500, "server_error", { detail: message });
  }
  if (env.DB && out && path.startsWith("/api/")) out = await touchSession(env, request, out).catch(() => out);
  return out;
}

const hasSessionCookie = (request) => new RegExp("(?:^|;\\s*)" + SESSION_COOKIE + "=").test(request.headers.get("cookie") || "");
const FREE_PLAN = { tier: "free", period: null, renews_at: null };

async function route(request, env, url, path, method) {
  const needsDb = (fn) => async () => {
    if (!env.DB) return err(503, "database_missing");
    return fn();
  };
  switch (path) {
    case "/api/auth/config": return json({ sign_in_ready: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) });
    case "/api/auth/google/start": {
      if (!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)) return err(503, "sign_in_not_connected");
      if (!env.DB) return err(503, "database_missing");
      const state = id("st", 16);
      const next = safeNext(url.searchParams.get("next"));
      await env.DB.prepare("INSERT INTO shipsite_oauth_states (state, next, expires_at) VALUES (?, ?, ?)").bind(state, next, now() + 10 * 60000).run();
      const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      target.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
      target.searchParams.set("response_type", "code");
      target.searchParams.set("redirect_uri", siteUrl(env) + "/api/auth/google/callback");
      target.searchParams.set("scope", "openid email profile");
      target.searchParams.set("state", state);
      target.searchParams.set("prompt", "select_account");
      return redirect(target.toString());
    }
    case "/api/auth/google/callback": {
      if (!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)) return err(503, "sign_in_not_connected");
      if (!env.DB) return err(503, "database_missing");
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      if (!code || !state) return err(400, "missing_code");
      const row = await env.DB.prepare("SELECT next, expires_at FROM shipsite_oauth_states WHERE state = ?").bind(state).first();
      await env.DB.prepare("DELETE FROM shipsite_oauth_states WHERE state = ?").bind(state).run();
      if (!row || row.expires_at < now()) return err(400, "invalid_state");
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: siteUrl(env) + "/api/auth/google/callback", grant_type: "authorization_code" }) });
      if (!tokenRes.ok) return err(502, "google_token_failed");
      const tokens = await tokenRes.json();
      const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: "Bearer " + tokens.access_token } });
      if (!infoRes.ok) return err(502, "google_user_failed");
      const info = await infoRes.json();
      if (!info.email_verified || !info.sub) return err(400, "email_not_verified");
      let user = await env.DB.prepare("SELECT id FROM users WHERE google_sub = ?").bind(info.sub).first();
      const userId = user?.id ?? id("u");
      await env.DB.prepare("INSERT INTO users (id, email, google_sub, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET email = excluded.email").bind(userId, info.email, info.sub, now()).run();
      const cookie = await ensureSession(env, request, userId);
      return new Response(null, { status: 302, headers: { Location: safeNext(row.next), "Set-Cookie": cookie, "Cache-Control": "no-store" } });
    }
    case "/api/auth/me":
      // No session cookie: there is nobody to look up, with or without a database.
      if (!hasSessionCookie(request)) return json({ user: null });
      return needsDb(async () => {
      const s = await session(env, request);
      if (!s?.userId) return json({ user: null, plan: planFor(env, null) });
      return json({ user: { email: s.email }, plan: await planFor(env, s.userId) });
    })();
    case "/api/auth/logout": return needsDb(async () => {
      const s = await session(env, request);
      if (s) await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256(s.token)).run();
      return json({ ok: true }, 200, { "Set-Cookie": `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax` });
    })();
    case "/api/pay/status": {
      const p = payEnv(env);
      const mode = p.live ? "live" : "test";
      return json({ keysBound: p.ready, mode: p.ready ? mode : "setup", project: env.SHIPSITE_PROJECT_ID ?? null, products: ["YCC-PRO", "YCC-STUDIO"] });
    }
    case "/api/pay/checkout": {
      if (method !== "GET") return err(405, "method_not_allowed");
      const tier = url.searchParams.get("plan");
      if (tier === "free") return redirect("/pricing/");
      if (!TIERS[tier] || tier === "free") return err(400, "unknown_plan");
      const p = payEnv(env);
      if (!p.ready) return err(503, "payment_not_connected");
      if (!env.DB) return err(503, "database_missing");
      const s = await session(env, request);
      // The first-month offer is for a customer's first paid plan only.
      if (tier === INTRO.tier && url.searchParams.get("offer") === INTRO.offer && s?.userId) {
        const past = await env.DB.prepare("SELECT id FROM orders WHERE user_id = ? AND status IN ('granted','active','cancelled','expired') AND tier <> 'free'").bind(s.userId).first();
        if (past) return err(409, "intro_already_used", { href: "/api/pay/checkout?plan=" + tier });
      }
      const planId = await ensurePlan(env, tier);
      const orderId = id("o");
      const made = await pay(env, "/v1/billing/subscriptions", { method: "POST", body: JSON.stringify({
        plan_id: planId,
        custom_id: orderId,
        subscriber: s?.email ? { email_address: s.email } : undefined,
        application_context: { brand_name: "YouTube Chapter Checker", locale: "en-US", user_action: "SUBSCRIBE_NOW", shipping_preference: "NO_SHIPPING", return_url: siteUrl(env) + "/api/pay/return?order=" + orderId, cancel_url: siteUrl(env) + "/pricing/?checkout=cancelled" },
      }) });
      if (!made.ok) return err(502, "checkout_failed", { detail: made.data?.name ?? "paypal" });
      const approve = (made.data.links || []).find((l) => l.rel === "approve")?.href;
      if (!approve) return err(502, "checkout_failed");
      await env.DB.prepare("INSERT INTO orders (id, user_id, tier, period, status, provider_token, updated_at, amount, currency, mode) VALUES (?, ?, ?, ?, 'created', ?, ?, ?, 'USD', ?)").bind(orderId, s?.userId ?? null, tier, TIERS[tier].period, made.data.id, now(), String(tier === INTRO.tier ? INTRO.firstPeriodUsd : TIERS[tier].price), p.live ? "live" : "test").run();
      const headers = s ? {} : { "Set-Cookie": await ensureSession(env, request, null) };
      return redirect(approve, 302, headers), redirect(approve, 302, headers);
    }
    case "/api/pay/return": {
      if (!env.DB) return err(503, "database_missing");
      const s = await session(env, request);
      const order = url.searchParams.get("order");
      const row = order ? await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(order).first() : null;
      const destination = s?.userId ? "/?paid=1" : "/pricing/?paid=pending";
      if (!row || row.status === "granted") return redirect(destination);
      const sub = await pay(env, "/v1/billing/subscriptions/" + encodeURIComponent(row.provider_token));
      if (!sub.ok) return redirect("/pricing/?checkout=pending");
      if (sub.data.id !== row.provider_token || sub.data.custom_id !== row.id) return redirect("/pricing/?checkout=pending");
      if (sub.data.status !== "ACTIVE" && sub.data.status !== "APPROVED") return redirect("/pricing/?checkout=pending");
      let userId = row.user_id || s?.userId;
      if (!userId && sub.data.subscriber?.email_address) {
        let user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(sub.data.subscriber.email_address).first();
        userId = user?.id ?? id("u");
        await env.DB.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING").bind(userId, sub.data.subscriber.email_address, now()).run();
      }
      if (!userId) return redirect("/pricing/?checkout=pending");
      if (sub.data.status === "ACTIVE") await grant(env, userId, row.tier, row.period, row.provider_token);
      else await env.DB.prepare("UPDATE orders SET user_id = ?, status = 'approved', updated_at = ? WHERE id = ?").bind(userId, now(), row.id).run();
      return redirect(userId === s?.userId ? "/?paid=1" : "/pricing/?paid=1&signin=1");
    }
    case "/api/pay/webhook": {
      if (method !== "POST") return err(405, "method_not_allowed");
      const body = await request.text();
      const valid = await verifyWebhook(env, request, body);
      if (!valid) return err(400, "invalid_signature");
      const event = JSON.parse(body);
      if (event.id && env.DB) {
        const dup = await env.DB.prepare("INSERT OR IGNORE INTO shipsite_webhook_events (event_id, created_at) VALUES (?, ?)").bind(event.event_version || event.id, event.create_time || now()).run();
        if (!dup.meta.changes) return json({ ok: true, duplicate: true });
      }
      const type = event.event_type;
      const sub = event.resource?.subscription ?? event.resource;
      const resource = event.resource;
      const subId = resource?.billing_agreement_id || resource?.id;
      if (!env.DB) return json({ ok: false, reason: "database_missing" }, 503);
      const order = subId ? await env.DB.prepare("SELECT * FROM orders WHERE provider_token = ?").bind(subId).first() : null;
      if (!order) return json({ ok: true, ignored: true });
      const paidUsd = resource?.amount ? Number(resource.amount.total) : null;
      if (type === "PAYMENT.SALE.COMPLETED" || type === "PAYMENT.SALE.DENIED") {
        const status = type === "PAYMENT.SALE.COMPLETED" ? "active" : "failed";
        if (order.user_id) {
          if (status === "active") await grant(env, order.user_id, order.tier, order.period, subId);
          else await env.DB.prepare("UPDATE plans SET status = 'past_due', updated_at = ? WHERE user_id = ? AND subscription_id = ?").bind(now(), order.user_id, subId).run();
        } else if (status === "active") {
          await env.DB.prepare("UPDATE orders SET status = 'approved', updated_at = ? WHERE id = ?").bind(now(), order.id).run();
        }
      } else if (["BILLING.SUBSCRIPTION.CANCELLED", "BILLING.SUBSCRIPTION.EXPIRED", "BILLING.SUBSCRIPTION.SUSPENDED"].includes(type)) {
        await env.DB.prepare("UPDATE plans SET status = ?, updated_at = ? WHERE user_id = ? AND subscription_id = ?").bind(type.endsWith("SUSPENDED") ? "suspended" : "cancelled", now(), order.user_id, subId).run();
        await env.DB.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?").bind(now(), order.id).run();
      } else if (type === "BILLING.SUBSCRIPTION.ACTIVATED" || type === "BILLING.SUBSCRIPTION.UPDATED") {
        if (order.user_id) await grant(env, order.user_id, order.tier, order.tier === "pro" || order.tier === "studio" ? "month" : "year", subId);
      }
      return json({ ok: true });
    }
    case "/api/pay/plan": {
      if (method !== "GET") return err(405, "method_not_allowed");
      if (!hasSessionCookie(request)) return json({ plan: { ...FREE_PLAN, name: TIERS[FREE_PLAN.tier].name, signed_in: false } });
      return needsDb(async () => {
        const s = await session(env, request);
        const plan = await planFor(env, s?.userId);
        return json({ plan: { ...plan, name: TIERS[plan.tier].name, signed_in: Boolean(s?.userId) } });
      })();
    }
    case "/api/pay/portal": return needsDb(async () => {
      const s = await session(env, request);
      const plan = await planFor(env, s?.userId);
      if (plan.tier === "free") return redirect("/refund/");
      // PayPal has no per-merchant billing portal: the buyer manages the
      // subscription in their own PayPal account.
      return err(501, "billing_portal_not_available", { message: "Cancel the subscription from the PayPal account that pays it, or write from the contact page." });
    })();
    case "/api/reports": {
      if (!env.DB) return err(503, "database_missing");
      const s = await session(env, request);
      if (!s?.userId) return err(401, "sign_in_required");
      const plan = await planFor(env, s.userId);
      if (method === "POST") {
        const body = await readJson(request);
        if (!body || typeof body.linesText !== "string" || !body.linesText.trim()) return err(400, "invalid_report");
        if (body.linesText.length > 20000) return err(413, "report_too_large");
        const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM chapter_reports WHERE user_id = ?").bind(s.userId).first("n");
        if (Number(n) >= plan.limits.saved_reports) return err(403, "limit_reached", { limit: plan.limits.saved_reports, upgrade: "/pricing/" });
        const reportId = id("r");
        await env.DB.prepare("INSERT INTO chapter_reports (id, user_id, title, lines_text, video_seconds, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(reportId, routeUserId(s), String(body.title || "").slice(0, 200), body.linesText.slice(0, 20000), Number(body.videoSeconds) || 0, now()).run();
        return json({ ok: true, report: { id: reportId, title: body.title, saved: Number(n) + 1, limit: plan.limits.saved_reports } }, 201);
      }
      if (method === "GET") {
        const { results } = await env.DB.prepare("SELECT id, title, lines_text AS linesText, video_seconds AS videoSeconds, created_at AS createdAt FROM chapter_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").bind(s.userId).all();
        return json({ reports: (results || []).map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() })) });
      }
      return err(405, "method_not_allowed");
    }
    default: break;
  }
  if (path.startsWith("/api/reports/")) {
    if (!env.DB) return err(503, "database_missing");
    const s = await session(env, request);
    if (!s?.userId) return err(401, "sign_in_required");
    const reportId = decodeURIComponent(path.slice("/api/reports/".length));
    if (method !== "DELETE") return err(405, "method_not_allowed");
    const gone = await env.DB.prepare("DELETE FROM chapter_reports WHERE id = ? AND user_id = ?").bind(reportId, s.userId).run();
    return json({ ok: true, deleted: gone.meta.changes > 0 });
  }
  if (path === "/api/_site/contact") {
    if (method !== "POST") return err(405, "method_not_allowed");
    const body = await readJson(request);
    const email = String(body?.email || "").trim();
    const message = String(body?.message || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err(422, "invalid_email");
    if (message.length < 5) return err(422, "invalid_message");
    if (body?.website) return json({ ok: true }); // honeypot: say nothing, keep nothing
    if (!env.DB) return err(503, "database_missing");
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const hourAgo = now() - 3600000;
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE created_at > ?").bind(hourAgo).first("n");
    const hourKey = "c" + Math.floor(now() / 3600000);
    const count = (rateBucket.get(hourKey + ip) || 0) + 1;
    rateBucket.set(hourKey + ip, count);
    if (count > 5 || Number(recent) > 60) return err(429, "too_many_messages");
    // Same row shape as the owner's Studio inbox (msg_ id, path, payload JSON with name, email and message).
    const name = String(body?.name || "").trim().slice(0, 120);
    const payload = JSON.stringify({ name, email, message: message.slice(0, 5000) });
    const msgId = "msg_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, name, email, message, created_at, path, payload) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(msgId, name, email, message.slice(0, 5000), now(), String(body?.path || new URL(request.url).pathname).slice(0, 200), payload).run();
    return json({ ok: true, stored: true }, 201);
  }
  if (path === "/api/_site/events") {
    if (method !== "POST") return err(405, "method_not_allowed");
    const body = await readJson(request);
    const items = Array.isArray(body?.events) ? body.events : [body];
    if (!items.length || items.length > 20) return err(422, "invalid_events");
    // Per-visitor rate limit (kit retries and bursts); QA visits carry their own header.
    const visit = request.headers.get("x-shipsite-qa-visit") || request.headers.get("CF-Connecting-IP") || "unknown";
    const minuteKey = "e" + Math.floor(now() / 60000) + visit;
    const hits = (rateBucket.get(minuteKey) || 0) + items.length;
    rateBucket.set(minuteKey, hits);
    if (hits > 120) return err(429, "too_many_events");
    // Server-only names are written by billing code, never accepted from a visitor.
    const serverOnly = new Set(["purchase", "refund", "paid_task", "checkout_started", "checkout_completed", "checkout_expired", "payment_failed", "checkout_error"]);
    const probe = request.headers.get("x-shipsite-probe") !== null || request.headers.get("x-shipsite-qa-visit") !== null;
    const rows = [];
    for (const item of items) {
      const name = String(item?.name || "");
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) return err(422, "invalid_name");
      if (serverOnly.has(name)) return err(400, "server_only_event");
      const raw = item?.props && typeof item.props === "object" && !Array.isArray(item.props) ? item.props : {};
      const props = {};
      for (const [k, v] of Object.entries(raw).slice(0, 20)) {
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") props[String(k).slice(0, 40)] = v;
      }
      if (probe) props.probe = 1;
      const id = "evt_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
      const sid = typeof item?.sid === "string" ? item.sid.slice(0, 64) : "";
      rows.push({ id, name, path: String(item?.path || new URL(request.url).pathname).slice(0, 200), props: JSON.stringify(props), sid });
    }
    // No database bound (the owner's account is at its D1 cap): accept the visit's
    // events so the beacon succeeds, say so, and keep nothing (202 with stored:false).
    // A later deploy with a D1 binding stores here again with no code change.
    if (!env.DB) return json({ ok: true, stored: false, reason: "database_missing" }, 202);
    try {
      await env.DB.batch(rows.map((r) => env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)").bind(r.id, r.name, r.path, r.props, new Date().toISOString(), r.sid)));
    } catch (e) {
      // A bound database without this site's table (QA's isolated D1, an
      // unmigrated environment) is the owner's D1-cap situation: accept the
      // beacon, keep nothing, say so (202), never 500 the visitor's page.
      return json({ ok: true, stored: false, reason: "database_missing" }, 202);
    }
    return new Response(null, { status: 204 });
  }
  return err(404, "not_found");
}
function routeUserId(s) {
  return s.userId;
}
