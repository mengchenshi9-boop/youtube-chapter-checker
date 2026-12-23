"use client";

import { Closing } from "@/components/Layout";
import { renderCopy } from "@/lib/copy";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";

type Section = { id: string; title: string; body?: string; items?: { title: string; body?: string }[]; steps?: unknown[]; table?: unknown };

export function LegalBody({ route, content, t }: { route: PageProps["route"]; content: PageProps["content"]; t: ReturnType<typeof uiStringsFor> }) {
  const sections = (content.sections ?? []) as Section[];
  return (
    <main id="main">
      <header className="cc-prose-head">
        <h1>{content.h1 ?? content.title}</h1>
        {content.description ? <p>{content.description}</p> : null}
      </header>
      <div className="cc-prose">
        {sections.map((s) => (
          <section key={s.id} id={s.id}>
            <h2>{s.title}</h2>
            {s.body ? <p>{renderCopy(s.body)}</p> : null}
            {s.steps ? (
              <ol>
                {(s.steps as unknown[]).map((st) => {
                  const step = st as { title?: string; body?: string } | string;
                  return <li key={typeof step === "string" ? step : step.title}>{typeof step === "string" ? step : <><strong>{step.title}</strong> {renderCopy(step.body ?? "")}</>}</li>;
                })}
              </ol>
            ) : null}
            {s.items ? (
              <ul>
                {s.items.map((it) => <li key={it.title}><strong>{it.title}</strong>{it.body ? <> {renderCopy(it.body)}</> : null}</li>)}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
      <Closing title={t.checkAgain} action={<a className="ss-primary ss-button-link" href="/">{t.checkButton}</a>} />
    </main>
  );
}
