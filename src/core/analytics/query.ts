// The query engine: rows of a source → filters → groups → a measure in each cell → totals.
//
// Purpose: `runQuery(state, query)`: «count / sum / … WHAT, split BY one or two things, WITH these filters, OVER this
//   time range», for the data of ONE `AppState` (the own office, or the joined state of «Όλη η Μονάδα» where the
//   `office` field is the office name).
// Does NOT: read a file, call main, draw a screen, or keep a result. Nothing calls it yet but tests (L25.4 is the screen).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the screen and «Πίνακας από ανάλυση» of Έντυπα need the same numbers, and a number must lead back to its
//   people: every cell keeps the ids of its rows (`ids`) and the people behind them (`who`) for the drill.
//   A key of the question (field, dim, measure) is checked against the fields of the source before it reads a row;
//   no user text becomes code, a property name that is not a field, or a RegExp.
// Covering tests: test/analytics-query.test.ts, test/analytics-property.test.ts, test/analytics-perf.test.ts.
import { daysBetween } from '../lib/dates';
import type { AppState } from '../model/state';
import type { RoomsIn } from '../model/roomNames';
import { compileFilter } from './filters';
import { byOrder, EMPTY_KEY, groupOf, type Group } from './group';
import { formulaEarly } from './formulaCheck';
import { cached, runFormula, type Provider } from './formulaRun';
import { baseOf, checkMeasure, evalBase, round1 } from './measures';
import { applyOwn, checkOwn, ownDefs } from './ownFields';
import { looseOwnDef, withOwnPerson } from './personOwn';
import { SOURCES, fieldIn } from './sources';
import { makeCtx } from './srcCommon';
import {
  SOURCE_IDS,
  type DateBy,
  type FactRow,
  type FieldDef,
  type Key,
  type Measure,
  type Query,
  type Result,
  type Table,
  valOf,
} from './types';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const BYS: DateBy[] = ['day', 'week', 'month', 'weekday'];
/** The most days a range can have (3 years). */
export const MAX_DAYS = 1100;
const fail = (error: string): Result => ({ ok: false, error });
const ALL: Key = { key: EMPTY_KEY, label: 'Σύνολο' };
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

interface Plan {
  dims: { def: FieldDef; by: DateBy }[];
  rows: FactRow[];
}
type Find = (key: string) => FieldDef | undefined;
interface Parts {
  dims: Plan['dims'];
  tests: { key: string; test: (v: FactRow['v'][string] | undefined) => boolean }[];
}
/** Checks the dims, the filters and the measure against the fields found by `find`; gives them compiled or the error. */
function checkParts(q: Query, find: Find): Parts | string {
  const src = SOURCES[q.source];
  const dims: Plan['dims'] = [];
  for (const d of q.by || []) {
    const def = find(d.field);
    if (!def) return 'Άγνωστο πεδίο «' + String(d.field) + '» στην πηγή «' + src.label + '».';
    if (def.type === 'num') return 'Το πεδίο «' + def.label + '» είναι αριθμός: δεν μπορεί να είναι ομάδα.';
    if (d.by !== undefined && (def.type !== 'date' || !BYS.includes(d.by)))
      return 'Λάθος «by» στο πεδίο «' + def.label + '».';
    dims.push({ def, by: d.by ?? 'day' });
  }
  const bad = checkMeasure(q.measure, find);
  if (bad) return bad;
  const tests: Parts['tests'] = [];
  for (const f of q.filters || []) {
    const def = find(f.field);
    if (!def) return 'Άγνωστο πεδίο «' + String(f.field) + '» στο φίλτρο.';
    const c = compileFilter(f, def);
    if (!c.ok) return c.error;
    tests.push({ key: def.key, test: c.test });
  }
  return { dims, tests };
}
/** Checks the dims, the filters and the measure against the fields; gives the filtered rows or the error. */
function plan(q: Query, all: FactRow[], extra: FieldDef[] | undefined): Plan | string {
  const src = SOURCES[q.source];
  const parts = checkParts(q, (key) => (typeof key === 'string' ? fieldIn(src, key, extra) : undefined));
  if (typeof parts === 'string') return parts;
  const { dims, tests } = parts;
  const rows = tests.length ? all.filter((r) => tests.every((t) => t.test(valOf(r, t.key)))) : all;
  return { dims, rows };
}
const keyOf = (r: FactRow, d: Plan['dims'][number] | undefined, st?: RoomsIn): Group =>
  d ? groupOf(d.def, d.by, valOf(r, d.def.key), st) : { key: EMPTY_KEY, label: ALL.label, sort: null };

