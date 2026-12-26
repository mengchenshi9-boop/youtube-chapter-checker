import { HeroTool, Section, Cards, Faq } from "../Layout";
import { renderCopy } from "@/lib/copy";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { title: string; body: string };
type Block = { id: string; title: string; body: string; items?: Item[] };

const TIME_LINE = /^\s*\d{1,2}:\d{2}(:\d{2})?\s+\S/;
const LIST_LINE = /^\s*-\s+\S/;

/** The copy's text: paragraphs, with runs of timestamp lines shown as the list they are and "- " runs as a list. */
function Prose({ body }: { body: string }) {
  const lines = body.split("\n");
  const out: React.ReactNode[] = [];
  let para: string[] = [];
  let run: string[] = [];
  let list: string[] = [];
  let k = 0;
  const flushPara = () => { if (para.length) { out.push(<p key={`p${k++}`}>{renderCopy(para.join(" "))}</p>); para = []; } };
  const flushRun = () => { if (run.length) { out.push(<figure key={`l${k++}`} className="cc-example"><pre className="cc-fixed">{run.join("\n")}</pre></figure>); run = []; } };
  const flushList = () => {
    if (list.length) {
      out.push(<ul key={`u${k++}`}>{list.map((item, i) => <li key={i}>{renderCopy(item)}</li>)}</ul>);
      list = [];
    }
  };
  for (const line of lines) {
    const blank = line.trim() === "";
    if (blank) { flushRun(); flushList(); flushPara(); continue; }
    if (LIST_LINE.test(line)) { flushRun(); flushPara(); list.push(line.trim().replace(/^-\s+/, "")); }
    else if (TIME_LINE.test(line)) { flushList(); flushPara(); run.push(line.trim()); }
    else { flushRun(); flushList(); para.push(line.trim()); }
  }
  flushRun(); flushList(); flushPara();
  return <>{out}</>;
}

/** The writer's guide for replacing automatic chapters, in the troubleshooting guide's family; content only, no tool of its own. */
export default function ReplaceAutoChaptersPage({ route, content, config }: PageProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Block[];
  return (
    <>
      <a className="ss-skip" href="#main">{t.skipToContent}</a>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <HeroTool title={content.h1} id="replace-automatic-chapters" className="contact-hero" intro={content.heroText}>
          {(content.ctas ?? []).map((cta) => (
            <a key={cta.href} className={cta.primary ? "ss-primary ss-button-link" : "ss-secondary ss-button-link"} href={cta.href}>{cta.label}</a>
          ))}
        </HeroTool>
        {sections.map((s) => (
          <Section key={s.id} id={s.id} title={s.title}>
            <Prose body={s.body} />
            {s.items?.length ? (
              <Cards>
                {s.items.map((item) => (
                  <article key={item.title} className="ss-card ss-card-quiet">
                    <h3>{item.title}</h3>
                    <Prose body={item.body} />
                  </article>
                ))}
              </Cards>
            ) : null}
          </Section>
        ))}
        <p className="ss-read-next">Read next: <a href="/youtube-chapters-not-working/">Why YouTube Chapters Are Not Working</a> — the checks to run when your list is valid but the player still misbehaves.</p>
        <p className="ss-read-next">Read next: <a href="/how-to-add-chapters-to-youtube/">How to Add Chapters to a YouTube Video</a> — the full publish workflow, from the first timestamp to the published description.</p>
        {content.faq?.length ? <Section id="faq" title={t.faqTitle}><Faq items={content.faq} /></Section> : null}
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
