"use client";
// The site's measurement tags (lib/site-config.json, analyticsTags), on the production build only.
// Each vendor's bootstrap is ordinary code; the vendor script is a <script> appended to <head>.
// A tag already on the page is left alone, so nothing loads twice.
import { useEffect } from "react";
import { siteConfig } from "../lib/site-config";

type W = Window & { dataLayer: unknown[]; gtag: (...a: unknown[]) => void; clarity: ((...a: unknown[]) => void) & { q?: unknown[][] } };

function has(src: string) {
  return !!document.head.querySelector(`script[src="${src}"]`);
}
function add(src: string, attrs: Record<string, string> = {}) {
  if (has(src)) return;
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

export function Analytics(): null {
  useEffect(() => {
    // The "Visits" step: one anonymous visit event per browser session, pushed
    // through the already-bound analytics (GA4 picks dataLayer events up).
    // Measurement never depends on /api/_site/events, which honestly answers
    // 503 database_missing while no events store exists.
    {
      const w = window as unknown as Partial<W>;
      w.dataLayer = w.dataLayer || [];
      try {
        if (!window.sessionStorage.getItem("ycc_visit_sent")) {
          w.dataLayer.push({ event: "visit", visit_path: window.location.pathname, visit_sent_at: new Date().toISOString() });
          window.sessionStorage.setItem("ycc_visit_sent", "1");
        }
      } catch { /* storage blocked: the page works without it */ }
    }
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;
    const w = window as unknown as W;
    if (tags.ga4) {
      const id = tags.ga4;
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", id);
      add(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
    }
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      add(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }
    if (tags.clarity) {
      w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments as unknown as unknown[]); };
      add(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }
    if (tags.cloudflare) add("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }) });
    if (tags.plausible?.src) {
      try {
        if (new URL(tags.plausible.src).protocol === "https:") {
          add(tags.plausible.src, tags.plausible.domain ? { "data-domain": tags.plausible.domain } : {});
        }
      } catch { /* an invalid address loads nothing */ }
    }
  }, []);
  return null;
}
