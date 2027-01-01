// A «ΗΚΑΙ» table on a paper of «Έντυπα»: its cells for the day of the paper (PC.6d1).
//
// Purpose: `resolveHk(s, r, d)` gives the form with every table that has `hk` filled: the cells of each column are the texts of
//   `hkTableGrid` (`ColOpts.vals`) plus, in `ColOpts.hkx`, the numbers, the formulas and the rows to write in bold; the rows are
//   as many as the grid has. `hkCheckLines` says the check of the table in words (the wizard of PC.6d2 shows it too).
//   A form with no such table comes back as the same object.
// Does NOT: write an Excel (main/reportHkPut.ts writes the numbers, the formulas and the bold rows), make the template (the table is
//   a blank table of the form builder with the heads and the bands of `hkBuildCols`), or touch a form with `ana` (resolveAna).
// Owner layer: core/reports (pure); imports core/hkai. Why: one path for the paper, the preview and the print window: they all call
//   `fillReport`, which calls this right after `resolveAna`. An older version does not know `hk`: it sees a blank table with the
//   heads and one empty row (it never writes a wrong number).
// Covering test: test/pc6d-hk-paper.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { hkTableGrid, type HkGrid } from '../hkai/hkTable';
import { readHkTable } from '../hkai/hkTableDef';
import { hkGoneWarning } from '../hkai/hkValueCounts';
import type { AppState } from '../model/state';
import type { ColOpts, RepCol, RepPick, RepTable, Report } from '../model/reportTypes';
import { tableDay } from './builder';

/** What `resolveHk` gives: the form, the rows of its first table (null = as the caller had them) and the warnings. */
export interface HkResolved {
  r: Report;
  ids: number[] | null;
  warnings: string[];
}
interface Piece {
  cols: RepCol[];
  pick: RepPick;
  n: number;
}
const clean = (t: string): string => upper(t.replace(/[{}]/g, ''));

/**
 * The check of a table in words: «Κάθε άτομο της μέρας μετρά μία φορά: 112 από 112» and a line for every state with no column.
 * @returns `warn` = the lines that need a look (a state with people that has no column, a count that does not add up)
 */
export function hkCheckLines(g: HkGrid): { ok: string; notes: string[]; warn: string[] } {
  const c = g.check;
  const notes = [
    ...c.missing.map((m) => 'Η «' + m.name + '» δεν είναι στήλη. Σήμερα έχει ' + m.n + ': μετρούν μόνο στα σύνολα.'),
    ...c.gone.map((k) => 'Η στήλη «' + k + '» δεν υπάρχει πια στο ΗΚΑΙ και δεν μπήκε.'),
    ...c.lost.map(hkGoneWarning),
  ];
  const ok = 'Κάθε άτομο της μέρας μετρά μία φορά: ' + c.counted + ' από ' + c.people;
  return { ok, notes, warn: [...notes, ...(c.counted === c.people ? [] : [ok + ' (δεν βγαίνουν ίσα)'])] };
}

// the column j of the template takes the column j of the grid (the label first)
function fillCols(cols: RepCol[], g: HkGrid, pick: RepPick): Piece {
  const n = g.rows.length;
  const bold = g.rows.flatMap((x, j) => (x.total ? [j] : []));
  let j = 0;
  return {
    n,
    pick: { ...pick, mode: 'all', n },
    cols: cols.map((c) => {
      if (c.f === 'aa') return c;
      const at = j++;
      const cell = (x: HkGrid['rows'][number]): number | null => (at ? (x.cells[at - 1] ?? null) : null);
      const hkx: NonNullable<ColOpts['hkx']> = {
        ...(at ? { n: g.rows.map(cell) } : {}),
        ...(at && g.rows.some((x) => x.f) ? { f: g.rows.map((x) => x.f?.[at - 1] ?? null) } : {}),
        ...(bold.length ? { b: bold } : {}),
      };
      const vals = g.rows.map((x) => (at ? String(cell(x) ?? '') : clean(x.label)));
      return { ...c, o: { ...c.o, vals, hkx } };
    }),
  };
}

/** The form with every «ΗΚΑΙ» table filled for paper day `d`; the same object when it has none. */
export function resolveHk(s: AppState, r: Report, d: ISODate): HkResolved {
  const has = (t: { hk?: unknown; kind: string }): boolean => !!t.hk && t.kind === 'blank';
  if (!has(r) && !(r.more || []).some(has)) return { r, ids: null, warnings: [] };
  const warnings: string[] = [];
  const make = (t: { hk?: unknown; tday?: string; cols: RepCol[]; pick: RepPick }): Piece | null => {
    const def = readHkTable(t.hk);
    if (!def) {
      warnings.push('Ένας πίνακας ΗΚΑΙ δεν διαβάστηκε και μένει κενός.');
      return null;
    }
    const g = hkTableGrid(s, def, tableDay(s, t.tday, d));
    if (t.cols.filter((c) => c.f !== 'aa').length !== g.heads.length)
      warnings.push('Ο πίνακας ΗΚΑΙ άλλαξε στήλες. Φτιάξ' + "' τον ξανά από το έντυπο.");
    warnings.push(...hkCheckLines(g).warn);
    return fillCols(t.cols, g, t.pick);
  };
  const first = has(r) ? make(r) : null;
  const more = (r.more || []).map((t): RepTable => {
    const p = has(t) ? make(t) : null;
    return p ? { ...t, cols: p.cols, pick: p.pick } : t;
  });
  const out: Report = { ...r, more: r.more ? more : r.more, ...(first ? { cols: first.cols, pick: first.pick } : {}) };
  return { r: out, ids: first ? Array.from({ length: first.n }, (_, i) => i) : null, warnings };
}
