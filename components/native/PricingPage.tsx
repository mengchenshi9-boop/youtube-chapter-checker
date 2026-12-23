import { Plans, PlanCard, Section, Faq } from "../Layout";
import { CHAPTER_EXAMPLE, checkChapterLines } from "../../lib/chapter-sample";
import { SampleList } from "../SampleList";
import { formatMessage } from "../../lib/ui-strings";
import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { renderCopy } from "@/lib/copy";
import { uiStringsFor } from "../../lib/ui-strings";
import type { UiStrings } from "../../lib/ui-strings";

/** The sample run with the checker's own engine and strings: what the tool prints for CHAPTER_EXAMPLE, never a hand-written result. */
function ExampleOutput({ t }: { t: UiStrings }) {
  const result = checkChapterLines(CHAPTER_EXAMPLE, null, t);
  return (
    <div className="cc-result cc-example-output" data-example-output>
      <p className="cc-summary"><strong>{formatMessage(t.linesPass, { pass: result.verdicts.filter((v) => v.ok).length, total: result.verdicts.length })}</strong></p>
      <ol className="cc-verdicts">
        {result.verdicts.map((v, i) => (
          <li key={i} className={v.ok ? "ok" : "bad"}>
            <span className="cc-raw">{v.raw}</span>
            <span className="cc-tag">{v.ok ? t.verdictPass : t.verdictFix}</span>
            {v.reasons.length ? <span className="cc-reasons">{v.reasons.join("; ")}.</span> : null}
          </li>
        ))}
      </ol>
      {result.message ? <p className="cc-message">{result.message}</p> : null}
      {result.corrected.length >= 3 ? (
        <div className="cc-corrected">
          <h3 className="cc-sub">{t.correctedTitle}</h3>
          <pre className="cc-fixed">{result.corrected.join("\n")}</pre>
        </div>
      ) : null}
    </div>
  );
}

export default function PricingPage({ route, content, config }: PageProps) {
  const t = uiStringsFor(config.language);
  const cards = content.sections.find((s) => s.id === "plans")?.items ?? [];
  const text = (title: string) => cards.find((c) => c.title === title)?.body ?? "";
  const example = content.sections.find((s) => s.id === "example");
  const compare = content.sections.find((s) => s.id === "compare");
  const rest = content.sections.filter((s) => s.id !== "plans" && s.id !== "compare" && s.id !== "example");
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
              action={<span className="ss-soon">{t.planSoon}</span>} />
            <PlanCard name="Studio" price="$19" period={t.perMonth} billing="month" terms={t.studioTerms}
              features={[t.studioFeature1, t.studioFeature2, t.proFeature3]}
              action={<span className="ss-soon">{t.planSoon}</span>} />
            <PlanCard name="Pro" price="$6.58" period={t.perMonth} featured billing="year" terms={t.proYearlyTerms}
              features={[t.yearlyFeature1, t.yearlyFeature2, t.proFeature3]}
              action={<span className="ss-soon">{t.planSoon}</span>} />
            <PlanCard name="Studio" price="$14.08" period={t.perMonth} billing="year" terms={t.studioYearlyTerms}
              features={[t.yearlyFeature1, t.yearlyFeature2, t.studioFeature3]}
              action={<span className="ss-soon">{t.planSoon}</span>} />
          </Plans>
        </Section>
        {example ? (
          <Section id="example" title={example.title} aside={<ExampleOutput t={t} />}>
            {(Array.isArray(example.body) ? example.body : [example.body]).map((p: string) => <p key={p}>{renderCopy(p)}</p>)}
            <SampleList lines={CHAPTER_EXAMPLE} t={t} />
          </Section>
        ) : null}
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
