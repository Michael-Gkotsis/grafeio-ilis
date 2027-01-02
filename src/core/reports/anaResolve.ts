// A table of «Αναλύσεις» on a paper: its cells for the day of the paper.
//
// Purpose: `resolveAna(s, r, d)` gives the form with every table that has `ana` filled: the cells of each column are the texts
//   of `anaGrid` (`ColOpts.vals`, the way a «Κενός πίνακας» keeps what is written in it) and the rows are as many as the grid has;
//   for the first table it also gives the row numbers (`ids`). A form with no such table comes back as the same object.
//   A table of the page «Αναλύσεις» is made by core/tableview/paper.ts; `clock` is the real moment (its «now» columns).
// Does NOT: write an Excel (main/reports.ts does, with the code of every blank table), make the template (the table is a
//   blank table of the form builder with the heads of the definition) or pick people.
// Owner layer: core/reports (pure); imports core/analytics. Why: one path for the paper, the preview and the print window: they
//   all call `fillReport`, which calls this first. The numbers are made on the state of the paper day by the same engine as the
//   page. An older version does not know `ana`: it sees a blank table with heads and one empty row (it never writes a wrong text).
// Covering test: test/analytics-paper.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { anaGrid, type AnaGrid } from '../analytics/anaGrid';
import { pageDef, readAna, type AnaTable } from '../analytics/anaTable';
import { paperAsk, paperGrid } from '../tableview/paper';
import type { When } from '../tableview/types';
import type { AppState } from '../model/state';
import type { RepCol, RepPick, RepTable, Report } from '../model/reportTypes';
import { tableDay } from './builder';
import { DESK_LINE, type OfficeSource } from './officeTypes';

/** The most rows of a table from an analysis. */
export const ANA_MAX = 2000;
/** What `resolveAna` gives: the form, the rows of its first table (null = as the caller had them) and the warnings. */
export interface AnaResolved {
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

// the table with its cells: the column j of the template takes the column j of the grid; `heads` = also its heading
// (`c.h` stays: the writer finds the heading row of the template by it)
function fillCols(cols: RepCol[], g: AnaGrid, pick: RepPick, heads: boolean): Piece {
  const n = Math.min(g.rows.length, ANA_MAX);
  let j = 0;
  return {
    n,
    pick: { ...pick, mode: 'all', n },
    cols: cols.map((c) => {
      if (c.f === 'aa') return c;
      const at = j++;
      const head = heads && at < g.heads.length ? { hNow: clean(g.heads[at]) } : {};
      return { ...c, o: { ...c.o, ...head, vals: g.rows.slice(0, n).map((row) => clean(row[at] ?? '')) } };
    }),
  };
}
function warnOf(name: string, g: AnaGrid, cols: RepCol[], moved: boolean): string[] {
  const label = '«' + (name || 'Πίνακας από ανάλυση') + '»';
  const dataCols = cols.filter((c) => c.f !== 'aa').length;
  return [
    ...(g.problem ? ['Ο πίνακας ' + label + ': ' + g.problem] : []),
    ...(moved || (g.heads.length && g.heads.length !== dataCols)
      ? ['Ο πίνακας ' + label + ' άλλαξε στήλες. Φτιάξ' + "' τον ξανά από τις Αναλύσεις."]
      : []),
    ...(g.rows.length > ANA_MAX
      ? ['Ο πίνακας ' + label + ' έχει ' + g.rows.length + ' γραμμές. Μπήκαν οι πρώτες ' + ANA_MAX + '.']
      : []),
  ];
}

/** A comparison: its columns are the named things, so each paper writes their names («Νοέμβριος», «Δεκέμβριος»). */
const compares = (a: AnaTable): boolean => !!pageDef(a.what)?.cmp;

/** Steps of time as columns: the headings are the days of the paper, so each paper writes them. */
const splits = (a: AnaTable): boolean => !!pageDef(a.what)?.split && !pageDef(a.what)!.turned;

// a turned table has one column for each group: another set of groups would put numbers under wrong headings.
// A table with steps has one column for each step: another number of steps would do the same
function columnsMoved(a: AnaTable, cols: RepCol[], g: AnaGrid): boolean {
  const def = pageDef(a.what);
  if (!def || compares(a) || !g.heads.length) return false;
  if (splits(a)) return cols.filter((c) => c.f !== 'aa').length !== g.heads.length;
  if (!def.turned) return false;
  const want = cols.filter((c) => c.f !== 'aa').map((c) => clean((c.h ?? '').trim()));
  const got = g.heads.map((h) => clean(h.trim()));
  return want.length !== got.length || want.some((h, i) => h !== got[i]);
}

const NO_ANSWER = 'Τα στοιχεία των γραφείων δεν διαβάστηκαν.';

/**
 * The cells of one table for the paper day of `when`. A table of many offices takes the answer of `src` and never the own
 * state; null while the questions are only listed.
 */
function gridOf(s: AppState, a: AnaTable, when: When, src?: OfficeSource): AnaGrid | null {
  if (a.what.t === 'table') return paperGrid(s, a.what.def, when);
  if (a.what.t !== 'offices') return anaGrid(s, a, when.paper!);
  const got = src?.table({ scope: a.what.scope, def: paperAsk(s, a.what.def).asked, when });
  if (src?.recording) return null;
  return paperGrid(s, a.what.def, when, got ?? { ok: false, error: src?.away ? DESK_LINE : NO_ANSWER });
}

/** The form with its tables of analyses filled for paper day `d`; the same object when it has none. */
export function resolveAna(
  s: AppState,
  r: Report,
  d: ISODate,
  clock: When = { today: d, now: 0 },
  src?: OfficeSource,
): AnaResolved {
  const has = (t: { ana?: unknown; kind: string }): boolean => !!t.ana && t.kind === 'blank';
  if (!has(r) && !(r.more || []).some(has)) return { r, ids: null, warnings: [] };
  const warnings: string[] = [];
  const make = (t: { ana?: unknown; tday?: string; cols: RepCol[]; pick: RepPick }): Piece | null => {
    const a = readAna(t.ana);
    if (!a) {
      warnings.push('Ένας πίνακας από ανάλυση δεν διαβάστηκε και μένει κενός.');
      return null;
    }
    const day = tableDay(s, t.tday, d);
    const g = gridOf(s, a, { ...clock, paper: day }, src);
    if (!g) return null;
    const moved = columnsMoved(a, t.cols, g);
    const p = fillCols(t.cols, moved ? { ...g, rows: [] } : g, t.pick, compares(a) || (!moved && splits(a)));
    warnings.push(...warnOf(a.name, g, t.cols, moved));
    return p;
  };
  const first = has(r) ? make(r) : null;
  const more = (r.more || []).map((t): RepTable => {
    const p = has(t) ? make(t) : null;
    return p ? { ...t, cols: p.cols, pick: p.pick } : t;
  });
  const out: Report = { ...r, more: r.more ? more : r.more, ...(first ? { cols: first.cols, pick: first.pick } : {}) };
  return { r: out, ids: first ? Array.from({ length: first.n }, (_, i) => i) : null, warnings };
}
