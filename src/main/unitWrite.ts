// The write of the duty check of ANOTHER unit into its Excel file, and the helpers of the binding that go with it.
//
// Purpose: `putUnitSets` writes the planned cells through the safe writer, only inside the day cells of the people;
//   `movedBinding` finds the table again after rows or columns moved (the grid of another unit follows its shape);
//   `resultOf` is the count part of a write result. For the roster of another unit: `planForKind` (the plan, with the
//   sheets of the lists to refill), `putOwnSets` (the safe write of its cells) and `totalsFor` (the totals below the table).
// Does NOT: plan what is written (core/excel-in/dutyCheckBack.ts, rosterUnitWrite.ts) or open the file (main/sources.ts).
// Owner layer: main (Node: needs the Workbook). Why: ported from main (#370, #372); `applyKind` and
//   `src/main/sources.ts` are over the size limit and may not grow, so the new code lives here.
// Covering tests: test/duty-unit-grid.test.ts, test/roster-unit.test.ts.
import type { SourceBinding, ListKind } from '../core/model/bindings';
import { dutyDays } from '../core/excel-in/columns';
import { relocateUnit } from '../core/excel-in/dutyGrid';
import type { RawSheet } from '../core/excel-in/roster';
import { tableRows } from '../core/excel-in/tableRows';
import type { SourcePlan } from '../core/excel-in/writeCells';
import type { FullPlan } from '../core/excel-in/peopleSnap';
import type { SyncMeta } from '../core/excel-in/planSource';
import { cellText } from '../core/excel-in/cellText';
import { isPersonRow } from '../core/excel-in/rosterColumns';
import { rosterProfileOf } from '../core/excel-in/rosterUnit';
import { planSourceOwn } from '../core/excel-in/rosterUnitWrite';
import { planTotals } from '../core/excel-in/totals';
import { outSheetOf, type OtherCell } from '../core/excel-in/outsideMove';
import { sheetTotals } from '../core/outs/strengthView';
import { organicState } from '../core/esso/guestRoster';
import type { AppState } from '../core/model/state';
import type { ISODate } from '../core/lib/dates';
import { safeWrite, type WriteReport } from './safeWrite';
import { colName, type Workbook } from './xlsx';
import type { WVal } from '../core/excel-in/writeCells';

const MAX_COLS = 64; // the same as `MAX_COLS` of main/sources.ts (the columns read for the lists to refill)

/** The plan of a write; for the roster of another unit it also reads the sheets of the lists the user ticked to refill. */
export async function planForKind(
  wb: Workbook,
  kind: ListKind,
  sheet: RawSheet | null,
  b: SourceBinding,
  s: AppState,
  meta: SyncMeta | undefined,
  today: ISODate,
): Promise<FullPlan> {
  const refill = kind === 'people' && b.own ? rosterProfileOf(s.settings)?.ros?.refill || [] : [];
  const others: RawSheet[] = [];
  for (const n of refill)
    if (n !== b.sheet && wb.hasSheet(n)) others.push({ name: n, rows: await wb.values(n, 2000, MAX_COLS) });
  if (kind === 'people' && !b.own) return planSourceOwn(kind, sheet, b, s, meta, today, await sheetsOf(wb, b.sheet));
  return planSourceOwn(kind, sheet, b, s, meta, today, others);
}

/**
 * The other sheets of the file for the plan of the roster: every name, and the rows only of the sheet that holds the men out of
 * the strength (the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ», PR 2.3).
 */
async function sheetsOf(wb: Workbook, main: string): Promise<RawSheet[]> {
  const names = wb.sheetNames();
  const out = outSheetOf(names, main);
  return Promise.all(
    names.map(async (name) => ({ name, rows: name === out ? await wb.values(name, 2000, MAX_COLS) : [] })),
  );
}

/**
 * Writes the cells of a plan: the table cells with `put`, and the cells of OTHER sheets of the file (the men moved to the
 * sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ») through `safeWrite`, which refuses a formula, a label or a cell inside a merge. A new row takes the
 * look of the row `tpl`.
 * @returns the warnings of the plan, plus one for each kind of cell the safe writer refused
 */
