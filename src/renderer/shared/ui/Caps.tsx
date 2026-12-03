// Text that CSS shows in capitals, with the ending of an ordinal kept in lower case.
// Purpose: `Caps` for headings that use `text-transform: uppercase` on user text (top bar title, duty block name):
//   «2ης ίλης» shows as «2ης ΙΛΗΣ», not «2ΗΣ ΙΛΗΣ» (@decision Michael 3/12, same rule as `upperOrd` in the files).
// Does NOT: change the letters (CSS still does the capitals) or wrap text without an ordinal (it stays a plain string,
//   so the DOM of every other text is as before).
// Owner layer: renderer/shared/ui. Why: CSS cannot keep one ending lower case; only a span with `text-transform: none` can.
// Covering test: test/caps.test.ts.
import { Fragment, type ReactNode } from 'react';

// Same shape as ORD_RE in core/lib/text.ts, on the typed (lower or upper case) text.
const ORD = /(?<![\p{L}\d])(\d+)(ος|ου|ης|οι|ες|ων|ο|η)(?![\p{L}\d])/giu;

/** The text with each ordinal ending inside `<span class="ord">`; a text without an ordinal comes back as it is. */
export function Caps({ text }: { text: string }): ReactNode {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(ORD)) {
    const end = (m.index ?? 0) + m[1].length;
    parts.push(text.slice(at, end), <span className="ord">{m[2].toLowerCase()}</span>);
    at = end + m[2].length;
  }
  if (!parts.length) return text;
  parts.push(text.slice(at));
  return parts.map((p, i) => <Fragment key={typeof p === 'string' ? `t${i}` : `o${i}`}>{p}</Fragment>);
}
