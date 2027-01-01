// The headings the user chose and the columns with no group on the ΗΚΑΙ front page (PC.6b).
//
// Purpose: `writeHeads` puts the heading of `settings.hkai.heads` into the heading cell of each column of the form;
//   `addInfoCols` puts one new column right after «Διαθέσιμοι» for each column with no group (`lists.hkCols`, `grp: 'none'`);
//   `fillInfoCols` writes their numbers: a number of the app (`val`) or a SUM formula of other columns (`sum`).
// Does NOT: change a base column, a total or «Διαθέσιμοι» (the new columns are in no total), count people (core/hkai) or touch
//   a form of the unit that has a map (this is the bundled path `fillHkai` only).
// Owner layer: main (architecture), `shared/forms`: the engine that FILLS the Excel forms from the state of the app.
// Why: Michael 15/12 (mockup C13). With nothing set here the bytes of the form are the same as before (golden hashes).
//   Own file: hkai.ts may only shrink.
// Covering test: test/pc6b-cols-paper.test.ts.
import type { ISODate } from '../../../shared/dates';
import type { AppState } from '../../../shared/domain';
import { hkGoneWarning, hkValueCounts, hkValueGone } from '../../../core/hkai/hkValueCounts';
import type { HkInfoColDef } from '../../../core/model/lists';
import { hkHeadsOf, hkInfoColsOf } from '../../../core/people/hkInfoCols';
import { reportOf } from '../../../shared/unit';
import type { HkaiMap } from '../../../shared/sources';
import { type OwnColsResult, addHkCols } from './hkaiCols';
import { hkColsOf } from '../../../shared/ranks';
import { type Workbook, colName, colNum, insertCols, unesc, type Sheet } from '../excel/xlsx';

/** A column with no group that went into the form, with its letter. */
export interface InfoPlaced {
  col: HkInfoColDef;
  letter: string;
}

/** The first row of the ranks of the form. */
const firstRankOf = (m: HkaiMap): number => Math.min(...Object.values(m.rows).filter((r) => r > 0), 1e9);

/** The row of the heading of column `c`: the top of its vertical merge above the ranks, else the lowest cell with text; 0 = none. */
export function headRowOf(fr: Sheet, c: number, firstRank: number): number {
  const mg = fr.merges().filter((x) => x.c1 === c && x.c2 === c && x.r1 < firstRank && x.r2 > x.r1);
  if (mg.length) return Math.min(...mg.map((x) => x.r1));
  for (let r = firstRank - 1; r >= 1; r--) if ((fr.get(colName(c) + r) || '').trim()) return r;
  return 0;
}

/**
 * Writes the headings of `settings.hkai.heads` (capitals, like everything in the Excel) into the heading cells of the columns of
 * the form; a column the form does not have gets one warning. Nothing is written when no heading is set.
 */
export function writeHeads(fr: Sheet, m: HkaiMap, s: AppState, warnings: string[]): void {
  const heads = hkHeadsOf(s.settings.hkai);
  const firstRank = firstRankOf(m);
  for (const [key, text] of Object.entries(heads)) {
    const letter = m.cols[key];
    const row = letter ? headRowOf(fr, colNum(letter), firstRank) : 0;
    if (row) fr.set(letter + row, text);
    else warnings.push('Η επικεφαλίδα «' + text + '» δεν γράφτηκε: το έντυπο δεν έχει αυτή τη στήλη');
  }
}

/** The cells of the total rows of the form: rows between the ranks that are not ranks and have a formula in «Σύνολο». */
function totalRows(fr: Sheet, m: HkaiMap): number[] {
  const ranks = Object.values(m.rows).filter((r) => r > 0);
  if (!ranks.length || !m.cols.sum) return [];
  const have = new Set(ranks);
  const out: number[] = [];
  for (let r = Math.min(...ranks); r <= Math.max(...ranks) + 3; r++)
    if (!have.has(r) && fr.hasFormula(m.cols.sum + r)) out.push(r);
  return out;
}

/**
 * Puts each column with no group right after «Διαθέσιμοι», in order, with its look and width, and moves what is on the right
 * (columns, title, date, print area) like `addHkCols`. Without «Διαθέσιμοι» in the form none goes in and ONE warning says why.
 */
