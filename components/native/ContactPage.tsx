import { HeroTool, Section, Cards, Faq } from "../Layout";
import { renderCopy } from "@/lib/copy";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { ContactForm } from "./ContactForm";
import { uiStringsFor } from "../../lib/ui-strings";

export default function ContactPage({ route, content, config }: PageProps) {
  const t = uiStringsFor(config.language);
  const include = content.sections.find((s) => s.id === "what-to-send");
  const rest = content.sections.filter((s) => s.id !== "what-to-send");
  return (
    <>
      <a className="ss-skip" href="#contact-form">{t.skipToContent}</a>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <HeroTool title={content.h1} id="contact-form" className="contact-hero" intro={renderCopy(content.heroText)}>
          <ContactForm t={t} />
        </HeroTool>
        {include ? (
          <Section id={include.id} title={include.title} aside={
            include.items?.length ? (
              <div className="ss-scroll">
                <table className="contact-include">
                  <caption>{include.title}</caption>
                  <thead><tr><th scope="col">{include.items.length > 1 ? "What to include" : "Item"}</th><th scope="col">Details</th></tr></thead>
                  <tbody>
                    {include.items.map((item) => (
                      <tr key={item.title}><th scope="row">{item.title}</th><td>{renderCopy(item.body)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : undefined
          }>
            <p>{renderCopy(include.body)}</p>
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
