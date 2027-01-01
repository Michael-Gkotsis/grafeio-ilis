// Reads a table definition that came from the screen.
//
// Purpose: `readDef` = a checked `TableDef`, or a Greek error. Never throws.
// Does NOT: check that the columns exist (run.ts does, per state).
// Owner layer: core/tableview (pure).
// Why: the main process gets the definition as unknown data.
// Covering test: test/tableview-run.test.ts.
import { readPct } from './percent/read';
import { dayOrd } from '../lib/dates';
import { readCompare } from './compare';
import { readOwn } from './own/read';
import { isOwnId, type OwnCol } from './own/types';
import { readOwnRows } from './ownrow/read';
import { holds } from './own/walk';
import { isOwnKey } from './ownGroups';
import { MAX_RANGE } from './period';
import { readFilters } from './readFilter';
import type { LineGroup, PeriodSpec, RowSpec, TableDef, TableError, ThingKey } from './types';

/** The most columns of one table. */
export const MAX_COLS = 40;

const GROUPS: LineGroup[] = ['room', 'platoon', 'rank', 'esso', 'si', 'eid', 'spec', 'post', 'role'];
/** A `Record`, so a new kind does not compile until it is here. */
const THING_KEYS = Object.keys({
  cadre: 1,
  status: 1,
  seat: 1,
  weapon: 1,
  place: 1,
  wmove: 1,
  out: 1,
  vehicle: 1,
  req: 1,
  smove: 1,
  end: 1,
  note: 1,
  cabs: 1,
  cduty: 1,
  cmeas: 1,
  material: 1,
  aev: 1,
  room: 1,
  bed: 1,
  locker: 1,
} satisfies Record<ThingKey, 1>) as ThingKey[];
const ENDS = ['total', 'mean', 'max', 'min'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const isGroup = (x: unknown): x is LineGroup =>
  GROUPS.includes(x as LineGroup) || (typeof x === 'string' && isOwnKey(x));
const fail = (error: string): TableError => ({ ok: false, error });

function readThing(x: Obj): RowSpec | null {
  const of = THING_KEYS.find((k) => k === x.of);
  if (!of || (x.under !== undefined && typeof x.under !== 'string') || (x.fold !== undefined && x.fold !== true))
    return null;
  if (x.fold && x.under === undefined) return null;
  return {
    by: 'thing',
    of,
    ...(x.under !== undefined ? { under: x.under as string } : {}),
    ...(x.fold ? { fold: true as const } : {}),
  };
}

function readRow(x: unknown): RowSpec | null {
  if (!isObj(x)) return null;
  if (x.by === 'day') return x.step === 'week' || x.step === 'month' ? { by: 'day', step: x.step } : { by: 'day' };
  if (x.by === 'office') return { by: 'office' };
  if (x.by === 'thing') return readThing(x);
  if (x.by === 'group') return isGroup(x.key) ? { by: 'group', key: x.key } : null;
  if (x.by !== 'person') return null;
  return isGroup(x.under) ? { by: 'person', under: x.under } : x.under === undefined ? { by: 'person' } : null;
}

function readPeriod(x: unknown): PeriodSpec | null {
  if (!isObj(x)) return null;
  if (x.k === 'today' || x.k === 'months3' || x.k === 'esso' || x.k === 'year') return { k: x.k };
  if (x.k === 'month') {
    if (x.ym === undefined) return { k: 'month' };
    return typeof x.ym === 'string' && MONTH.test(x.ym) ? { k: 'month', ym: x.ym } : null;
  }
  if (x.k === 'ahead') {
    const n = x.days;
    return Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_RANGE
      ? { k: 'ahead', days: n as number }
      : null;
  }
  if (x.k !== 'range' || typeof x.from !== 'string' || typeof x.to !== 'string') return null;
  if (!DAY.test(x.from) || !DAY.test(x.to)) return null;
  const n = dayOrd(x.to) - dayOrd(x.from) + 1;
  return n >= 1 && n <= MAX_RANGE ? { k: 'range', from: x.from, to: x.to } : null;
}

const readSort = (x: unknown): TableDef['sort'] =>
  isObj(x) && typeof x.col === 'string' && (x.dir === 'up' || x.dir === 'down')
    ? { col: x.col, dir: x.dir }
    : undefined;

/** `sort` and `then` without a column that holds a running sum: its order would depend on itself. */
function ownSorts(x: Obj, own: OwnCol[]): Pick<TableDef, 'sort' | 'then'> {
  const running = new Set(own.filter((c) => holds(c.f, 'run')).map((c) => c.id));
  const keep = (s: TableDef['sort']) => (s && !running.has(s.col) ? s : undefined);
  const sort = keep(readSort(x.sort));
  const then = keep(readSort(x.then));
  return {
    ...(sort ? { sort } : {}),
    ...(then ? { then } : {}),
  };
}

/** A split of a shown column; anything else is left out. */
function readSplit(x: unknown, cols: string[]): TableDef['split'] {
  if (!isObj(x) || typeof x.col !== 'string' || !cols.includes(x.col)) return undefined;
  return x.step === 'day' || x.step === 'week' || x.step === 'month' ? { step: x.step, col: x.col } : undefined;
}

/** Who is counted; only rows of days, groups and offices choose. */
const readCount = (x: unknown, row: RowSpec): TableDef['count'] =>
  (x === 'cadre' || x === 'all') && row.by !== 'person' && row.by !== 'thing' ? x : undefined;

/** The checked definition, or why it cannot be used. */
export function readDef(x: unknown): { ok: true; def: TableDef } | TableError {
  if (!isObj(x) || x.v !== 1) return fail('Ο πίνακας δεν διαβάζεται');
  const row = readRow(x.row);
  if (!row) return fail('Οι γραμμές του πίνακα δεν διαβάζονται');
  const period = readPeriod(x.period);
  if (!period) return fail('Το διάστημα του πίνακα δεν διαβάζεται (ως 366 μέρες)');
  const cols = x.cols;
  if (!Array.isArray(cols) || !cols.every((c) => typeof c === 'string')) return fail('Οι στήλες δεν διαβάζονται');
  if (cols.length > MAX_COLS) return fail('Ο πίνακας έχει πάνω από ' + MAX_COLS + ' στήλες');
  const filters = readFilters(x, row.by);
  if (typeof filters === 'string') return fail(filters);
  const own = readOwn(x.own);
  if (typeof own === 'string') return fail(own);
  const ownRows = readOwnRows(x.ownRows);
  if (typeof ownRows === 'string') return fail(ownRows);
  const conds = [...(filters.who ?? []), ...(filters.rows ?? [])].flat();
  if (conds.some((c) => isOwnId(c.f))) return fail('Μια δική σου στήλη δεν μπαίνει σε φίλτρο');
  const bars = Array.isArray(x.bars) ? x.bars.filter((b): b is string => typeof b === 'string').slice(0, MAX_COLS) : [];
  const ends = Array.isArray(x.ends)
    ? (x.ends.filter((e) => ENDS.includes(e as string)) as TableDef['ends'])
    : undefined;
  const cmp = readCompare(x.cmp, row);
  const split = cmp ? undefined : readSplit(x.split, cols as string[]);
  const pct = readPct(x.pct, cols as string[]);
  const count = readCount(x.count, row);
  return {
    ok: true,
    def: {
      v: 1,
      row,
      cols: cols as string[],
      period,
      ...(count ? { count } : {}),
      ...ownSorts(x, own),
      ...(ends ? { ends } : {}),
      ...(x.turned === true || cmp ? { turned: true } : {}),
      ...(cmp ? { cmp } : {}),
      ...filters,
      ...(own.length ? { own } : {}),
      ...(ownRows.length ? { ownRows } : {}),
      ...(bars.length ? { bars } : {}),
      ...(split ? { split } : {}),
      ...(pct ? { pct } : {}),
    },
  };
}
