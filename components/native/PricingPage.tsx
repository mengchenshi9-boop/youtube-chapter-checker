import { Plans, PlanCard, Section, Faq } from "../Layout";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { renderCopy } from "@/lib/copy";
import { uiStringsFor } from "../../lib/ui-strings";

export default function PricingPage({ route, content, config }: PageProps) {
  const t = uiStringsFor(config.language);
  const cards = content.sections.find((s) => s.id === "plans")?.items ?? [];
  const text = (title: string) => cards.find((c) => c.title === title)?.body ?? "";
  const compare = content.sections.find((s) => s.id === "compare");
  const rest = content.sections.filter((s) => s.id !== "plans" && s.id !== "compare");
  return (
    <>
      <a className="ss-skip" href="#plans">{t.skipLink}</a>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <Section id="plans" className="pricing-lead">
          <h1 className="pricing-title">{content.h1}</h1>
          <p className="pricing-lede">{renderCopy(content.heroText)}</p>
          <Plans periods={{ month: t.billingMonth, year: t.billingYear, label: t.billingLabel }} className="pricing-plans">
            <PlanCard name="Free" price="$0" terms={text("Free")} features={[t.freeFeature1]} billing="month"
              action={<a className="ss-button-link" href="/">{t.freeAction}</a>} />
            <PlanCard name="Pro" price="$1" period={t.perMonth} featured billing="month" terms={t.proIntroTerms}
              features={[t.proFeature1, t.proFeature2, t.proFeature3]}
              action={<span className="ss-soon">{t.planNotOnSale}</span>} />
            <PlanCard name="Studio" price="$19" period={t.perMonth} billing="month" terms={t.studioTerms}
              features={[t.studioFeature1, t.studioFeature2, t.studioFeature3]}
              action={<span className="ss-soon">{t.planNotOnSale}</span>} />
            <PlanCard name="Pro" price="$6.58" period={t.perMonth} featured billing="year" terms={t.proYearlyTerms}
              features={[t.yearlyFeature1, t.yearlyFeature2, t.proFeature3]}
              action={<span className="ss-soon">{t.planNotOnSale}</span>} />
            <PlanCard name="Studio" price="$14.08" period={t.perMonth} billing="year" terms={t.studioYearlyTerms}
              features={[t.yearlyFeature1, t.yearlyFeature2, t.studioFeature3]}
              action={<span className="ss-soon">{t.planNotOnSale}</span>} />
          </Plans>
        </Section>
        {compare?.table ? (
          <Section id="compare" title={compare.title}>
            <p>{renderCopy(compare.body)}</p>
            {compare.table.lastCheckedAt ? <p className="pricing-checked">{t.checkedOn} <time dateTime={compare.table.lastCheckedAt}>{compare.table.lastCheckedAt}</time></p> : null}
            <div className="ss-scroll">
              <table className="pricing-table">
                <caption>{compare.table.caption}</caption>
                <thead><tr>{compare.table.columns.map((c: string) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody>
                  {compare.table.rows.map((row: { cells: string[] }) => (
                    <tr key={row.cells[0]}>{row.cells.map((cell: string, i: number) => i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        ) : null}
        {rest.map((s) =>
          s.id === "sample" ? (
            <Section key={s.id} id={s.id} title={s.title}>
              <p>{renderCopy(s.body)}</p>
              <pre className="chapter-example"><code>{(s.table?.rows ?? []).map((row) => row.cells[0]).join("\n")}</code></pre>
              <p><a className="ss-button-link" href="/">{t.sampleReplay}</a></p>
              {s.table ? (
                <div className="ss-scroll">
                  <table className="pricing-table">
                    <caption>{s.table.caption}</caption>
                    <thead><tr>{s.table.columns.map((c: string) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                    <tbody>
                      {s.table.rows.map((row: { cells: string[] }) => (
                        <tr key={row.cells[0]}>{row.cells.map((cell: string, i: number) => i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{renderCopy(cell)}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </Section>
          ) : (
            <Section key={s.id} id={s.id} title={s.title}>
              <p>{renderCopy(s.body)}</p>
              {s.items?.length ? (
                <ul className="ss-points" data-columns="2">
                  {s.items.map((item) => <li key={item.title}><div className="ss-point"><strong className="ss-point-title">{item.title}</strong><span>{renderCopy(item.body)}</span></div></li>)}
                </ul>
              ) : null}
            </Section>
          )
        )}
        {content.faq?.length ? <Section id="faq" title={t.faqTitle}><Faq items={content.faq} /></Section> : null}
      </main>
      <SiteFooter route={route} config={config} />
    </>
  );
}