export function addInfoCols(fr: Sheet, m: HkaiMap, s: AppState, warnings: string[], wb: Workbook): InfoPlaced[] {
  const cols = hkInfoColsOf(s.settings.lists);
  if (!cols.length) return [];
  const why = (txt: string) => {
    warnings.push(
      'Οι στήλες χωρίς ομάδα ' +
        cols.map((x) => '«' + x.name + '»').join(', ') +
        ' δεν μπήκαν στην ' +
        reportOf(s.settings) +
        ': ' +
        txt,
    );
    return [];
  };
  if (!m.cols.avail) return why('το έντυπο δεν έχει «Διαθέσιμοι»');
  const avail = colNum(m.cols.avail);
  const firstRank = firstRankOf(m);
  const head = headRowOf(fr, avail, firstRank);
  const placed: InfoPlaced[] = [];
  for (const col of cols) {
    const after = avail + placed.length;
    if (!insertCols(fr, after, 1, avail, wb)) return placed.length ? placed : why('το φύλλο έχει πίνακα του Excel');
    const at = after + 1;
    for (const k of Object.keys(m.cols))
      if (m.cols[k] && colNum(m.cols[k]) >= at) m.cols[k] = colName(colNum(m.cols[k]) + 1);
    const mv = (r: string) =>
      r.replace(/^([A-Z]+)(\d+)$/, (x, c: string, row: string) => (colNum(c) >= at ? colName(colNum(c) + 1) + row : x));
    if (m.title) m.title = mv(m.title);
    if (m.date) m.date = mv(m.date);
    m.cols[col.key] = colName(at);
    // the heading: the merge and the look come from «Διαθέσιμοι» (insertCols copied them); only the text is new
    fr.set(colName(at) + (head || Math.max(1, firstRank - 1)), col.name);
    placed.push({ col, letter: colName(at) });
  }
  return placed;
}

/** The formula of `ref`, with the column letter `from` changed to `to`. */
function moved(fr: Sheet, ref: string, from: string, to: string): string | null {
  const f = fr.formula(ref);
  return f ? unesc(f).replace(new RegExp('(?<![A-Za-z])(\\$?)' + from + '(?=\\$?\\d)', 'g'), '$1' + to) : null;
}

/**
 * Writes the numbers of the columns with no group: on each rank row a number (`val`) or `SUM(` the cells of the other columns
 * `)` (`sum`); on each total row the formula of a base column moved here (`val`) or the same SUM of that row (`sum`).
 * @param rowsOf  [rank row name, sheet row] of every rank row of the form, after all rows were added
 */
export function fillInfoCols(
  fr: Sheet,
  m: HkaiMap,
  s: AppState,
  d: ISODate,
  placed: InfoPlaced[],
  rowsOf: [string, number][],
  warnings: string[],
  rowOf?: Parameters<typeof hkValueCounts>[4],
): void {
  if (!placed.length) return;
  const totals = totalRows(fr, m);
  const refKey = ['sid', 'mag', 'yp', 'ey'].find((k) => m.cols[k]);
  for (const { col, letter } of placed) {
    const terms = (col.sum || []).filter((k) => m.cols[k]);
    const sumAt = (r: number) => 'SUM(' + terms.map((k) => m.cols[k] + r).join(',') + ')';
    if (col.sum && terms.length < col.sum.length)
      warnings.push('Στο άθροισμα της «' + col.name + '» λείπουν στήλες που το έντυπο δεν έχει');
    if (col.val && hkValueGone(s, col.val)) warnings.push(hkGoneWarning(col.name));
    const counts = col.val ? hkValueCounts(s, d, col.val, undefined, rowOf) : {};
    for (const [row, r] of rowsOf) {
      if (col.val) fr.set(letter + r, counts[row] || null);
      else if (terms.length) fr.setFormula(letter + r, sumAt(r));
    }
    for (const r of totals) {
      const f = col.val && refKey ? moved(fr, m.cols[refKey] + r, m.cols[refKey], letter) : null;
      if (f) fr.setFormula(letter + r, f);
      else if (!col.val && terms.length) fr.setFormula(letter + r, sumAt(r));
      else
        warnings.push('Η στήλη «' + col.name + '» δεν έχει σύνολο στη γραμμή ' + r + ': το έντυπο δεν έχει τύπο εκεί');
    }
  }
}

/** What `addFrontCols` did: the own columns of the groups, and the columns with no group. */
export interface FrontCols extends OwnColsResult {
  info: InfoPlaced[];
}

/**
 * The columns the form gets before its rows grow: the own columns of the groups (`addHkCols`, as always), the columns with
 * no group after «Διαθέσιμοι», then the headings of the user. With nothing stored for the last two the result is `addHkCols` alone.
 */
export function addFrontCols(fr: Sheet, m: HkaiMap, s: AppState, warnings: string[], wb: Workbook): FrontCols {
  const own = addHkCols(fr, m, hkColsOf(s.settings.lists), s, warnings, wb);
  const info = addInfoCols(fr, m, s, warnings, wb);
  writeHeads(fr, m, s, warnings);
  return { ...own, info };
}

/**
 * After the numbers of the ranks: the numbers of the columns with no group, and the warning for each own column that did not
 * fit the form (what it held was not written).
 */
export function finishOwnCols(
  fr: Sheet,
  m: HkaiMap,
  s: AppState,
  d: ISODate,
  own: FrontCols,
  rowsOf: [string, number][],
  warnings: string[],
  rowOf?: Parameters<typeof hkValueCounts>[4],
): void {
  fillInfoCols(fr, m, s, d, own.info, rowsOf, warnings, rowOf);
  for (const o of own.lost)
    if (own.n[o])
      warnings.push(
        'Η στήλη «' +
          hkColsOf(s.settings.lists).find((x) => x.key === o)!.name +
          '» δεν μπήκε στο έντυπο: ' +
          own.n[o] +
          ' δεν γράφτηκαν στην ' +
          reportOf(s.settings),
      );
}
