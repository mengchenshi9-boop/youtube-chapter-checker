import { HeroTool, Section, Closing, Cards, Faq } from "../Layout";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { renderCopy } from "@/lib/copy";
import ChapterChecker from "./ChapterChecker";
import { FeedbackInvite } from "../site/FeedbackInvite";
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
        <p>Copy these lines into the checker and edit them there. Demo starts at 1:00, or 60 seconds.</p>
        <pre className="chapter-example"><code>{`0:00 Intro
0:30 Setup
1:00 Demo`}</code></pre>
        <Cards className="home-cards">
          <article className="ss-card ss-card-quiet">
            <h3>69-second video</h3>
            <p><strong>69 − 60 = 9 seconds.</strong> Demo is too short.</p>
          </article>
          <article className="ss-card ss-card-quiet">
            <h3>70-second video</h3>
            <p><strong>70 − 60 = 10 seconds.</strong> Demo meets the duration rule. That alone doesn’t guarantee YouTube will display chapters.</p>
          </article>
        </Cards>
        <p>Watch the transition again. If the last section really is too short, merge it with the previous one if they belong together. Don’t move a timestamp just to reach ten seconds.</p>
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
        <p>Updated <time dateTime="2026-12-26">December 26, 2026</time>. YouTube Help: <a href="https://support.google.com/youtube/answer/9884579">Chapter rules and the 10-second minimum</a> · <a href="https://support.google.com/youtube/answer/12948449?hl=en">Using chapters to help viewers navigate</a> · <a href="https://support.google.com/youtube/answer/57404?hl=en">The 5,000-character description limit</a>.</p>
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
      <FeedbackInvite language={config.language} />
      <main id="main">
        <HeroTool title={content.h1} id="chapter-checker" className="home-hero">
          <p>{renderCopy(content.heroText)}</p>
          <ChapterChecker t={t} />
        </HeroTool>
        {/* The page ends on the closing section: its action leads back to the tool. */}
        {sections.slice(0, last).map((s) => <Block key={s.id} s={s} last={false} t={t} />)}
        {content.faq && content.faq.length ? (
          <Section id="faq" title={t.faqTitle}><Faq items={content.faq} /></Section>
        ) : null}
        <Block key={sections[last].id} s={sections[last]} last t={t} />
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
