// Έντυπα › form page, «Πίνακας με αριθμούς» (the value table): the words of a row and the number it writes for the
// day of the form.
// Purpose: `MAX_ROWS`, `rowTitle`, `rowHow`, `tableNums`, `numKey`, `rowWhen`, `rowsCount`, `withRow`, `movedRow`,
//   `ownWords`.
// Does NOT: count anything itself (core/reports `evalTables` does, the code of the export), draw the rows
//   (ui/values/ValueRow.tsx) or check the tags (core/reports/valueTags.ts).
// Owner layer: renderer/pages/reports. Why: a row of the list says how its number is made and shows the number of the
//   day (Έντυπα redesign, plan `designs/entypa-ux-2026-12-05/sxedio.md` section 4.4); plain rules, so a test reads them
//   without a screen.
// Covering test: test/reports-val-rows.test.ts.
import { DAY_CHOICES, dayFor, dmy } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { isHol } from '../../../../shared/rules';
import {
  AT_CUSTOM,
  evalTables,
  exprText,
  hhmm,
  isMan,
  newRow,
  rowOn,
  rowText,
  type ValueTable,
  type VRow,
} from '../../../../shared/values';
import { fitRow, plainWords } from './repShown';
import { nGr } from './text';

/** The most rows a table with numbers may have. */
export const MAX_ROWS = 30;

/** The name of a row in the list: its text, or words that say it has none yet. */
export const rowTitle = (r: Pick<VRow, 'label'>): string => r.label.trim() || '(χωρίς κείμενο ακόμα)';

/** The own day and hour of a row in words («Η Παρασκευή, 19:00»); '' = as the form. */
export const ownWords = (r: Pick<VRow, 'day' | 'time'>): string =>
  [r.day ? DAY_CHOICES.find((x) => x.value === r.day)?.label || '' : '', r.time || ''].filter(Boolean).join(', ');

/**
 * How the number of a row is made, in words: «Τοποθετημένοι − Παρόντες», «Παρόντες, ως ποσοστό του: Τοποθετημένοι»,
 * or that the user writes it. A row with its own day or hour says so at the end.
 */
export function rowHow(s: AppState, r: VRow): string {
  if (isMan(r)) return 'Τιμή που γράφεις εσύ';
  if (!r.expr.length) return 'Δεν μετρά τίποτα ακόμα';
  const words = (e: VRow['expr']) => plainWords(s.settings, exprText(s, e));
  const pct = r.percentOf?.length ? ', ως ποσοστό του: ' + words(r.percentOf) : '';
  const own = ownWords(r);
  return words(r.expr) + pct + (own ? ' · ' + own : '');
}

/**
 * What every row of table `t` writes for day `d` at minute `at`, in the order of the rows («—» = no value; '' = a row
 * that does not come out). The numbers are those of the export: one `evalTables` call for the whole table.
 */
export function tableNums(s: AppState, d: string, at: number, t: ValueTable, today: string): string[] {
  const out = evalTables(s, d, at, [t], today)[0]?.rows || [];
  const on = t.rows.map(rowOn);
  return t.rows.map((_, i) => {
    const x = on[i] ? out[on.slice(0, i).filter(Boolean).length] : undefined;
    return x ? rowText(x) : '';
  });
}

/** A key of everything that can change the numbers of `t` (not the texts and the tags of its rows). */
export const numKey = (t: ValueTable): string => JSON.stringify(t.rows.map(({ label: _l, tag: _t, ...rest }) => rest));

/** The day and the hour the number of row `r` is counted for: «06/12/2026, 08:00». */
export function rowWhen(s: AppState, d: string, at: number, r: Pick<VRow, 'day' | 'time'>): string {
  const day = r.day ? dayFor(r.day, d, (x) => isHol(s.settings, x)) : d;
  return dmy(day) + ', ' + (r.time && AT_CUSTOM.test(r.time) ? r.time : hhmm(at));
}

/** The line next to «+ Πρόσθεσε αριθμό»: «4 γραμμές. Χωράνε ως 30.» */
export const rowsCount = (n: number): string =>
  nGr(n) + (n >= MAX_ROWS ? '. Δεν χωράει άλλη.' : '. Χωράνε ως ' + MAX_ROWS + '.');

/** Table `t` with one more row at the end: a count of the app, or (`man`) a value the user writes. */
export const withRow = (t: ValueTable, man: boolean, st: Pick<AppState['settings'], 'hide'> = {}): ValueTable => ({
  ...t,
  rows: [...t.rows, fitRow(st, man ? { ...newRow(), man: '' } : newRow())],
});

/** Table `t` with row `i` one place up (`by` -1) or down (1); null when it cannot move. */
export function movedRow(t: ValueTable, i: number, by: number): ValueTable | null {
  const j = i + by;
  if (j < 0 || j >= t.rows.length) return null;
  const rows = [...t.rows];
  [rows[i], rows[j]] = [rows[j], rows[i]];
  return { ...t, rows };
}
