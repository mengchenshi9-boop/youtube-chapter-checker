import { HeroTool, Section, Cards, Closing } from "../Layout";
import { renderCopy } from "@/lib/copy";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import ChapterChecker from "./ChapterChecker";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { title: string; body: string };
type Block = { id: string; title: string; body: string; items?: Item[] };

const TIME_LINE = /^\s*\d{1,2}:\d{2}(:\d{2})?\s+\S/;

/** The copy's paragraphs; a run of timestamp lines (the worked example) is shown as the list it is. */
function Paragraphs({ body }: { body: string }) {
  const parts = body.split(/\n{2,}/);
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < parts.length) {
    if (TIME_LINE.test(parts[i])) {
      const run: string[] = [];
      while (i < parts.length && TIME_LINE.test(parts[i])) run.push(parts[i++]);
      out.push(<pre key={`l-${i}`} className="cc-fixed tsf-example">{run.join("\n")}</pre>);
    } else {
      const text = parts[i++].replace(/\n/g, " ");
      out.push(<p key={`p-${i}`}>{renderCopy(text)}</p>);
    }
  }
  return <>{out}</>;
}

/** A content page in the contact page's family; its working tool is the site's chapter checker. */
export default function TimestampFormatterPage({ route, content, config }: PageProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Block[];
  const check = sections.find((s) => s.id === "check-your-list");
  const rest = sections.filter((s) => s !== check);
  return (
    <>
      <a className="ss-skip" href="#main">{t.skipToContent}</a>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <HeroTool title={content.h1} id="timestamp-formatter" className="contact-hero" intro={renderCopy(content.heroText)}>
        {content.ctas?.length ? content.ctas.map((cta) => (
          <a key={cta.href} className="ss-primary ss-button-link" href={cta.href}>{cta.label}</a>
        )) : null}
      </HeroTool>
        {rest.map((s) => (
          <Section key={s.id} id={s.id} title={s.title}>
            <Paragraphs body={s.body} />
            {s.items?.length ? (
              <Cards>
                {s.items.map((item) => (
                  <article key={item.title} className="ss-card ss-card-quiet">
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </Cards>
            ) : null}
          </Section>
        ))}
        {check ? (
          <Section id={check.id} title={check.title}>
            <Paragraphs body={check.body} />
            <ChapterChecker t={t} />
          </Section>
        ) : null}
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
