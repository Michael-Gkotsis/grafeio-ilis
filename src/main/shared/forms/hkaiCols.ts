// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6)
// The unit's own columns on the ΗΚΑΙ front page.
//
// Purpose: `addHkCols` puts one new column for each own column (UserLists.hkCols) at the end of its group, just before
//   the total of the group; `fillRankCols` writes the numbers of a row into the base and the own columns.
// Does NOT: write the rest of the front page (fillHkai in hkai.ts) or change the rows (hkaiRows.ts).
// Owner layer: main (architecture), `shared/forms`: the engine that FILLS the Excel forms of the Ίλη from the state of
//   the app. Uses the Excel engine `shared/excel/xlsx`; no Electron.
// Why: ported from main (#356, «Δικές μου στήλες»). Own file: fillHkai is oversize and may only shrink.
// Covering test: test/hk-own-cols.test.ts.
import type { AppState } from '../../../shared/domain';
import { absKeysOf, kolKeysOf, type HkColDef } from '../../../shared/ranks';
import { reportOf } from '../../../shared/unit';
import type { HkaiMap } from '../../../shared/sources';
import type { HkaiRow } from '../../../core/duty/hkaiCount';
import { type Workbook, colName, colNum, growCols, insertCols, unesc, type Sheet } from '../excel/xlsx';

/** What `addHkCols` did: `placed` the columns that went in, `lost` those that did not fit, `n` how many people the lost ones hold. */
export interface OwnColsResult { placed: string[]; lost: string[]; n: Record<string, number> }