/** The rows of each cell: `grid[i][j]`, with the sorted keys of rows and columns. */
function gridOf(rows: FactRow[], dims: Plan['dims'], st?: RoomsIn): { rk: Group[]; ck: Group[]; grid: FactRow[][][] } {
  const rm = new Map<string, Group>();
  const cm = new Map<string, Group>();
  const at = new Map<string, FactRow[]>();
  for (const r of rows) {
    const a = keyOf(r, dims[0], st);
    const b = keyOf(r, dims[1], st);
    if (!rm.has(a.key)) rm.set(a.key, a);
    if (!cm.has(b.key)) cm.set(b.key, b);
    const k = a.key + '\u0000' + b.key;
    const cell = at.get(k);
    if (cell) cell.push(r);
    else at.set(k, [r]);
  }
  const all: Group = { key: EMPTY_KEY, label: ALL.label, sort: null };
  const rk = dims[0] ? [...rm.values()].sort(byOrder) : [all];
  const ck = dims[1] ? [...cm.values()].sort(byOrder) : [all];
  const grid = rk.map((a) => ck.map((b) => at.get(a.key + '\u0000' + b.key) || []));
  return { rk, ck, grid };
}
const idsOf = (rows: FactRow[]): string[] => rows.map((r) => r.id);
const whoOfRows = (rows: FactRow[]): string[] => {
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.who) seen.add(r.who);
    for (const m of r.members || []) seen.add(m);
  }
  return [...seen];
};
/** The cells, their totals, from the rows of every cell; `m` is the whole measure. */
function figures(m: Measure, grid: FactRow[][][]): Pick<Table, 'cells' | 'rowTotals' | 'colTotals' | 'total'> {
  const base = baseOf(m);
  const val = (rows: FactRow[]) => evalBase(base, rows);
  const b = grid.map((row) => row.map(val));
  const rowRows = grid.map((row) => row.flat());
  const colRows = (grid[0] || []).map((_, j) => grid.flatMap((row) => row[j]));
  const rt = rowRows.map(val);
  const ct = colRows.map(val);
  const t = val(rowRows.flat());
  const pct = (x: number, of: number) => (of ? round1((x / of) * 100) : 0);
  switch (m.kind) {
    case 'shareRow':
      return {
        cells: b.map((row, i) => row.map((x) => pct(x, rt[i]))),
        rowTotals: rt.map((x) => (x ? 100 : 0)),
        colTotals: ct.map((x) => pct(x, t)),
        total: t ? 100 : 0,
      };
    case 'shareCol':
      return {
        cells: b.map((row) => row.map((x, j) => pct(x, ct[j]))),
        rowTotals: rt.map((x) => pct(x, t)),
        colTotals: ct.map((x) => (x ? 100 : 0)),
        total: t ? 100 : 0,
      };
    case 'shareTotal':
      return {
        cells: b.map((row) => row.map((x) => pct(x, t))),
        rowTotals: rt.map((x) => pct(x, t)),
        colTotals: ct.map((x) => pct(x, t)),
        total: t ? 100 : 0,
      };
    case 'diffMean': {
      const d = (x: number, mu: number) => Math.round((x - mu) * 100) / 100;
      const mu = mean(b.flat());
      return {
        cells: b.map((row) => row.map((x) => d(x, mu))),
        rowTotals: rt.map((x) => d(x, mean(rt))),
        colTotals: ct.map((x) => d(x, mean(ct))),
        total: 0,
      };
    }
    default:
      return { cells: b, rowTotals: rt, colTotals: ct, total: t };
  }
}
const rangeError = (q: Query): string | null =>
  !q.range || !ISO.test(q.range.from) || !ISO.test(q.range.to)
    ? 'Το διάστημα θέλει δύο ημερομηνίες.'
    : q.range.to < q.range.from
      ? 'Η αρχή του διαστήματος είναι μετά το τέλος.'
      : daysBetween(q.range.from, q.range.to) > MAX_DAYS
        ? 'Το διάστημα μπορεί να έχει ως ' + MAX_DAYS + ' μέρες.'
        : null;
