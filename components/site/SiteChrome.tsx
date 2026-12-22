"use client";

import type { ReactNode } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import { Brand, Footer, Header } from "../Layout";
import { uiStringsFor } from "../../lib/ui-strings";

import { usePathname } from "next/navigation";
import { AccountArea } from "../AccountArea";

type ChromeProps = { config: SiteConfig; route?: Route; language?: string; currentPath?: string };

/** The site's own header: the brand on the player ground, the page links grouped close, the account at the right. */
export function SiteHeader({ config, route, language, currentPath }: ChromeProps) {
  const pathname = usePathname();
  const here = currentPath ?? route?.path ?? pathname ?? "/";
  const t = uiStringsFor(language ?? config.language);
  const links: ReactNode[] = config.nav.map((item) => {
    const current = item.href === "/" ? here === "/" : here === item.href || here.startsWith(item.href);
    return (
      <a key={item.href} href={item.href} aria-current={current ? "page" : undefined}>{item.label}</a>
    );
  });
  return (
    <Header
      className="site-header"
      menuLabel={t.menuLabel}
      brand={
        <Brand
          name={config.brandName}
          href="/"
          logo={config.brandLogo ? <img src={config.brandLogo} alt="" width="30" height="30" /> : undefined}
        />
      }
      links={links}
      actions={<AccountArea />}
    />
  );
}

/** The site's footer: every inner page in one group, then the small print. */
export function SiteFooter({ config }: ChromeProps) {
  return (
    <Footer className="site-footer" smallprint={config.footerNote ?? ""}>
      {config.footerGroups?.map((group) => (
        <div key={group.title} className="ss-footer-col">
          <p className="ss-footer-title">{group.title}</p>
          <ul className="ss-footer-links">
            {group.links.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}
          </ul>
        </div>
      ))}
    </Footer>
  );
}

export type PageProps = { route: Route; content: import("../../lib/content").PageContent; config: SiteConfig };
