"use client";

import { useRef, useState } from "react";
import type { UiStrings } from "../lib/ui-strings";

/** The worked example's chapter list: a visitor copies it, or opens the checker with it ready to run. */
export function SampleList({ lines, t }: { lines: string; t: UiStrings }) {
  const [copied, setCopied] = useState<"idle" | "ok" | "error">("idle");
  const area = useRef<HTMLPreElement>(null);
  async function copy() {
    try {
      try { await navigator.clipboard.writeText(lines); }
      catch {
        const field = document.createElement("textarea");
        field.value = lines;
        field.setAttribute("readonly", "");
        field.className = "cc-copy-fallback";
        document.body.appendChild(field);
        field.select();
        const ok = document.execCommand("copy");
        field.remove();
        if (!ok) throw new Error("copy refused");
      }
      setCopied("ok");
      window.setTimeout(() => setCopied("idle"), 2500);
    } catch { setCopied("error"); }
  }
  return (
    <div className="cc-sample" data-example-input>
      <pre className="cc-fixed" ref={area}>{lines}</pre>
      <div className="cc-sample-actions">
        <button type="button" className="ss-secondary" data-copy-example onClick={copy}>
          {copied === "ok" ? t.copied : copied === "error" ? t.copyFailed : t.copyButton}
        </button>
        <a className="ss-secondary" href="/#chapter-tool" data-open-example>{t.exampleOpen}</a>
      </div>
    </div>
  );
}
