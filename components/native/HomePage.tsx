import { HeroTool, Section, Closing, Cards, Faq } from "../Layout";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { renderCopy } from "@/lib/copy";
import ChapterChecker from "./ChapterChecker";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { title: string; body: string };
type BlockContent = { id: string; title: string; body: string; items?: Item[]; table?: { caption?: string; columns: string[]; rows: { cells: string[] }[] } };

function Block({ s, last, t }: { s: BlockContent; last: boolean; t: { checkAgain: string } }) {
  if (last) {
    return (
      <Closing id={s.id} title={s.title} line={renderCopy(s.body)}
        action={<a className="ss-primary ss-button-link" href="#chapter-tool">{t.checkAgain}</a>} />
    );
  }
  if (s.table) {
    return (
      <Section id={s.id} title={s.title}>
        <p>{renderCopy(s.body)}</p>
        <figure className="home-figure">
          <img src="/images/studio-phone.png" alt="A creator filming a video with a phone on a tripod" width={1880} height={1155} loading="lazy" />
        </figure>
        <div className="ss-scroll">
          <table className="home-rules">
            <caption>{s.table.caption}</caption>
            <thead><tr>{s.table.columns.map((c: string) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {(s.table.rows as { cells: string[] }[]).map((row) => (
                <tr key={row.cells[0]}>{row.cells.map((cell: string, i: number) => i === 0 ? <th key={i} scope="row">{renderCopy(cell)}</th> : <td key={i}>{renderCopy(cell)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    );
  }
  const items = s.items || [];
  return (
    <Section id={s.id} title={s.title}>
      <p>{renderCopy(s.body)}</p>
      {items.length ? (
        <Cards className="home-cards">
          {items.map((item) => (
            <article key={item.title} className="ss-card ss-card-quiet">
              <h3>{item.title}</h3>
              <p>{renderCopy(item.body)}</p>
            </article>
          ))}
        </Cards>
      ) : null}
    </Section>
  );
}

export default function HomePage({ route, content, config }: PageProps) {
  const t = uiStringsFor(config.language);
  const sections = content.sections || [];
  const last = sections.length - 1;
  return (
    <>
      <a className="ss-skip" href="#chapter-checker">{t.skipLink}</a>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <HeroTool title={content.h1} id="chapter-checker" className="home-hero" intro={renderCopy(content.heroText)}>
          <ChapterChecker t={t} />
        </HeroTool>
        {/* The page ends on the closing section: its action leads back to the tool. */}
        {sections.slice(0, last).map((s) => <Block key={s.id} s={s} last={false} t={t} />)}
        {content.faq && content.faq.length ? (
          <Section id="faq" title={t.faqTitle} aside={
            <figure className="faq-figure">
              <div className="chapter-bar" aria-hidden="true"><span className="ok" style={{ width: "33%" }} /><span className="ok" style={{ width: "28%" }} /><span className="ok" style={{ width: "39%" }} /></div>
              <figcaption>00:00 Intro, 00:30 Demo, 01:20 Recap on a 90-second video: the checker reads each chapter's length from the next timestamp or the video's total length, so every line gets a verdict.</figcaption>
            </figure>
          }><Faq items={content.faq} /></Section>
        ) : null}
        <Block key={sections[last].id} s={sections[last]} last t={t} />
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