/**
 * Answers question `q` over `state`. The table has one row per group of `by[0]` and one column per group of `by[1]`
 * (with no dim: one cell «Σύνολο»); `cells[i][j]` is the measure of the rows of that cell (0 when it has none),
 * `ids[i][j]` the ids of those rows and `who[i][j]` the people behind them. The totals measure ALL the rows of the
 * row, the column, the table (so the total of a mean is the mean of the rows, not the sum of the means).
 * `{ ok: false, error }` for an unknown source, a key that is not a field of the source, a filter or measure of
 * the wrong type, a bad range, or a source that needs more (see `Source.check`). The range is the days of the
 * question: a status counts when it touches them, a day source has a row for each of them.
 * @see test/analytics-query.test.ts
 */
export function runQuery(state: AppState, q: Query): Result {
  const err = early(q);
  if (err) return fail(err);
  const c = makeCtx(state, q.range);
  return answer(
    q,
    cached((source, sq) => withOwnPerson(state, SOURCES[source].fields, SOURCES[source].build(c, sq))),
    state.settings,
  );
}
/**
 * The table of a question from a provider of rows: a formula over the rows of each leaf's source, else the rows of the
 * question's source with the own fields added. Shared by `runQuery`, `runQueryEach` and the main process (a question
 * that has passed `early`).
 * @param provider the rows of a source for a question; every source is asked once per distinct `buildKey` if wrapped in `cached`
 */
export function answer(q: Query, provider: Provider, st?: RoomsIn): Result {
  if (q.measure.kind === 'formula') return runFormula(q, provider, st);
  const built = applyOwn(q, provider(q.source, q), provider);
  if (typeof built === 'string') return fail(built);
  return tableOf(q, built.rows, built.extra, st);
}
/** The checks of a question that need no rows (range, source, number of groups, `Source.check`); the Greek error or null. */
export function early(q: Query): string | null {
  const err = rangeError(q);
  if (err) return err;
  if (!(SOURCE_IDS as readonly string[]).includes(q.source)) return 'Άγνωστη πηγή «' + String(q.source) + '».';
  if ((q.by || []).length > 2) return 'Το πολύ δύο ομάδες.';
  if (q.measure.kind === 'formula') return formulaEarly(q);
  return checkOwn(q) ?? SOURCES[q.source].check?.(q) ?? null;
}
/**
 * The table of question `q` from the built rows: filters, groups, measure, totals. Shared by `runQuery` and `runQueryEach`.
 * @param st the room names of the office (`settings`); none = the default room words («Θ7»), as in «Όλη η Μονάδα», where each office has its own names
 */
export function tableOf(q: Query, rows: FactRow[], extra: FieldDef[] | undefined, st?: RoomsIn): Result {
  const p = plan(q, rows, extra);
  if (typeof p === 'string') return fail(p);
  const { rk, ck, grid } = gridOf(p.rows, p.dims, st);
  const f = figures(q.measure, grid);
  return {
    ok: true,
    rows: rk.map(({ key, label }) => ({ key, label })),
    cols: ck.map(({ key, label }) => ({ key, label })),
    ...f,
    ids: grid.map((row) => row.map(idsOf)),
    who: grid.map((row) => row.map(whoOfRows)),
    missing: [],
  };
}

/** The ΗΚΑΙ source makes its «cell:…» number fields from the data; a check with no rows accepts them as numbers. */
const CELL_KEY = /^cell:/;
/**
 * The checks of `runQuery` that need no rows: range, source, number of groups, and every key against the fields of the
 * source. Returns the Greek error, or null when the question is fine. A `cell:…` field of the ΗΚΑΙ source is accepted
 * as a number (it exists only when the data has that line); `runQuery` still checks it on the rows.
 * @see test/analytics-read-query.test.ts
 */
export function checkQuery(q: Query): string | null {
  const err = rangeError(q);
  if (err) return err;
  if (!(SOURCE_IDS as readonly string[]).includes(q.source)) return 'Άγνωστη πηγή «' + String(q.source) + '».';
  if ((q.by || []).length > 2) return 'Το πολύ δύο ομάδες.';
  if (q.measure.kind === 'formula') return formulaEarly(q);
  const src = SOURCES[q.source];
  const early = checkOwn(q) ?? src.check?.(q);
  if (early) return early;
  const own = ownDefs(q.own);
  const parts = checkParts(q, (key) => {
    if (typeof key !== 'string') return undefined;
    const def = fieldIn(src, key, own);
    return def || (q.source === 'hkai' && CELL_KEY.test(key) ? { key, label: key, type: 'num' as const } : looseOwnDef(q, key));
  });
  return typeof parts === 'string' ? parts : null;
}
