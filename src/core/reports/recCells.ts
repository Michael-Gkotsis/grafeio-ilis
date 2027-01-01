// What the tables of records share (recResolve.ts, recOffices.ts): the column of an `x:` key, the question and the
// values of the answer as cells of a paper.
//
// Purpose: `colOf`, `ask` (one table of the engine, in parts of MAX_COLS), `valuesOf`, `markDates`, `refOf`.
// Does NOT: decide which rows go on the paper.
// Owner layer: core/reports (pure). Why: the own table and the table of many offices must write a value the same way.
// Covering tests: test/rec-forms.test.ts, test/rec-offices.test.ts.
import { dmy } from '../lib/dates';
import { upper } from '../lib/text';
import type { RepCol, XVals } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { colById } from '../tableview/catalogue';
import { fmtCell, NONE } from '../tableview/fmt';
import { MAX_COLS } from '../tableview/readDef';
import { thingOfId } from '../tableview/things/catalogue';
import { colFor, isThingDef } from '../tableview/things/run';
import type { CellV, ColText, RowSpec, TableDef, TRow } from '../tableview/types';
import { comboOf } from './combo';
import { isXKey } from './xKey';

export const LABEL = 'label';
/** The column «Γραφείο» of a table whose rows come from offices. */
export const OFFICE = 'office';
export const xKeys = (c: RepCol): string[] => (c.f === 'combo' ? comboOf(c.o).parts : [c.f]).filter((f) => isXKey(f));
/** How a table is asked: the engine on one state, or the answers of the offices. */
export type Run = (def: TableDef) => { ok: true; rows: TRow[] } | { ok: false; error: string };

/** The column `id` for these rows, or why it cannot be used. */
export function colOf(s: AppState, row: RowSpec, id: string): ColText | 'gone' | 'unfit' {
  const def: TableDef = { v: 1, row, cols: [], period: { k: 'month' } };
  if (isThingDef(def)) {
    const col = colFor(s, def, id);
    if (typeof col !== 'string') return col;
    return thingOfId(id) && thingOfId(id) !== def.row.of ? 'unfit' : 'gone';
  }
  if (thingOfId(id)) return 'unfit';
  const col = colById(s, id);
  if (!col) return 'gone';
  return col.rows.includes('person') ? col : 'unfit';
}

export function warnColumn(p: { warnings: string[] }, c: RepCol, id: string, why: 'gone' | 'unfit'): void {
  const name = '«' + (c.h?.trim() || id) + '»';
  p.warnings.push(
    why === 'gone'
      ? 'Δεν υπάρχει πια η στήλη ' + name + '. Μένει κενή.'
      : 'Η στήλη ' + name + ' δεν ταιριάζει σε αυτές τις γραμμές. Μένει κενή.',
  );
}

/** A value of the engine as a cell of the paper: null = empty, never «—» and never a made-up 0. */
function cellOf(col: ColText, v: CellV): string | number | null {
  if (v === null || v === NONE) return null;
  if (typeof v === 'string') return ISO_DAY.test(v) ? dmy(v) : upper(v) || null;
  // a yes / no of one record reads as the other columns of «Έντυπα»
  if (col.of && col.val === 'set') return v ? 'ΝΑΙ' : null;
  if (col.pct || col.signed || col.dec) return upper(fmtCell(v, col.dec, !!col.signed, col.pct));
  return Math.round(v);
}
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface Asked {
  rows: TRow[];
  /** Column id → row key → value of the engine. */
  vals: Map<string, Map<string, CellV>>;
  /** The columns of the cells of `rows`. */
  first: string[];
}
/**
 * The table of the engine with the columns `ids` (known to exist). More than `MAX_COLS` are asked in parts and joined by
 * the key of the row; the first part holds the sort columns, so it gives the order of the rows.
 */
export function ask(run: Run, def: Omit<TableDef, 'v' | 'cols' | 'ends'>, ids: string[]): Asked | string {
  const first = [def.sort, def.then].flatMap((x) => (x && ids.includes(x.col) ? [x.col] : []));
  const all = [...new Set([...first, ...ids])];
  const vals = new Map<string, Map<string, CellV>>(all.map((id) => [id, new Map()]));
  let rows: TRow[] = [];
  for (let at = 0; at === 0 || at < all.length; at += MAX_COLS) {
    const cols = all.slice(at, at + MAX_COLS);
    const a = run({ ...def, v: 1, cols, ends: [] });
    if (!a.ok) return a.error;
    const got = a.rows.filter((r) => r.kind === 'row');
    if (!at) rows = got;
    for (const r of got) cols.map((id, i) => vals.get(id)!.set(r.key, r.cells[i] ?? null));
  }
  return { rows, vals, first: all.slice(0, MAX_COLS) };
}

export const refOf = (r: TRow): string | null => (r.cid ? 'c:' + r.cid : r.pid !== undefined ? 'p:' + r.pid : null);

/** The values of one `x:` key over the rows of an answer, by `key` of each row. */
export function valuesOf(a: Asked, col: ColText | null, id: string, keyOf: (r: TRow, i: number) => string | null) {
  return Object.fromEntries(
    a.rows.flatMap((r, i): [string, string | number][] => {
      const key = keyOf(r, i);
      const x = col ? cellOf(col, a.vals.get(id)?.get(r.key) ?? null) : upper(r.label) || null;
      return key !== null && x !== null ? [[key, x]] : [];
    }),
  );
}

/** A date written as dd/mm/yyyy becomes a real date of Excel. */
export function markDates(of: XVals['of']): void {
  for (const x of Object.values(of)) {
    const got = Object.values(x.v);
    if (got.length && got.every((v) => typeof v === 'string' && /^\d\d\/\d\d\/\d{4}$/.test(v))) x.date = true;
  }
}
