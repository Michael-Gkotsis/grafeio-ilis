// One table of another thing (cadre, statuses, seats, weapons, weapon moves, exits, vehicles) of one office.
//
// Purpose: `prepare` (the records that pass the definition), `runThing` (the table), `thingOptions` (the choices of a
//   text column), `checkThing` (the columns and conditions of a definition).
// Does NOT: count anything of a column (one file for each thing) or join offices (merge.ts).
// Owner layer: core/tableview/things (pure).
// Why: filter, group, sort and closing lines are the same for every thing.
// Covering test: test/tableview-things.test.ts.
import type { AppState } from '../../model/state';
import { CADRE_ABS } from '../../model/cadreRecord';
import { collator } from '../../lib/text';
import { defaultEnds, foldColumn, foldRows, sortKeys, sortRows, type SortKey } from '../ends';
import { inBounds } from '../pass';
import { periodOf, type Period } from '../period';
import { exact } from '../ownCol';
import { bucketsOf, type Bucket } from '../time';
import type {
  CellV,
  ColText,
  Cond,
  RowSource,
  RowSources,
  TableAnswer,
  TableDef,
  TableError,
  TableResult,
  TEnd,
  TRow,
  When,
} from '../types';
import { fitsRow, thingCol, thingCount, thingSource } from './catalogue';
import type { Loaded } from './types';

/** A definition whose rows are records of one thing. */
export type ThingDef = TableDef & { row: Extract<TableDef['row'], { by: 'thing' }> };
export const isThingDef = (def: TableDef): def is ThingDef => def.row.by === 'thing';

/** The text of a group of records with no value. */
export const NO_VALUE = 'Χωρίς τιμή';

/** The cadre columns of the κατόψεις: an office with no plan does not list them. */
const PLACE_COLS = ['cadre.bed', 'cadre.locker', 'cadre.livesIn'];

/** A column an office does not have (a built-in kind it hid, no κάτοψη): every value empty. */
const absent = (def: ThingDef, id: string): ColText | undefined =>
  def.row.of === 'cadre' && (PLACE_COLS.includes(id) || CADRE_ABS.some((k) => 'cadre.abs:' + k[0] === id))
    ? {
        id,
        name: id,
        section: 'Απουσίες',
        shape: 'fact',
        val: 'num',
        means: '',
        how: '',
        page: { none: '' },
        clock: false,
        dec: 0,
        total: 'count',
        rows: ['thing'],
        of: 'cadre',
        steps: true,
      }
    : undefined;

/** The column `id` for this table, or why it cannot be used. */
export function colFor(s: AppState, def: ThingDef, id: string): ColText | string {
  const col = thingCol(s, id) ?? absent(def, id);
  if (!col) return 'Η στήλη «' + id + '» δεν ταιριάζει σε αυτές τις γραμμές';
  return fitsRow(col, def.row) ? col : 'Η στήλη «' + col.name + '» δεν ταιριάζει σε αυτές τις γραμμές';
}

function condError(col: ColText, c: Cond): string | null {
  const ok =
    c.op === 'min' || c.op === 'max'
      ? typeof c.v === 'string'
        ? !!col.date
        : col.val === 'num'
      : c.op === 'yes' || c.op === 'no' || !!col.split;
  return ok ? null : 'Το φίλτρο δεν ταιριάζει στη στήλη «' + col.name + '»';
}

/** The columns of the table, or the first Greek error of its columns, conditions and group column. */
export function checkThing(s: AppState, def: ThingDef): { ok: true; cols: ColText[] } | TableError {
  const fail = (error: string): TableError => ({ ok: false, error });
  const cols: ColText[] = [];
  for (const id of def.cols) {
    const col = colFor(s, def, id);
    if (typeof col === 'string') return fail(col);
    cols.push(col);
  }
  for (const c of (def.who || []).flat()) {
    const col = colFor(s, def, c.f);
    if (typeof col === 'string') return fail(col);
    const error = condError(col, c);
    if (error) return fail(error);
  }
  const under = def.row.under;
  if (under !== undefined) {
    const col = colFor(s, def, under);
    if (typeof col === 'string') return fail(col);
    if (!col.split) return fail('Η στήλη «' + col.name + '» δεν κάνει ομάδες');
  }
  return { ok: true, cols };
}

const holds = (v: CellV, col: ColText, c: Cond): boolean => {
  if (c.op === 'is' || c.op === 'not') return c.v.includes(v === null ? '' : String(v)) === (c.op === 'is');
  if (c.op === 'min' || c.op === 'max') return inBounds(v, c.op, c.v);
  if (col.val === 'set') return c.op === 'yes' ? v === 1 : v === 0;
  return (v !== null) === (c.op === 'yes');
};

export const groupKey = (v: CellV): string => 'g:' + (v === null ? '' : String(v));
const groupName = (v: CellV): string => (v === null ? NO_VALUE : String(v));

