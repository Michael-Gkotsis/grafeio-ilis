// The rows of the ΗΚΑΙ front page, and the old line of a row that left its group (PR 3, «Μετρά ως»).
//
// Purpose: `layRows` puts on the form every row of the day (guest, moved, own and civilian rows). `parkRows` gives the line a moved row already has in the form to its mark (`MovedRows.paper`), before the rows
//   are added; `hideParked` then empties its numbers and hides it, and the numbered lists at the side stay 1, 2, 3….
// Does NOT: write a number of the day (hkai.ts), move a line or change a formula: the hidden line stays inside the SUM
//   of its old group and holds no number, so every total is right.
// Owner layer: main (architecture), `shared/forms`: the engine that FILLS the Excel forms from the state of the app.
// Why: a line that stays empty on the paper reads as a mistake, and a deleted line would break the SUM ranges.
// Covering test: test/ranks-side-paper.test.ts.
import { type Sheet, type Workbook, colName, colNum } from '../excel/xlsx';
import type { HkaiMap } from '../../../shared/sources';
import type { AppState } from '../../../shared/domain';
import { hkRowsOf } from '../../../shared/ranks';
import type { Hkai } from '../../../core/duty/hkaiCount';
import { withGuestRows } from '../../../core/hkai/hkGuestRows';
import { type GoneRow, type MovedRows, baseRow, withMovedRows } from '../../../core/hkai/hkMovedRows';
import { addCivRows } from './hkaiCiv';
import { addHkRows, hkRowLabels } from './hkaiRows';

/**
 * Adds, hides and names the rows of the front page for this day: the guest series (PD.2c1), then the rows in the group
 * their rank counts in (PR 3), the own and civilian rows. `prov`: «Προβλέπονται» by row. Changes `m.rows`.
 */
export function layRows(
  wb: Workbook,
  fr: Sheet,
  m: HkaiMap,
  s: AppState,
  hk: Hkai,
  prov: Record<string, number>,
  warnings: string[],
): MovedRows {
  const guests = withGuestRows(hkRowsOf(s.settings.lists), hk);
  const mv = withMovedRows(guests.R, guests.rank, hk.moved);
  const { R, rank, paper } = mv;
  parkRows(m, mv.gone);
  addHkRows(wb, fr, m, paper, warnings, (k) => rank[k]?.n > 0 || prov[k] > 0, mv.alone);
  addCivRows(wb, fr, m, paper, warnings);
  const unnamed = copyNames(fr, m, mv);
  hideParked(fr, m, mv.gone);
  const alone = [...(hk.guest ? Object.keys(hk.guest) : []), ...unnamed];
  hkRowLabels(fr, m, [...R.off, ...R.nco, ...R.civ], s, alone);
  return mv;
}

/**
 * A moved row is named as the form names its old line (same letters, not the capitals of a new text). Returns the rows
 * whose old line is not in the form: their names are written like those of any new row.
 */
function copyNames(fr: Sheet, m: HkaiMap, mv: MovedRows): string[] {
  return mv.alone.filter((key) => {
    const from = m.rows[mv.gone.find((g) => g.key === key)?.mark ?? baseRow(key)];
    const to = m.rows[key];
    const col = ['A', 'B', 'C', 'D'].find((c) => from > 0 && (fr.get(c + from) || '').trim() && !fr.formula(c + from));
    if (!col || !(to > 0)) return true;
    fr.set(col + to, fr.get(col + from), true);
    return false;
  });
}

/** The line of each row that left, under its mark; `m.rows` then follows it while rows are added. */
export function parkRows(m: HkaiMap, gone: GoneRow[]): void {
  for (const g of gone) {
    if (!(m.rows[g.key] > 0)) continue;
    m.rows[g.mark] = m.rows[g.key];
    delete m.rows[g.key];
  }
}

/** A typed number of a numbered list (not a formula), else null. */
function listNo(fr: Sheet, ref: string): number | null {
  const v = (fr.get(ref) || '').trim();
  return /^\d+$/.test(v) && !fr.formula(ref) ? Number(v) : null;
}

/** The numbers right of the table (ΜΕΤΑΒΟΛΕΣ 1, 2, 3…) below row `r` go down by one, so the hidden line leaves no hole. */
function closeLists(fr: Sheet, r: number, from: number): void {
  for (let c = from; c <= fr.lastCol(); c++) {
    const col = colName(c);
    const k = listNo(fr, col + r);
    if (k == null) continue;
    for (let row = r + 1, n = k; listNo(fr, col + row) === n + 1; row++, n++) fr.set(col + row, String(n));
    fr.set(col + r, null);
  }
}

/** Empties the numbers of each parked line, closes the side lists and hides it. */
export function hideParked(fr: Sheet, m: HkaiMap, gone: GoneRow[]): void {
  const cols = Object.values(m.cols).filter(Boolean);
  const side = Math.max(0, ...cols.map(colNum)) + 1;
  // from the top: each list is closed before the next hidden line below is read
  const rows = gone.flatMap((g) => (m.rows[g.mark] > 0 ? [m.rows[g.mark]] : [])).sort((a, b) => a - b);
  for (const r of rows) {
    for (const col of cols) if (!fr.hasFormula(col + r)) fr.set(col + r, null);
    closeLists(fr, r, side);
    fr.setRowHidden(r);
  }
}
