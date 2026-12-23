import { Fragment, type ReactNode } from "react";

/** Renders approved copy: [label](href) links and **bold**, nothing else is interpreted. */
export function renderCopy(text: string): ReactNode {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) {
      const ext = /^https?:\/\//.test(m[2]);
      out.push(<a key={k++} href={m[2]} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{m[1]}</a>);
    } else out.push(<strong key={k++}>{m[3]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
