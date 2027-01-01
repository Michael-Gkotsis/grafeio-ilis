// The filter lines of the panel: a line the user is still writing, and its words.
//
// Purpose: `Draft` = one line as typed; `toConds` turns the whole ones into the engine's conditions; `opsFor` = the
//   operators of a column; `condWords` = «Θάλαμος: Θ1, Θ2».
// Does NOT: keep the lines (model/useSetup.ts) or judge a soldier (core/tableview).
// Owner layer: renderer/features/table-conds (pure).
// Why: a line that is not whole yet stays on the screen and stays out of the definition.
// Covering test: test/tableview-edit.test.ts.
import {
  catalogueOf,
  fmtDate,
  MAN_COL,
  optionsOf,
  thingOptions,
  type ColDef,
  type Cond,
  type RowSpec,
  type TableDef,
  type ThingDef,
} from '../../../../core/tableview';
import { fullName } from '../../../../core/model/person';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { colShown } from '../../../shared/lib/colFn';
import { skipKinds } from '../../../shared/lib/tableShown';
import { colOf, offered } from './cols';

/** One line of the filters as typed. `v` = group ids, or the text of a number or a day. */
export interface Draft {
  f: string;
  op: Cond['op'] | '';
  v: string | string[];
}

/** `who` = which soldiers count, `rows` = which lines stay by their numbers. */
export type FilterKind = 'who' | 'rows';

export const BLANK: Draft = { f: '', op: '', v: '' };

/** The draft lines of the definition. */
export const draftsOf = (groups: Cond[][] | undefined): Draft[][] =>
  (groups ?? []).map((g) =>
    g.map((c) => ({ f: c.f, op: c.op, v: 'v' in c ? (Array.isArray(c.v) ? c.v : String(c.v)) : '' })),
  );

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The condition of a whole line, else null. */
function condOf(col: ColDef, d: Draft): Cond | null {
  if (d.op === 'yes' || d.op === 'no') return { f: d.f, op: d.op };
  if (d.op === 'is' || d.op === 'not') return Array.isArray(d.v) && d.v.length ? { f: d.f, op: d.op, v: d.v } : null;
  if (!d.op || typeof d.v !== 'string') return null;
  if (col.date) return DAY.test(d.v) ? { f: d.f, op: d.op, v: d.v } : null;
  const n = Number(d.v.replace(',', '.'));
  return d.v.trim() && Number.isFinite(n) ? { f: d.f, op: d.op, v: n } : null;
}

const rawCond = (d: Draft) => (d.op === 'yes' || d.op === 'no' ? { f: d.f, op: d.op } : { f: d.f, op: d.op, v: d.v });

/** The row kind of a table of soldiers, when the caller does not say. */
const SOLDIERS: RowSpec = { by: 'person' };

/**
 * The conditions of the whole lines; lines that are not whole are left out.
 * @param row - the rows of the table: a thing (cadre, weapon…) has its own columns
 */
export const toConds = (s: AppState, groups: Draft[][], row: RowSpec = SOLDIERS): Cond[][] =>
  groups
    .map((g) =>
      g.flatMap((d) => {
        const col = colOf(s, { row }, d.f);
        // why kept as typed: a condition on a column that is gone must not leave the table without the user taking it out
        const cond = col ? condOf(col, d) : d.f && d.op ? (rawCond(d) as Cond) : null;
        return cond ? [cond] : [];
      }),
    )
    .filter((g) => g.length);

/** An operator with its word. */
export interface Op {
  id: Cond['op'];
  label: string;
}

const LIMITS: Op[] = [
  { id: 'min', label: 'τουλάχιστον' },
  { id: 'max', label: 'το πολύ' },
];
const DATES: Op[] = [
  { id: 'min', label: 'από' },
  { id: 'max', label: 'ως' },
];
const YES_NO: Op[] = [
  { id: 'yes', label: 'ναι' },
  { id: 'no', label: 'όχι' },
];
const GROUPS: Op[] = [
  { id: 'is', label: 'είναι' },
  { id: 'not', label: 'δεν είναι' },
];

/** The operators a column takes (the engine refuses the others, filter.ts). */
export function opsFor(col: ColDef, kind: FilterKind): Op[] {
  if (kind === 'rows') return LIMITS;
  if (col.val === 'set' || col.yes !== undefined) return YES_NO;
  if (col.date) return [...DATES, ...YES_NO];
  if (col.val === 'num') return LIMITS;
  return col.group || col.split ? GROUPS : YES_NO;
}

/** The columns a line can use: those that tell soldiers apart, or the numbers of a line of the table. */
export function filterCols(s: AppState, def: TableDef, kind: FilterKind, allOffices: boolean): ColDef[] {
  // a thing is judged on the columns of its own record
  if (def.row.by === 'thing') return kind === 'who' ? offered(s, def.row, allOffices) : [];
  if (kind === 'rows') return offered(s, def.row, allOffices).filter((c) => c.val !== 'text');
  return catalogueOf(s).filter(
    (c) => (c.val === 'set' || !!c.per) && !(allOffices && c.local) && colShown(s.settings, c),
  );
}

/** The values of a column that has «είναι»: groups of soldiers, or the texts of the records of a thing. */
export function valuesOf(s: AppState, def: TableDef | undefined, f: string, day: ISODate) {
  if (def?.row.by !== 'thing') return optionsOf(s, f, day);
  return thingOptions(s, def as ThingDef, f, { today: day, now: 0, ...skipKinds(s.settings) });
}

/** The picked soldiers in a filter: the name of one, else «34 άτομα»; never a list of names. */
export function menWords(s: AppState, ids: string[]): string {
  if (ids.length !== 1) return ids.length ? ids.length + ' άτομα' : '';
  const id = Number(ids[0]);
  const man = s.people.find((p) => p.id === id) ?? s.gone?.find((p) => p.id === id);
  return man ? fullName(man) : '1 άτομο';
}

/**
 * «Υπηρεσίες: τουλάχιστον 3».
 * @param day - the day whose groups name the values
 * @param def - the table: needed for the columns of a thing
 */
export function condWords(s: AppState, c: Cond, day: ISODate, def?: TableDef): string {
  const col = colOf(s, { row: def?.row ?? SOLDIERS }, c.f);
  const name = col?.name ?? c.f;
  if (c.op === 'yes' || c.op === 'no') return name + ': ' + (c.op === 'yes' ? 'ναι' : 'όχι');
  if (c.op === 'is' || c.op === 'not') {
    const not = c.op === 'not' ? 'όχι ' : '';
    if (c.f === MAN_COL) return name + ': ' + not + menWords(s, c.v);
    const labels = valuesOf(s, def, c.f, day);
    const words = c.v.map((id) => labels.find((o) => o.id === id)?.label ?? id).join(', ');
    return name + ': ' + not + words;
  }
  const limit = c as Extract<Cond, { op: 'min' | 'max' }>;
  const date = typeof limit.v === 'string';
  const op = (date ? DATES : LIMITS).find((o) => o.id === limit.op)!.label;
  return name + ': ' + op + ' ' + (date ? fmtDate(limit.v as string) : String(limit.v));
}

/** How many conditions the table has. */
export const countConds = (def: TableDef): number =>
  [...(def.who ?? []), ...(def.rows ?? [])].reduce((n, g) => n + g.length, 0);
