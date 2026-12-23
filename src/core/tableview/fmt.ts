// The one formatter of every number and date of the page.
//
// Purpose: `fmtNum`, `fmtCell`, `fmtDay` (dd/mm), `fmtDate` (dd/mm/yyyy), `fmtDayName` («Πέμ 31/12»), `endDec`
//   (decimals of a closing line).
// Does NOT: use Intl or toLocaleString (the same text on every PC).
// Owner layer: core/tableview (pure).
// Why: a number must read the same in the table, the summary and the list behind it.
// Covering test: test/tableview-run.test.ts.
import { dm, dmy, dow, type ISODate } from '../lib/dates';
import type { CellV, EndKey } from './types';

/** The text of «no value». */
export const NONE = '—';
const MINUS = '−';

const thousands = (s: string): string => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * A number with `dec` decimals, thousands «1.240», comma; `signed` adds «+» and uses the real minus sign;
 * `pct` adds «%».
 */
export function fmtNum(v: number, dec: 0 | 1 | 2 = 0, signed = false, pct = false): string {
  const abs = Math.abs(v).toFixed(dec);
  const [int, frac] = abs.split('.');
  const body = thousands(int) + (frac === undefined ? '' : ',' + frac) + (pct ? '%' : '');
  const zero = Number(abs) === 0;
  if (zero) return body;
  return v < 0 ? MINUS + body : signed ? '+' + body : body;
}
/**
 * The difference of a comparison: always with its sign. Of two percentages it is percent points, never a percentage.
 */
export const diffText = (v: CellV, dec: 0 | 1 | 2 = 0, pct = false): string =>
  typeof v === 'number' ? fmtNum(v, dec, true) + (pct ? ' μον.' : '') : NONE;
/** An ISO day as a cell value: a date column answers it, so it sorts as a day. */
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A cell as the page writes it; a day is dd/mm/yyyy. */
export const fmtCell = (v: CellV, dec: 0 | 1 | 2 = 0, signed = false, pct = false): string =>
  v === null ? NONE : typeof v === 'number' ? fmtNum(v, dec, signed, pct) : ISO_DAY.test(v) ? dmy(v) : v;
/** The decimals of a closing line: a mean always shows at least one, the others follow the column. */
export const endDec = (end: EndKey, col: { dec: 0 | 1 | 2 }): 0 | 1 | 2 => (end === 'mean' ? col.dec || 1 : col.dec);
/** dd/mm. */
export const fmtDay = (d: ISODate): string => dm(d);
/** dd/mm/yyyy. */
export const fmtDate = (d: ISODate): string => dmy(d);
/** «Πέμ 31/12». */
export const fmtDayName = (d: ISODate): string => dow(d) + ' ' + dm(d);
