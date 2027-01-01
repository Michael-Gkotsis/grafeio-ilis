// The tables of records and the `x:` columns of a form of «Έντυπα»: their values for the day of the paper.
//
// Purpose: `resolveRec(s, r, d, clock)` gives the form with every table that has `rec` turned into its rows (who is each
//   row: `who`) and every `x:` column with its values (`ColOpts.xv`, made for this paper and never stored). For the first
//   table of records it also gives the row numbers (`ids`). A form with neither comes back as the same object.
// Does NOT: count anything (the engine of «Αναλύσεις», `runTable`, does), write an Excel (main/reports.ts) or change the
//   stored form.
// Owner layer: core/reports (pure); imports core/tableview. Why: one catalogue feeds the page and the paper, so a new
//   column or thing works on a form with no code here.
// Covering test: test/rec-forms.test.ts.
import type { ISODate } from '../lib/dates';
import { dmy } from '../lib/dates';
import { upper } from '../lib/text';
import type { ColOpts, RepCol, RepPick, RepTable, Report, RepKind, XVals } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { colById } from '../tableview/catalogue';
import { fmtCell, NONE } from '../tableview/fmt';
import { MAX_COLS, readDef } from '../tableview/readDef';
import { runTable } from '../tableview/run';
import { thingOfId } from '../tableview/things/catalogue';
import { colFor, isThingDef } from '../tableview/things/run';
import type { CellV, ColText, PeriodSpec, RowSpec, TableDef, TRow, When } from '../tableview/types';
import { ANA_MAX } from './anaResolve';
import { moreRows, tableDay } from './builder';
import { rowsOf } from './candidates';
import type { Row } from './rowTypes';
import { comboOf } from './combo';
import { readRec, recRow, type RecDef } from './recShape';
import { isXKey, X_KEY, xId } from './xKey';

/** What `resolveRec` gives: the form, the rows of its first table (null = as the caller had them) and the warnings. */
export interface RecResolved {
  r: Report;
  ids: number[] | null;
  warnings: string[];
}
type Table = Pick<RepTable, 'kind' | 'cols' | 'pick' | 'tday' | 'who' | 'src' | 'rec' | 'ana' | 'hk' | 'title'>;
interface Paper {
  s: AppState;
  when: When;
  warnings: string[];
}
const LABEL = 'label';

const hasRec = (t: Table): boolean => t.kind === 'blank' && t.rec !== undefined && !t.ana && !t.hk;
const xKeys = (c: RepCol): string[] => (c.f === 'combo' ? comboOf(c.o).parts : [c.f]).filter((f) => isXKey(f));
const hasX = (t: Table): boolean => t.cols.some((c) => xKeys(c).length > 0);