export async function putSets(
  wb: Workbook,
  plan: FullPlan,
  put: (r: number, c: number, v: WVal, plain?: number) => Promise<void>,
  plain?: number,
): Promise<string[] | undefined> {
  for (const x of plan.sets) await put(x.r, x.c, x.v, plain);
  const other = (plan.other || []) as OtherCell[];
  if (!other.length) return plan.warn;
  const dataBoxes = [...new Set(other.map((x) => x.sheet))].map((sheet) => {
    const rows = other.filter((x) => x.sheet === sheet).map((x) => x.r);
    return { sheet, r1: Math.min(...rows), c1: 0, r2: Math.max(...rows), c2: MAX_COLS };
  });
  const writes = other.map((x) => ({
    sheet: x.sheet,
    r: x.r,
    c: x.c,
    value: x.v == null || typeof x.v === 'string' || typeof x.v === 'number' ? x.v : String(x.v.date),
    exact: false,
  }));
  const rep = await safeWrite(wb, writes, { dataBoxes, margin: 60 });
  for (const w of rep.written) {
    const tpl = other.find((x) => x.sheet === w.sheet && x.r === w.r && x.c === w.c)?.tpl;
    if (tpl == null) continue;
    const ws = await wb.sheet(w.sheet);
    const st = ws.style(colName(w.c + 1) + (tpl + 1));
    if (st != null && ws.style(w.ref) == null) ws.setStyle(w.ref, st);
  }
  return withRefused(plan.warn, rep);
}

/** The totals under the table of the ΣΥΝΟΛΙΚΟ (ΣΤΕΠ, sick leave, leaves, hospital): the same numbers as the page Δύναμη. */
export function totalsFor(
  s: AppState,
  sheet: RawSheet,
  b: SourceBinding,
  today: ISODate,
  at: number,
  hasFormula: (r: number, c: number) => boolean,
) {
  const last = tableRows(sheet, b.header, b.cols)
    .records.filter((x) => isPersonRow(cellText(x.v.last), cellText(x.v.first), cellText(x.v.father)))
    .map((x) => x.r);
  return planTotals(sheet, sheetTotals(organicState(s), today, at), Math.max(b.header, ...last) + 1, hasFormula);
}

/** The warnings of a plan, plus one line for the cells the safe writer refused. */
function withRefused(warn: string[] | undefined, rep: WriteReport): string[] | undefined {
  if (!rep.refused.length) return warn;
  const n = rep.refused.length;
  const why = [...new Set(rep.refused.map((x) => x.detail))].join(', ');
  return [...(warn || []), (n === 1 ? '1 κελί δεν γράφτηκε' : n + ' κελιά δεν γράφτηκαν') + ': ' + why + '.'];
}

/** The binding with the header row at `h`; for a grid of another unit it also follows the grid when it moved. */
export function movedBinding(kind: ListKind, sheet: RawSheet, b: SourceBinding, h: number): SourceBinding {
  const at = h === b.header ? b : { ...b, header: h };
  return kind === 'duties' ? relocateUnit(sheet, at) : at;
}

/** The counts of a write result (what the screens show), from the plan. */
export const resultOf = (plan: SourcePlan) => ({
  added: plan.added,
  changed: plan.changed,
  cleared: plan.cleared,
  foreign: plan.foreign,
  notFound: plan.notFound,
  warn: plan.warn,
});

/**
 * Writes the planned cells of a file of another unit through `safeWrite`, only inside the day cells of the people:
 * formulas, merges and anything outside are not touched. The code is written as the file has it (`exact`, e.g. Θ1α),
 * not in capitals.
 * @returns the warnings of the plan, plus one for each kind of cell that was refused
 */
export async function putUnitSets(
  wb: Workbook,
  b: SourceBinding,
  sheet: RawSheet,
  plan: SourcePlan,
): Promise<string[] | undefined> {
  const dc = dutyDays(sheet, b);
  const rr = tableRows(sheet, b.header, b.cols).records.map((x) => x.r);
  const box = { sheet: b.sheet, r1: Math.min(...rr), c1: dc[0], r2: Math.max(...rr), c2: dc[dc.length - 1] };
  const writes = plan.sets.map((x) => ({
    sheet: b.sheet,
    r: x.r,
    c: x.c,
    value: typeof x.v === 'string' || x.v == null ? x.v : String(x.v),
    exact: true,
  }));
  return withRefused(plan.warn, await safeWrite(wb, writes, { dataBoxes: [box] }));
}

/**
 * Writes the planned cells of the roster of another unit (its table and the lists of absent / present) through
 * `safeWrite`: formulas, labels and the children of merges are not touched. The plan has already checked that each
 * cell holds what the app read. Each cell is its own data box.
 * @returns the warnings of the plan, plus one for each kind of cell that was refused
 */
export async function putOwnSets(wb: Workbook, b: SourceBinding, plan: FullPlan): Promise<string[] | undefined> {
  const all = [...plan.sets.map((x) => ({ sheet: b.sheet, ...x })), ...(plan.other || [])];
  const writes = all.map((x) => ({
    sheet: x.sheet,
    r: x.r,
    c: x.c,
    value: x.v == null || typeof x.v === 'string' || typeof x.v === 'number' ? x.v : String(x.v.date),
  }));
  const dataBoxes = all.map((x) => ({ sheet: x.sheet, r1: x.r, c1: x.c, r2: x.r, c2: x.c }));
  return withRefused(plan.warn, await safeWrite(wb, writes, { dataBoxes, margin: 60 }));
}
