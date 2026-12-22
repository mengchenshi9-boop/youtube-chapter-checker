import { HeroTool, Section, Closing, Cards, Faq } from "../Layout";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { renderCopy } from "@/lib/copy";
import ChapterChecker from "./ChapterChecker";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { title: string; body: string };

function Block({ s, last, t }: { s: { id: string; title: string; body: string; items?: Item[] }; last: boolean; t: { checkAgain: string } }) {
  if (last) {
    return (
      <Closing id={s.id} title={s.title} line={renderCopy(s.body)}
        action={<a className="ss-primary ss-button-link" href="#chapter-checker">{t.checkAgain}</a>} />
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
        {sections.map((s, i) => <Block key={s.id} s={s} last={i === last} t={t} />)}
        {content.faq && content.faq.length ? (
          <Section id="faq" title={t.faqTitle}><Faq items={content.faq} /></Section>
        ) : null}
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
