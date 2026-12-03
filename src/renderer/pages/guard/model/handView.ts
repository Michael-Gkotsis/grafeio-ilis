// Pure rules of the «Υπηρεσίες του μήνα με το χέρι» grid: columns, rows, the value of a cell and what is saved.
// Purpose: `handCols`, `handRows`, `cellId`, `initialOf`, `minOf`, `handNum`, `handSave`, `zeroDraft`, `handMonths`, `monthName`,
//   `softLabel`.
// Does NOT: hold state (model/useDutyHand.ts) or draw (ui/DutyHandDialog.tsx, ui/HandRow.tsx); the extras themselves
//   are core/duty/dutyHand.ts.
// Owner layer: renderer/pages/guard. Why: port of main #420 (@decision Michael 27/11); split from the dialog so the
//   rules are short and testable without a render.
// Covering test: test/duty-hand.test.ts.
import { MONTHS, type ISODate } from '../../../../shared/dates';
import { everyBlock, KIND_NAME, type AppState, type DutyKind, type Person } from '../../../../shared/domain';
import { fairKey, postsOf, seatPeople } from '../../../../shared/rules';
import { collator } from '../../../../shared/text';
import { appMonth, handExtras, type AppMonth } from '../../../../core/duty/dutyHand';
import { dutyMonths } from '../../../../core/duty/dutyStats';

/** A column: fairness key and label. */
export interface HandCol {
  key: string;
  label: string;
}
/** A row: the person, what the app has this month (with a date) and the extra already written. */
export interface HandRowData {
  p: Person;
  app: Record<string, number>;
  appHol: number;
  extra: Record<string, number>;
  extraHol: number;
}
/** The draft: cell id («pid:key») → the text the user typed; a cell outside it has its first value. */
export type HandDraft = Map<string, string>;
/** The key of the «Από αυτές ΣΚ/αργία» column. */
export const HOL = 'hol';

/** «Νοέμβριος 2026» of 'YYYY-MM'. */
export const monthName = (ym: string) => MONTHS[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4);
/** A typed count: 0–99. */
export const handNum = (v: string) => (v ? Math.min(99, Math.floor(+v) || 0) : 0);
/** The id of a cell. */
export const cellId = (pid: number, key: string) => pid + ':' + key;
/** The month total the cell shows first: what the app has + the extra already written. */
export const initialOf = (r: HandRowData, key: string) =>
  key === HOL ? r.appHol + r.extraHol : (r.app[key] || 0) + (r.extra[key] || 0);
/** The lowest value of a cell: what the app already has with a date. */
export const minOf = (r: HandRowData, key: string) => (key === HOL ? r.appHol : r.app[key] || 0);
/** Long names in the 100px header break as «Θαλαμο-/φύλακας», not over the next column. */
export const softLabel = (t: string) => t.replace(/(Θαλαμο|Οπλο)(φύλακας)/, '$1­$2');

const labelOf = (state: AppState, k: string): string =>
  k.startsWith('b:')
    ? everyBlock(state.settings).find((b) => 'b:' + b.id === k)?.name || '?'
    : KIND_NAME[k as DutyKind] || k;

/** The duties of the form in use, one column per fairness key. */
export function activeCols(state: AppState): HandCol[] {
  const seen = new Set<string>();
  const out: HandCol[] = [];
  for (const p of postsOf(state.settings)) {
    const k = fairKey(state, p);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ key: k, label: labelOf(state, k) });
  }
  return out;
}

/** The active duties, then the ones with values this month that are not active any more (they are not lost). */
export function handCols(state: AppState, active: HandCol[], ym: string): HandCol[] {
  const out = [...active];
  const seen = new Set(active.map((c) => c.key));
  for (const r of Object.values(state.dutyHand?.[ym] || {}))
    for (const k of Object.keys(r.n))
      if (!seen.has(k)) {
        seen.add(k);
        out.push({ key: k, label: labelOf(state, k) + ' (ανενεργή)' });
      }
  return out;
}

/** The months of the month list, newest first: `extra` (this month, the first one, the one shown), every written month and every month with duties. */
export const handMonths = (state: AppState, extra: string[]): string[] =>
  [...new Set([...extra, ...Object.keys(state.dutyHand || {}), ...dutyMonths(state)])].sort().reverse();

/** One row per person on duty, soldiers first, then cadre members, by name. */
export function handRows(state: AppState, ym: string): HandRowData[] {
  const app = appMonth(state, ym);
  const ex = handExtras(state).get(ym);
  return [...seatPeople(state)]
    .sort((a, b) => +!!a.cid - +!!b.cid || collator.compare(a.last, b.last) || collator.compare(a.first, b.first))
    .map((p) => ({
      p,
      app: app.get(p.id)?.by || {},
      appHol: app.get(p.id)?.hol || 0,
      extra: ex?.get(p.id)?.byKey || {},
      extraHol: ex?.get(p.id)?.hol || 0,
    }));
}

/**
 * «Μηδένισε τον μήνα»: every cell gets only what the app has (the extra goes); the cells that differ from their first
 * value go into `changed`. It still needs «Αποθήκευση».
 */
export function zeroDraft(rows: HandRowData[], cols: HandCol[], draft: HandDraft, changed: Set<string>): void {
  draft.clear();
  changed.clear();
  for (const r of rows)
    for (const k of [...cols.map((c) => c.key), HOL]) {
      const id = cellId(r.p.id, k);
      const a = minOf(r, k);
      draft.set(id, a ? String(a) : '');
      if (a !== initialOf(r, k)) changed.add(id);
    }
}

// The value saved for one cell: the total up to day `on` (what the app has after `on` does not count in the written
// number); 0 when it is not more than what the app has up to `on`.
function savedOf(r: HandRowData, k: string, draft: HandDraft, a: AppMonth | undefined): number {
  const d = draft.get(cellId(r.p.id, k));
  const v = Math.max(d === undefined ? initialOf(r, k) : handNum(d), minOf(r, k));
  const upTo = k === HOL ? a?.hol || 0 : a?.by[k] || 0;
  const st = v - (minOf(r, k) - upTo);
  return st > upTo ? st : 0;
}

/**
 * The rows of the command `setDutyHand` for the changed cells.
 * @param on the day of saving: today, or the last day of a past month
 */
export function handSave(
  state: AppState,
  ym: string,
  on: ISODate,
  rows: Map<number, HandRowData>,
  cols: HandCol[],
  draft: HandDraft,
  changed: Set<string>,
): Record<number, { n: Record<string, number>; hol?: number }> {
  const appOn = appMonth(state, ym, on);
  const pids = new Set([...changed].map((id) => Number(id.slice(0, id.indexOf(':')))));
  const out: Record<number, { n: Record<string, number>; hol?: number }> = {};
  for (const pid of pids) {
    const r = rows.get(pid);
    if (!r) continue;
    const a = appOn.get(pid);
    const n: Record<string, number> = {};
    for (const c of cols) {
      const v = savedOf(r, c.key, draft, a);
      if (v) n[c.key] = v;
    }
    out[pid] = { n, hol: savedOf(r, HOL, draft, a) };
  }
  return out;
}