/** The records that pass the definition, in their groups. */
export interface Prepared {
  ok: true;
  s: AppState;
  cols: ColText[];
  period: Period;
  data: Loaded;
  /** Records that pass `who` (before `hide`). */
  passed: number[];
  /** Records that stay, without the hidden ones. */
  stay: number[];
  /** The group (the value of `under`) of each record that stays. */
  groups: Map<string, { value: CellV; items: number[] }>;
  hidden: number;
}

/** The records of the definition: judged by `who`, `hide` and `under`. */
export function prepare(s: AppState, def: ThingDef, when: When): Prepared | TableError {
  const checked = checkThing(s, def);
  if (!checked.ok) return checked;
  const period = periodOf(s, def, when);
  if (!period.ok) return period;
  const data = thingSource(def.row.of).load({ s, when, from: period.from, to: period.to, ref: period.ref });
  const who = (def.who || []).map((g) => g.map((c) => ({ c, col: colFor(s, def, c.f) as ColText })));
  const passed = data.recs.flatMap((_, at) =>
    !who.length || who.some((g) => g.every((t) => holds(data.cell(at, t.c.f), t.col, t.c))) ? [at] : [],
  );
  const hidden = new Set(def.hide);
  const under = def.row.under;
  const groups = new Map<string, { value: CellV; items: number[] }>();
  let hiddenRows = 0;
  let stay: number[] = [];
  for (const at of passed) {
    // in «Μόνο οι ομάδες» a hidden key is a group, not a record
    if (!def.row.fold && hidden.has(data.recs[at].key)) {
      hiddenRows++;
      continue;
    }
    stay.push(at);
    if (!under) continue;
    const value = data.cell(at, under);
    const key = groupKey(value);
    const g = groups.get(key);
    if (g) g.items.push(at);
    else groups.set(key, { value, items: [at] });
  }
  if (def.row.fold) {
    const gone = [...groups.keys()].filter((key) => hidden.has(key));
    const left = new Set(gone.flatMap((key) => groups.get(key)!.items));
    gone.map((key) => groups.delete(key));
    stay = stay.filter((at) => !left.has(at));
    hiddenRows += gone.length;
  }
  return { ok: true, s, cols: checked.cols, period, data, passed, stay, groups, hidden: hiddenRows };
}

/** The numerators and denominators of a percentage column over some records. */
const sums = (p: Prepared, col: ColText, items: number[]): [number, number] =>
  items.reduce<[number, number]>(
    (t, at) => {
      const part = p.data.parts?.(at, col.id);
      return part ? [t[0] + part[0], t[1] + part[1]] : t;
    },
    [0, 0],
  );

/** The sum of a column over some records (a percentage from the sums); null for a column that is not added. */
const total = (p: Prepared, col: ColText, items: number[]): CellV => {
  if (col.total === 'ratio') {
    const [n, d] = sums(p, col, items);
    return d ? n / d : null;
  }
  if (col.total !== 'count') return null;
  // a sum of an own number with nobody who has one is «—», not 0
  if (col.ownSum && items.every((at) => p.data.cell(at, col.id) === null)) return null;
  const sum = items.reduce((t, at) => t + Number(p.data.cell(at, col.id) ?? 0), 0);
  return col.ownSum ? exact(sum) : sum;
};

/** What «Όλη η Μονάδα» and own rows need to make a percentage again. */
const ratiosOf = (p: Prepared, items: number[]): Pick<TableAnswer, 'ratios'> => {
  const cols = p.cols.filter((c) => c.total === 'ratio');
  return cols.length ? { ratios: Object.fromEntries(cols.map((c) => [c.id, sums(p, c, items)])) } : {};
};

const itemRow = (p: Prepared, at: number): TRow => {
  const r = p.data.recs[at];
  return {
    key: r.key,
    label: r.label,
    kind: 'row',
    cells: p.cols.map((c) => p.data.cell(at, c.id)),
    ...(r.pid !== undefined ? { pid: r.pid } : {}),
    ...(r.cid !== undefined ? { cid: r.cid } : {}),
    ...(r.extra ? { extra: r.extra } : {}),
  };
};

const byName = (a: { value: CellV }, b: { value: CellV }): number =>
  a.value === null || b.value === null
    ? Number(a.value === null) - Number(b.value === null)
    : collator.compare(String(a.value), String(b.value));

const groupLine = (p: Prepared, kind: 'row' | 'group', value: CellV, items: number[]): TRow => ({
  key: groupKey(value),
  label: groupName(value),
  kind,
  n: items.length,
  cells: p.cols.map((c) => total(p, c, items)),
});

function linesOf(p: Prepared, def: ThingDef, keys: SortKey[]): TRow[] {
  if (!def.row.under)
    return sortRows(
      p.stay.map((at) => itemRow(p, at)),
      keys,
    );
  const groups = [...p.groups.values()].sort(byName);
  if (def.row.fold)
    return sortRows(
      groups.map((g) => groupLine(p, 'row', g.value, g.items)),
      keys,
    );
  return groups.flatMap((g) => [
    groupLine(p, 'group', g.value, g.items),
    ...sortRows(
      g.items.map((at) => itemRow(p, at)),
      keys,
    ),
  ]);
}

const narrowed = (def: TableDef): boolean => !!(def.who?.length || def.hide);

