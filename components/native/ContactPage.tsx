import { HeroTool, Section, Cards, Faq } from "../Layout";
import { renderCopy } from "@/lib/copy";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { ContactForm } from "./ContactForm";
import { uiStringsFor } from "../../lib/ui-strings";

export default function ContactPage({ route, content, config }: PageProps) {
  const t = uiStringsFor(config.language);
  const include = content.sections.find((s) => s.id === "what-to-include");
  const rest = content.sections.filter((s) => s.id !== "what-to-include");
  return (
    <>
      <a className="ss-skip" href="#contact-form">{t.skipToContent}</a>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <HeroTool title={content.h1} id="contact-form" className="contact-hero" intro={renderCopy(content.heroText)}>
          <ContactForm t={t} />
        </HeroTool>
        {include ? (
          <Section id={include.id} title={include.title}>
            <p>{renderCopy(include.body)}</p>
            <Cards>
              {include.items?.map((item) => (
                <article key={item.title} className="ss-card ss-card-quiet">
                  <h3>{item.title}</h3>
                  <p>{renderCopy(item.body)}</p>
                </article>
              ))}
            </Cards>
          </Section>
        ) : null}
        {rest.map((s) => (
          <Section key={s.id} id={s.id} title={s.title}>
            <p>{renderCopy(s.body)}</p>
            {s.items?.length ? (
              <ul className="ss-points" data-columns="2">
                {s.items.map((item) => <li key={item.title}><div className="ss-point"><strong className="ss-point-title">{item.title}</strong><span>{renderCopy(item.body)}</span></div></li>)}
              </ul>
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? <Section id="faq" title={t.faqTitle}><Faq items={content.faq} /></Section> : null}
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