/** The column `id` for these rows, or why it cannot be used. */
function colOf(s: AppState, row: RowSpec, id: string): ColText | 'gone' | 'unfit' {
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

function warnColumn(p: Paper, c: RepCol, id: string, why: 'gone' | 'unfit'): void {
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

interface Asked {
  rows: TRow[];
  /** Column id → row key → value of the engine. */
  vals: Map<string, Map<string, CellV>>;
}
/**
 * The table of the engine with the columns `ids` (known to exist). More than `MAX_COLS` are asked in parts and joined by
 * the key of the row; the first part holds the sort columns, so it gives the order of the rows.
 */
function ask(p: Paper, def: Omit<TableDef, 'v' | 'cols' | 'ends'>, ids: string[]): Asked | string {
  const first = [def.sort, def.then].flatMap((x) => (x && ids.includes(x.col) ? [x.col] : []));
  const all = [...new Set([...first, ...ids])];
  const vals = new Map<string, Map<string, CellV>>(all.map((id) => [id, new Map()]));
  let rows: TRow[] = [];
  for (let at = 0; at === 0 || at < all.length; at += MAX_COLS) {
    const cols = all.slice(at, at + MAX_COLS);
    const a = runTable(p.s, { ...def, v: 1, cols, ends: [] }, p.when);
    if (!a.ok) return a.error;
    const got = a.rows.filter((r) => r.kind === 'row');
    if (!at) rows = got;
    for (const r of got) cols.map((id, i) => vals.get(id)!.set(r.key, r.cells[i] ?? null));
  }
  return { rows, vals };
}

const refOf = (r: TRow): string | null => (r.cid ? 'c:' + r.cid : r.pid !== undefined ? 'p:' + r.pid : null);

/** The values of one `x:` key over the rows of an answer, by `key` of each row. */
function valuesOf(a: Asked, col: ColText | null, id: string, keyOf: (r: TRow, i: number) => string | null) {
  return Object.fromEntries(
    a.rows.flatMap((r, i): [string, string | number][] => {
      const key = keyOf(r, i);
      const x = col ? cellOf(col, a.vals.get(id)?.get(r.key) ?? null) : upper(r.label) || null;
      return key !== null && x !== null ? [[key, x]] : [];
    }),
  );
}

const withXv = (c: RepCol, xv: XVals | undefined): RepCol => {
  const { vals: _typed, ...o } = c.o ?? {};
  return { ...c, o: { ...o, ...(xv ? { xv } : {}) } };
};

interface Piece {
  cols: RepCol[];
  pick: RepPick;
  who: (string | null)[];
  src: undefined;
  n: number;
}

/** The rows of a table of records and the values of its `x:` columns. */
function recPiece(p: Paper, t: Table, name: string): Piece {
  const label = '«' + name + '»';
  const rec = readRec(t.rec);
  if (!rec) p.warnings.push('Ο πίνακας ' + label + ' δεν διαβάστηκε και μένει κενός.');
  const known = new Map<string, ColText | null>();
  for (const c of rec ? t.cols : []) {
    for (const key of xKeys(c)) {
      const id = xId(key);
      const col = id === LABEL ? null : colOf(p.s, recRow(rec!.of), id);
      if (typeof col === 'string') warnColumn(p, c, id, col);
      else known.set(id, col);
    }
  }
  const a = rec
    ? askRec(
        p,
        rec,
        [...known.keys()].filter((id) => id !== LABEL),
        label,
      )
    : null;
  const rows = a?.rows ?? [];
  const of: XVals['of'] = Object.fromEntries(
    [...(a ? known : [])].map(([id, col]) => [
      X_KEY + id,
      { ...(col?.date ? { date: true as const } : {}), v: valuesOf(a!, col, id, (_r, i) => '#' + i) },
    ]),
  );
  markDates(of);
  return {
    n: rows.length,
    pick: { ...t.pick, mode: 'all', n: rows.length },
    who: rows.map(refOf),
    src: undefined,
    cols: t.cols.map((c) => (c.f === 'aa' ? c : withXv(c, { rec: true, of }))),
  };
}

function askRec(p: Paper, rec: RecDef, ids: string[], label: string): Asked | null {
  const { of, n, v: _v, ...part } = rec;
  // why: the engine sorts only by a column it is asked for, also when the paper does not show it
  const by = [rec.sort, rec.then].flatMap((x) =>
    x && typeof colOf(p.s, recRow(of), x.col) !== 'string' ? [x.col] : [],
  );
  const a = ask(p, { ...part, row: recRow(of) }, [...new Set([...ids, ...by])]);
  if (typeof a === 'string') {
    p.warnings.push('Ο πίνακας ' + label + ': ' + a);
    return null;
  }
  const rows = a.rows.slice(0, n);
  if (rows.length > ANA_MAX)
    p.warnings.push('Ο πίνακας ' + label + ' έχει ' + rows.length + ' γραμμές. Μπήκαν οι πρώτες ' + ANA_MAX + '.');
  return { ...a, rows: rows.slice(0, ANA_MAX) };
}

/** The names of the rows a table of records has on the paper of day `d`, in the order of the paper. */
export function recList(s: AppState, t: Pick<RepTable, 'rec' | 'tday' | 'pick'>, d: ISODate, clock: When): string[] {
  const table: Table = { ...t, kind: 'blank', cols: [{ c: 0, f: X_KEY + LABEL, h: '' }] };
  const made = recPiece({ s, warnings: [], when: { ...clock, paper: tableDay(s, t.tday, d) } }, table, '');
  const names = made.cols[0].o?.xv?.of[X_KEY + LABEL]?.v ?? {};
  return Array.from({ length: made.n }, (_, i) => String(names['#' + i] ?? '—'));
}

const indexRows = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ id: i }) as Row);

/**
 * `rowsOf` for a screen: a table of records has one row for each record of the day (its ids are only places; the
 * export makes its own rows), any other form what `rowsOf` gives.
 */
export function formRows(s: AppState, r: Report, d: ISODate, clock: When = { today: d, now: 0 }): Row[] {
  return hasRec(r) ? indexRows(recList(s, r, d, clock).length) : rowsOf(s, r, d);
}