function closingLines(p: Prepared, def: ThingDef, rows: TRow[]): TEnd[] {
  const folded = foldRows(
    rows.filter((r) => r.kind === 'row'),
    false,
  );
  return defaultEnds(def).map((key): TEnd => {
    // «Σύνολο» always says how many records
    const real = p.stay.filter((at) => !p.data.recs[at].extra).length;
    const label = key === 'total' ? 'Σύνολο ' + thingCount(def.row.of, real) : folded.label(key);
    const cells =
      key === 'total'
        ? p.cols.map((c) => total(p, c, p.stay))
        : p.cols.map((_, i) =>
            foldColumn(
              folded.rows.map((r) => r.cells[i]),
              key,
            ),
          );
    return { key, label, cells };
  });
}

/** Every record and group line that passes `who`, before `hide`: what own rows are made from. */
function thingSources(p: Prepared, def: ThingDef): RowSources {
  const source = ({ key, label, cells }: TRow, items: number[]): RowSource => ({
    key,
    label,
    cells,
    ...ratiosOf(p, items),
  });
  const under = def.row.under;
  const groups = new Map<string, { value: CellV; items: number[] }>();
  for (const at of under ? p.passed : []) {
    const value = p.data.cell(at, under!);
    const g = groups.get(groupKey(value));
    if (g) g.items.push(at);
    else groups.set(groupKey(value), { value, items: [at] });
  }
  const lines = [...groups.values()].map((g) => source(groupLine(p, 'group', g.value, g.items), g.items));
  if (def.row.fold) return { rows: lines };
  const rows = [...p.passed.map((at) => source(itemRow(p, at), [at])), ...lines];
  const all = () => ({ ...source(groupLine(p, 'group', null, p.passed), p.passed), label: 'Όλα' });
  return { rows, ...(under ? {} : { all: all() }) };
}

/** The same records and groups with the columns of `def.per` counted over the days of one step. */
function stepOf(p: Prepared, def: ThingDef, when: When, cols: ColText[], b: Bucket): Prepared {
  // the reference day stays: the same people are in every step and in the whole period
  const data = thingSource(def.row.of).load({ s: p.s, when, from: b.from, to: b.to, ref: p.period.ref });
  const at = new Map(data.recs.map((r, i) => [r.key, i]));
  const cell = (i: number, id: string): CellV => {
    const j = at.get(p.data.recs[i].key);
    return j === undefined ? 0 : data.cell(j, id);
  };
  return { ...p, cols, data: { recs: p.data.recs, cell, list: () => null } };
}

/** One table for each step of the period, with the lines of the whole table. */
function thingBuckets(p: Prepared, def: ThingDef, when: When): TableAnswer[] {
  const per = def.per!;
  const cols = per.cols.map((id) => colFor(p.s, def, id) as ColText);
  const asked: ThingDef = { ...def, cols: per.cols, ends: per.ends };
  return bucketsOf(p.period.from, p.period.to, per.step).map((b) => {
    const step = stepOf(p, def, when, cols, b);
    const rows = linesOf(step, asked, []);
    return {
      ok: true,
      from: b.from,
      to: b.to,
      ref: p.period.ref,
      rows,
      ends: closingLines(step, asked, rows),
      ages: [],
      ...(def.ownRows ? { sources: thingSources(step, asked) } : {}),
    };
  });
}

/** Answers a definition whose rows are records of one thing. */
export function runThing(s: AppState, def: ThingDef, when: When): TableResult {
  const p = prepare(s, def, when);
  if (!p.ok) return p;
  const rows = linesOf(p, def, sortKeys(def));
  return {
    ok: true,
    from: p.period.from,
    to: p.period.to,
    ref: p.period.ref,
    rows,
    ends: closingLines(p, def, rows),
    ages: [],
    ...ratiosOf(p, p.stay),
    ...(narrowed(def) ? { shown: { n: p.stay.length, of: p.data.recs.length, hidden: p.hidden } } : {}),
    ...(def.ownRows ? { sources: thingSources(p, def) } : {}),
    ...(def.per ? { buckets: thingBuckets(p, def, when) } : {}),
  };
}

/** The choices of a text column of a thing: its values over the records of the period, with how many have each. */
export function thingOptions(s: AppState, def: ThingDef, colId: string, when: When) {
  const col = colFor(s, def, colId);
  if (typeof col === 'string' || !col.split) return [];
  const period = periodOf(s, def, when);
  if (!period.ok) return [];
  const data = thingSource(def.row.of).load({ s, when, from: period.from, to: period.to, ref: period.ref });
  const count = new Map<string, number>();
  for (let at = 0; at < data.recs.length; at++) {
    // hot path: one count for each record, when the list of values opens
    const v = data.cell(at, colId);
    const id = v === null ? '' : String(v);
    count.set(id, (count.get(id) ?? 0) + 1);
  }
  return [...count]
    .sort((a, b) => byName({ value: a[0] || null }, { value: b[0] || null }))
    .map(([id, n]) => ({ id, label: id || NO_VALUE, n }));
}
