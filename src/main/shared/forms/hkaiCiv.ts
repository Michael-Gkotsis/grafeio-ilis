// The civilian rows of the ΗΚΑΙ front page (own rows of the group `civ`).
//
// Purpose: `addCivRows` puts each civilian row after «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ» (and after the civilian rows before it), with the
//   look and the formulas of the last row of the other ranks, and adds it to the formulas of «ΓΕΝΙΚΟ ΣΥΝΟΛΟ».
// Does NOT: count anybody (hkaiCounts does), change «ΣΥΝΟΛΟ ΑΞΚΩΝ» / «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ» (a civilian is in neither) or write
//   the names of the rows (hkRowLabels).
// Owner layer: main (architecture), `shared/forms`: the engine that FILLS the Excel forms from the state of the app.
// Why: @decision Michael 11/12 (PR 2.23, P-043): a civilian (Μ.Υ.) was inside «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ». The sum on the paper stays
//   right because «ΓΕΝΙΚΟ ΣΥΝΟΛΟ» is now «ΣΥΝΟΛΟ ΑΞΚΩΝ» + «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ» + each civilian row: every person is in exactly one
//   of the three, so the total strength is the same as before.
// Covering test: test/pr223-hkai-form.test.ts.
import { type Workbook, colName, unesc, type Sheet } from '../excel/xlsx';
import type { HkRows } from '../../../shared/ranks';
import type { HkaiMap } from '../../../shared/sources';

/** The formula of «ΓΕΝΙΚΟ ΣΥΝΟΛΟ» with one more term: `SUM(a,b)` gets `,ref`, any other formula gets `+ref`. */
export const withTerm = (f: string, ref: string): string => {
  const m = /^SUM\((.*)\)$/.exec(f.trim());
  return m ? 'SUM(' + m[1] + ',' + ref + ')' : f + '+' + ref;
};

/** The formulas of the row `from`, written again for the row `to` (the references to its own row move to `to`). */
function copyRowFormulas(fr: Sheet, from: number, to: number): void {
  for (const c of [...fr.cells()].filter((x) => x.r === from)) {
    const f = fr.formula(colName(c.c) + from);
    if (!f) continue;
    fr.setFormula(
      colName(c.c) + to,
      unesc(f).replace(new RegExp('(?<![$\\d])([A-Z]{1,3})' + from + '(?!\\d)', 'g'), '$1' + to),
    );
  }
}

/**
 * Adds the civilian rows the form does not have. The first one goes right under «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ» (the row after the last row
 * of the other ranks), the next ones under the one before. `m.rows`, `m.title` and `m.date` follow the rows that move down.
 */
export function addCivRows(wb: Workbook, fr: Sheet, m: HkaiMap, R: HkRows, warnings: string[]): void {
  for (const [i, key] of R.civ.entries()) {
    if (m.rows[key] > 0) continue;
    const prev = R.civ
      .slice(0, i)
      .reverse()
      .find((k) => m.rows[k] > 0);
    const src = Math.max(0, ...R.nco.map((k) => m.rows[k] || 0));
    if (src <= 0) {
      warnings.push('Η γραμμή «' + key + '» δεν μπήκε στο έντυπο: δεν βρέθηκε γραμμή οπλιτών');
      continue;
    }
    const after = prev ? m.rows[prev] : src + 1;
    const r = after + 1;
    // the look comes from the row above the last (the last one may carry the thick line that closes the group)
    fr.insertRows(after, 1, R.nco.length > 1 ? src - 1 : src, wb);
    for (const k in m.rows) if (m.rows[k] > after) m.rows[k]++;
    const down = (ref: string) =>
      ref.replace(/(\d+)$/, (_x, n: string) => String(Number(n) > after ? Number(n) + 1 : Number(n)));
    if (m.title) m.title = down(m.title);
    if (m.date) m.date = down(m.date);
    m.rows[key] = r;
    copyRowFormulas(fr, src, r);
    // «ΓΕΝΙΚΟ ΣΥΝΟΛΟ» is the row right below: its formulas count the new row too
    for (const c of [...fr.cells()].filter((x) => x.r === r + 1)) {
      const ref = colName(c.c) + (r + 1);
      const f = fr.formula(ref);
      if (f) fr.setFormula(ref, withTerm(unesc(f), colName(c.c) + r));
    }
  }
}
