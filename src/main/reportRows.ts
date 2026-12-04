import { colName, type Sheet } from './xlsx';

/**
 * How many prepared rows the template has under the headings (at least 1: the pattern row). A prepared row may
 * already hold its sequence number in the Α/Α column (`aa`: 2, 3, 4…, as many people number them in Excel).
 *
 * A file that already holds a list (Michael, 4/12): when the first row has values (not `{…}` tags), the rows below
 * with values in the same columns (at least 2, or as many as the first row has) are the old list, whatever their
 * style (e.g. a colour per row). They count as prepared too, so the fill writes over them or empties them and they
 * do not stay under the new list. It stops at a row with a formula (e.g. ΣΥΝΟΛΟ).
 */
export function preparedRows(ws: Sheet, data: number, cols: number[], aa?: number): number {
  if (!cols.length) return 1;
  const s0 = ws.style(colName(cols[0]) + data);
  const plain = (ref: string) => {
    const x = ws.raw(ref);
    if (!x || x.inner.includes('<f') || !/<v>|<is>/.test(x.inner)) return false;
    const v = String(ws.get(ref) ?? '').trim();
    return !!v && !/^\{[^{}]+\}$/.test(v);
  };
  const full = cols.filter((c) => c !== aa && plain(colName(c) + data));
  const old = full.length > 0;
  let k = 1;
  for (let r = data + 1; r < data + 500; r++) {
    const ref0 = colName(cols[0]) + r;
    if (!ws.raw(ref0) && ws.style(ref0) == null) break; // the row does not exist
    // a sample row of the template (with its sequence number in Α/Α and anything else) counts as prepared and is emptied if not needed (fillSheet)
    const seq = aa != null && Number(String(ws.get(colName(aa) + r) ?? '').trim()) === k + 1;
    if (old) {
      if (cols.some((c) => ws.hasFormula(colName(c) + r))) break;
      if (full.filter((c) => plain(colName(c) + r)).length >= Math.min(2, full.length)) {
        k++;
        continue;
      }
    }
    if (!seq && ws.style(ref0) !== s0) break;
    if (
      !seq &&
      !old &&
      cols.some((c) => {
        const x = ws.raw(colName(c) + r);
        if (!x || x.inner.includes('<f') || !/<v>|<is>/.test(x.inner)) return false;
        return !(c === aa && Number((ws.get(colName(c) + r) || '').trim()) === k + 1);
      })
    )
      break;
    k++;
  }
  return k;
}