/** `moreRows` for a screen, with the tables of records counted as `formRows` counts them. */
export function formMoreRows(s: AppState, r: Pick<Report, 'more'>, d: ISODate, clock: When = { today: d, now: 0 }) {
  const rows = moreRows(s, r, d);
  return (r.more || []).map((t, i) => (hasRec(t) ? indexRows(recList(s, t, d, clock).length) : rows[i]));
}

/** A date written as dd/mm/yyyy becomes a real date of Excel. */
function markDates(of: XVals['of']): void {
  for (const x of Object.values(of)) {
    const got = Object.values(x.v);
    if (got.length && got.every((v) => typeof v === 'string' && /^\d\d\/\d\d\/\d{4}$/.test(v))) x.date = true;
  }
}

/** Which rows of people a list of this kind has: soldiers, cadre or both. */
const sidesOf = (kind: RepKind): ('soldier' | 'cadre')[] =>
  kind === 'cadre'
    ? ['cadre']
    : kind === 'duty' || kind === 'wmove' || kind === 'blank'
      ? ['soldier', 'cadre']
      : ['soldier'];

const periodOfCol = (o?: ColOpts): PeriodSpec => {
  const read = o?.per ? readDef({ v: 1, row: { by: 'person' }, period: o.per, cols: [] }) : null;
  return read?.ok ? read.def.period : { k: 'month' };
};

/** The `x:` columns of a list of people: one question for each period and side (soldiers, cadre). */
function listCols(p: Paper, t: Table): RepCol[] {
  const sides = sidesOf(t.kind);
  const plan = t.cols.map((c) => {
    const period = periodOfCol(c.o);
    const parts = xKeys(c).flatMap((key) => {
      const id = xId(key);
      if (id === LABEL) return sides.map((side) => ({ side, id, col: null as ColText | null }));
      const side = thingOfId(id) === 'cadre' ? ('cadre' as const) : ('soldier' as const);
      const col = sides.includes(side) ? colOf(p.s, recRow(side), id) : 'unfit';
      if (typeof col !== 'string') return [{ side, id, col: col as ColText | null }];
      warnColumn(p, c, id, col);
      return [];
    });
    return { c, period, parts, group: (side: string) => side + JSON.stringify(period) };
  });
  const asked = new Map<string, { side: 'soldier' | 'cadre'; period: PeriodSpec; ids: Set<string> }>();
  for (const { period, parts, group } of plan) {
    for (const x of parts) {
      const g = asked.get(group(x.side)) ?? { side: x.side, period, ids: new Set<string>() };
      if (x.col) g.ids.add(x.id);
      asked.set(group(x.side), g);
    }
  }
  const got = new Map(
    [...asked].map(([key, g]) => {
      const a = ask(p, { row: recRow(g.side), period: g.period }, [...g.ids]);
      if (typeof a === 'string') p.warnings.push(a);
      return [key, typeof a === 'string' ? null : a];
    }),
  );
  return plan.map(({ c, parts, group }) => {
    if (!xKeys(c).length) return c;
    const of: XVals['of'] = {};
    for (const x of parts) {
      const a = got.get(group(x.side));
      if (!a) continue;
      const key = X_KEY + x.id;
      of[key] = { v: { ...of[key]?.v, ...valuesOf(a, x.col, x.id, refOf) } };
    }
    markDates(of);
    return { ...c, o: { ...c.o, xv: { of } } };
  });
}

/** The form with its records and `x:` values for paper day `d`; the same object when it has neither. */
export function resolveRec(s: AppState, r: Report, d: ISODate, clock: When = { today: d, now: 0 }): RecResolved {
  const wants = (t: Table): boolean => hasRec(t) || hasX(t);
  if (!wants(r) && !(r.more || []).some(wants)) return { r, ids: null, warnings: [] };
  const warnings: string[] = [];
  const paper = (t: Table): Paper => ({ s, warnings, when: { ...clock, paper: tableDay(s, t.tday, d) } });
  const make = (t: Table, name: string): Partial<Piece> | null => {
    if (hasRec(t)) return recPiece(paper(t), t, name);
    return hasX(t) ? { cols: listCols(paper(t), t) } : null;
  };
  const first = make(r, r.title || r.name || 'Πίνακας');
  const more = (r.more || []).map((t): RepTable => {
    const made = make(t, t.title || 'Πίνακας');
    if (!made) return t;
    const { n: _n, ...part } = made;
    return { ...t, ...part };
  });
  const { n, ...part } = first ?? {};
  return {
    r: { ...r, ...part, ...(r.more ? { more } : {}) },
    ids: n === undefined ? null : Array.from({ length: n }, (_, i) => i),
    warnings,
  };
}
