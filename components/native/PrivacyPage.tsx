import { SiteHeader, SiteFooter, type PageProps } from "../site/SiteChrome";
import { LegalBody } from "./LegalBody";
import { uiStringsFor } from "../../lib/ui-strings";

/** A policy page: its heading, then each of its sections in order, and a way back to the checker. */
export default function PrivacyPage(props: PageProps) {
  return (
    <>
      <a className="ss-skip" href="#main">{uiStringsFor(props.config.language).skipLink}</a>
      <SiteHeader route={props.route} config={props.config} />
      <LegalBody route={props.route} content={props.content} t={uiStringsFor(props.config.language)} />
      <SiteFooter route={props.route} config={props.config} />
    </>
  );
}
