// How a number of «Αναλύσεις» is written the Greek way: a decimal comma and a dot for the thousands.
//
// Purpose: `fmtVal` (fixed decimals), `fmtNumGr` (decimals only when they are not zero), `Look` / `fmtResult` (the result of an own
//   field «Δείξε ως»).
// Does NOT: know a question, a table or a screen.
// Owner layer: core/analytics (pure). Why: the screen of «Πίνακας ατόμων» and the paper that holds the same table must write
//   every number alike, so the writer lives here and not in the page.
// Covering tests: test/analytics-people.test.ts, test/analytics-paper.test.ts.

/** A number the Greek way: «2,7», «2.010», «−1,5». */
export function fmtVal(v: number, dec: number): string {
  const [whole, frac] = Math.abs(v).toFixed(dec).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (v < 0 ? '−' : '') + grouped + (frac ? ',' + frac : '');
}
/** Like `fmtVal`, but the zeros at the end of the decimals go: 2 → «2», 2.5 → «2,5»; no number → «–». */
export function fmtNumGr(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '–';
  const [int, dec = ''] = Math.abs(v).toFixed(digits).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const tail = dec.replace(/0+$/, '');
  const text = tail ? `${grouped},${tail}` : grouped;
  return v < 0 && text !== '0' ? `−${text}` : text;
}
/** How the result of an own field shows: «Δείξε ως» and the decimals. */
export interface Look {
  show?: 'num' | 'pct' | 'people';
  dec?: 0 | 1 | 2;
}
/** The result written as the field says: a % adds «%», «Άτομα» has no decimals. */
export function fmtResult(v: number, look: Look): string {
  const dec = look.show === 'people' ? 0 : (look.dec ?? 1);
  return fmtVal(v, dec) + (look.show === 'pct' ? '%' : '');
}