// The own columns of the ΗΚΑΙ (UserLists.hkCols): one new column for each, at the end of its group, just before its total
// (Σύνολο κωλυομένων / Σύνολο απόντων). The heading = the name in capitals, with the format and the width of the next column (the merge of the
// heading grows), the formulas of the totals (and of «Σύνολο», «Διαθέσιμοι») count it, the total rows take the formula of the next
// column, and whatever is on the right (columns, title, date, print area) moves. m.cols gets the letter of the new column (key u1…).
// placed: the columns that went in; lost: those that did not fit (the template has no total of the group) and the reason goes to the warnings
export function addHkCols(fr: Sheet, m: HkaiMap, cols: HkColDef[], s: AppState, warnings: string[], wb: Workbook): OwnColsResult {
  const out: OwnColsResult = { placed: [], lost: [], n: {} };
  if (!cols.length) return out;
  const lists = s.settings.lists; const ranks = Object.values(m.rows).filter(r => r > 0); const firstRank = ranks.length ? Math.min(...ranks) : 1;
  const group = (g: 'kol' | 'abs') => (g === 'kol' ? kolKeysOf(lists) : absKeysOf(lists));
  for (const o of cols) {
    const label = o.grp === 'kol' ? 'Σύνολο κωλυομένων' : 'Σύνολο απόντων';
    const totL = o.grp === 'kol' ? m.cols.sumK : m.cols.sumA;
    const bad = (why: string) => { warnings.push('Η δική σου στήλη «' + o.name + '» δεν μπήκε στην ' + reportOf(s.settings) + ': ' + why); out.lost.push(o.key); };
    if (!totL) { bad('το template δεν έχει «' + label + '»'); continue; }
    const at = colNum(totL), prev = at - 1;
    // the column before must be of the same group (else the total is not what it shows)
    if (prev < 1 || !group(o.grp).some(k => m.cols[k] && colNum(m.cols[k]) === prev)) { bad('δεν βρέθηκε η τελευταία στήλη της ομάδας πριν από το «' + label + '»'); continue; }
    // heading: the vertical merges of the columns of the group above the first rank; the model is the nearest one with the highest start
    const mg = fr.merges().filter(x => x.c1 === x.c2 && x.r2 < firstRank && x.r2 - x.r1 >= 2 && group(o.grp).some(k => m.cols[k] && colNum(m.cols[k]) === x.c1));
    const top = mg.length ? Math.min(...mg.map(x => x.r1)) : 0;
    const ref = top ? [...mg].filter(x => x.r1 === top && x.c1 <= prev).sort((a, b) => b.c1 - a.c1)[0] : undefined;
    if (!insertCols(fr, prev, 1, prev, wb)) { bad('το φύλλο έχει πίνακα του Excel'); continue; }
    const N = colName(at), P = colName(prev);
    for (const k of Object.keys(m.cols)) if (m.cols[k] && colNum(m.cols[k]) >= at) m.cols[k] = colName(colNum(m.cols[k]) + 1);
    const mv = (r: string) => r.replace(/^([A-Z]+)(\d+)$/, (x, c: string, row: string) => (colNum(c) >= at ? colName(colNum(c) + 1) + row : x));
    if (m.title) m.title = mv(m.title);
    if (m.date) m.date = mv(m.date);
    m.cols[o.key] = N;
    growCols(fr, at + 1, prev, at);   // Σύνολο κωλυομένων/απόντων: SUM(F17:M17) → SUM(F17:N17)
    // the rows with a formula in the next column (ΣΥΝΟΛΟ ΑΞΚΩΝ/ΟΠΛΙΤΩΝ, ΓΕΝΙΚΟ ΣΥΝΟΛΟ) get the same formula for the new one
    const re = new RegExp('(?<![A-Za-z])(\\$?)' + P + '(?=\\$?\\d)', 'g');
    for (const c of [...fr.cells()].filter(x => x.c === prev && x.inner.includes('<f'))) { const f = fr.formula(P + c.r); if (f) fr.setFormula(N + c.r, unesc(f).replace(re, '$1' + N)); }
    // heading: merge and format from the model, the group (ΚΩΛΥΟΜΕΝΟΙ) grows, name in capitals
    if (top && ref) {
      for (const x of fr.merges()) if (x.c1 === x.c2 && x.c1 === at && x.r1 !== top) fr.removeMerge(x);   // the merge of the next column (e.g. under «ΑΠΕΣΠΑΣΜΕΝΟΙ») does not fit
      if (!fr.merges().some(x => x.c1 === at && x.c2 === at && x.r1 === ref.r1)) fr.addMerge(N + ref.r1 + ':' + N + ref.r2);
      for (let r = ref.r1; r <= ref.r2; r++) { const st = fr.style(colName(ref.c1) + r); if (st != null) fr.setStyle(N + r, st); }
      for (const x of fr.merges()) if (x.r1 === x.r2 && x.r1 < top && x.c2 === prev && x.c1 < prev) { fr.removeMerge(x); fr.addMerge(colName(x.c1) + x.r1 + ':' + N + x.r1); }   // ΚΩΛΥΟΜΕΝΟΙ: F6:M6 → F6:N6
      fr.set(N + top, o.name);
    } else {
      // no merged heading: the name goes where the next column has text
      let r = 1; for (; r < firstRank; r++) if ((fr.get(P + r) || '').trim()) break;
      fr.set(N + (r < firstRank ? r : firstRank - 1), o.name);
    }
    out.placed.push(o.key);
  }
  return out;
}

/**
 * Writes the numbers of one row into the base columns `keys` and the own columns that went in; a column the form does
 * not have is counted in `miss` (base) or in `own.n` (own, for the warning). `ab` is written only if it is not a formula.
 */
export function fillRankCols(fr: Sheet, m: HkaiMap, x: HkaiRow, r: number, keys: string[], own: OwnColsResult, miss: Map<string, number>): void {
  for (const k of [...keys, ...own.placed]) { if (m.cols[k]) fr.set(m.cols[k] + r, x.c[k] || null); else if (x.c[k]) miss.set(k, (miss.get(k) || 0) + x.c[k]); }
  for (const k of own.lost) if (x.c[k]) own.n[k] = (own.n[k] || 0) + x.c[k];
  if (m.cols.ab && !fr.hasFormula(m.cols.ab + r)) fr.set(m.cols.ab + r, x.c.ab || null);
}
