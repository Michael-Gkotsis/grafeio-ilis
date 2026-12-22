// The list of all columns of the page for one unit.
//
// Purpose: `catalogueOf(state)` = every `ColDef` with the word of the daily report (ΗΚΑΙ, ΗΚΑΛ, ΗΚΑΠ) filled in,
//   `colTexts` = the same without the functions (what goes to the screen), `colById`.
// Does NOT: compute a value.
// Owner layer: core/tableview (pure).
// Why: one list for the engine, the «Στήλες» window and the help of a column.
// Covering test: test/tableview-run.test.ts.
import type { AppState } from '../model/state';
import { reportOf } from '../model/unit';
import { dayColumns } from './catalogueDay';
import { periodColumns } from './cataloguePeriod';
import { fillReport } from './columnsMeta';
import type { ColDef } from './colDef';
import type { ColPage, ColText } from './types';

const fillPage = (p: ColPage, r: string): ColPage =>
  'none' in p ? { none: fillReport(p.none, r) } : { ...p, label: fillReport(p.label, r) };

const made = new Map<string, ColDef[]>();

function build(report: string): ColDef[] {
  return [...dayColumns(), ...periodColumns()].map((c) => ({
    ...c,
    name: fillReport(c.name, report),
    section: fillReport(c.section, report),
    means: fillReport(c.means, report),
    how: fillReport(c.how, report),
    ...(c.not ? { not: fillReport(c.not, report) } : {}),
    page: fillPage(c.page, report),
  }));
}

/** The columns for this state. */
export function catalogueOf(s: Pick<AppState, 'settings'>): ColDef[] {
  const report = reportOf(s.settings);
  let l = made.get(report);
  if (!l) {
    l = build(report);
    made.set(report, l);
  }
  return l;
}

/** The column with this id, or undefined. */
export const colById = (s: Pick<AppState, 'settings'>, id: string): ColDef | undefined =>
  catalogueOf(s).find((c) => c.id === id);

/** The columns without their functions. */
export const colTexts = (s: Pick<AppState, 'settings'>): ColText[] =>
  catalogueOf(s).map(({ day: _d, per: _p, agg: _a, ...t }) => t);
