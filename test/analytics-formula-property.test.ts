// L25.11: random formulas against a slow plain evaluator.
//
// Purpose: for seeded random states and random trees (leaves of people, duties and statuses, numbers, `days`, `avg`, all six
//   operations), the cells, row totals, column total, grand total and the «no value» mask of the engine equal what a plain
//   recursive evaluation says from the same rows grouped by room. The rows come from the sources; the grouping, the
//   measures and the calculation are written again here, straight from the rows.
// Does NOT: the examples with exact numbers (analytics-formula.test.ts) or the time (analytics-formula-perf.test.ts).
// Why: the engine evaluates a tree at four kinds of place at once; a plain loop per place cannot share its bugs.
import { describe, expect, it } from 'vitest';
import { readTerm } from '../src/core/analytics/formulaShape';
import { runQuery } from '../src/core/analytics/query';
import { SOURCES } from '../src/core/analytics/sources';
import { makeCtx } from '../src/core/analytics/srcCommon';
import { valOf, type FactRow, type Query, type SourceId, type Term } from '../src/core/analytics/types';
import { addDays } from '../src/core/lib/dates';
import { postsOf } from '../src/core/duty/posts';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Status, TypeKey } from '../src/core/model/status';
import type { Person } from '../src/core/model/person';

const R = { from: '2026-12-01', to: '2026-12-14' };
/** A small seeded random generator (mulberry32). */
const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
type Rnd = () => number;
const pick = <T>(r: Rnd, l: T[]): T => l[Math.floor(r() * l.length)];
const int = (r: Rnd, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const SI = ['Ι1', 'Ι3 ΧΩΡΙΣ ΟΠΛΟ', 'Ι4'];
const RANKS = ['ΣΤΡ', 'ΔΝΕΑΣ', 'ΛΧΙΑΣ'];
const TYPES_USED: TypeKey[] = ['LEAVE', 'EY', 'PUN', 'OUT', 'DN', 'NOS', 'SICK', 'EA'];

function randomState(r: Rnd): AppState {
  const s = emptyState();
  const n = int(r, 3, 14);
  s.people = Array.from(
    { length: n },
    (_, i): Person => ({
      id: i + 1,
      rank: pick(r, RANKS),
      spec: '',
      last: 'Α' + i,
      first: 'Β',
      father: 'Γ',
      asm: String(1000 + i),
      phone: '',
      room: r() < 0.15 ? null : int(r, 1, 4),
      si: pick(r, SI),
      post: null,
      role: null,
      essos: '',
      attached: false,
      active: r() < 0.85,
      notes: '',
      ...(r() < 0.3 ? { outOn: addDays(R.from, int(r, -3, 10)) } : {}),
      ...(r() < 0.2 ? { inOn: addDays(R.from, int(r, -5, 20)) } : {}),
    }),
  );
  s.statuses = Array.from({ length: int(r, 0, 25) }, (_, i): Status => {
    const from = addDays(R.from, int(r, -12, 18));
    const open = r() < 0.1;
    return {
      id: 's' + i,
      pid: int(r, 1, n + 1), // sometimes nobody
      type: pick(r, TYPES_USED),
      from,
      to: open ? from : addDays(from, int(r, 0, 9)),
      ...(open ? { open: true } : {}),
    };
  });
  const seats = postsOf(s.settings).map((p) => p.k);
  for (let d = 0; d < 14; d++) {
    const day = addDays(R.from, d);
    const g: Record<string, number> = {};
    for (const k of seats) if (r() < 0.4) g[k] = int(r, 1, n);
    if (Object.keys(g).length) s.guards[day] = g;
  }
  return s;
}

/** The leaves the trees are made of: the term, its source and the plain value of a list of rows (null = no value). */
interface LeafSpec {
  term: Term;
  source: SourceId;
  keep: (r: FactRow) => boolean;
  value: (rows: FactRow[]) => number | null;
}
const days = (rows: FactRow[]): number[] => rows.map((r) => Number(r.v.days));
const sumOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const SPECS: LeafSpec[] = [
  {
    term: { t: 'leaf', source: 'people', measure: { kind: 'count' } },
    source: 'people',
    keep: () => true,
    value: (r) => r.length,
  },
  {
    term: {
      t: 'leaf',
      source: 'duties',
      measure: { kind: 'count' },
      only: [{ op: 'is', field: 'filled', value: true }],
    },
    source: 'duties',
    keep: (r) => r.v.filled === true,
    value: (r) => r.length,
  },
  {
    term: { t: 'leaf', source: 'status', measure: { kind: 'count' } },
    source: 'status',
    keep: () => true,
    value: (r) => r.length,
  },
  {
    term: { t: 'leaf', source: 'status', measure: { kind: 'sum', field: 'days' } },
    source: 'status',
    keep: () => true,
    value: (r) => sumOf(days(r)),
  },
  {
    term: { t: 'leaf', source: 'status', measure: { kind: 'mean', field: 'days' } },
    source: 'status',
    keep: () => true,
    value: (r) => (r.length ? sumOf(days(r)) / r.length : null),
  },
  {
    term: {
      t: 'leaf',
      source: 'status',
      measure: { kind: 'max', field: 'days' },
      only: [{ op: 'is', field: 'away', value: true }],
    },
    source: 'status',
    keep: (r) => r.v.away === true,
    value: (r) => (r.length ? Math.max(...days(r)) : null),
  },
];
const OPS = ['plus', 'minus', 'times', 'div', 'pctOf', 'diffFrom'] as const;
const NDAYS = 14;
function tree(r: Rnd, depth: number): Term {
  const x = r();
  if (depth <= 0 || x < 0.35) return pick(r, SPECS).term;
  if (x < 0.45) return { t: 'num', v: pick(r, [0, 1, 2, 7, 10, -3]) };
  if (x < 0.5) return { t: 'days' };
  if (x < 0.62) return { t: 'avg', of: tree(r, depth - 1) };
  return { t: 'op', op: pick(r, [...OPS]), a: tree(r, depth - 1), b: tree(r, depth - 1) };
}
const leavesIn = (t: Term): Term[] =>
  t.t === 'leaf' ? [t] : t.t === 'avg' ? leavesIn(t.of) : t.t === 'op' ? [...leavesIn(t.a), ...leavesIn(t.b)] : [];
const roomKey = (r: FactRow): string => String(valOf(r, 'room') ?? '');

type Pos = { kind: 'cell' | 'row'; i: number } | { kind: 'col' | 'total' };
type ByRoom = Map<LeafSpec, Map<string, FactRow[]>>;
/** The plain evaluation of a tree at a place; `by` = the kept rows of each spec, by room. */
function evalPlain(t: Term, pos: Pos, by: ByRoom, rooms: string[]): number | null {
  const ev = (x: Term, p: Pos) => evalPlain(x, p, by, rooms);
  switch (t.t) {
    case 'num':
      return t.v;
    case 'days':
      return NDAYS;
    case 'leaf': {
      const spec = SPECS.find((s) => s.term === t) as LeafSpec;
      const m = by.get(spec) as Map<string, FactRow[]>;
      const rows = 'i' in pos ? m.get(rooms[pos.i]) || [] : [...m.values()].flat();
      return spec.value(rows);
    }
    case 'avg': {
      // a cell and the column total: the mean of the cells; a row total and the table total: the mean of the row totals
      const own = pos.kind === 'row' || pos.kind === 'total';
      const xs = rooms.map((_, k) => ev(t.of, { kind: own ? 'row' : 'cell', i: k }));
      const ys = xs.filter((v): v is number => v !== null);
      return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : null;
    }
    case 'op': {
      const a = ev(t.a, pos);
      const b = ev(t.b, pos);
      if (a === null || b === null) return null;
      const v = { plus: a + b, minus: a - b, diffFrom: a - b, times: a * b, div: a / b, pctOf: (a / b) * 100 }[t.op];
      return Number.isFinite(v) ? v : null;
    }
  }
}
const finish = (t: Term, v: number | null): number | null =>
  v === null ? null : t.t === 'op' && t.op === 'pctOf' ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;
/** Equal up to the last rounded digit (a sum made in another order may land on the other side of a .005). */
const near = (a: number | null, b: number | null, k: number) =>
  a === null || b === null ? a === b : Math.abs(a - b) <= k * 1.01;

describe('seeded random formulas: the engine equals a plain evaluation', () => {
  it('cells, totals and the none mask, by room', () => {
    let checked = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const r = rng(seed * 7 + 1);
      const s = randomState(r);
      const expr = tree(r, 3);
      const specs = leavesIn(expr).map((l) => SPECS.find((x) => x.term === l) as LeafSpec);
      if (!specs.length || !readTerm(expr)) continue; // no source, or over the limits of a formula: refused by the reader
      const ctx = makeCtx(s, R);
      const by: ByRoom = new Map();
      for (const spec of specs) {
        const m = new Map<string, FactRow[]>();
        const q: Query = { source: spec.source, range: R, measure: { kind: 'count' } };
        for (const row of SOURCES[spec.source].build(ctx, q).rows)
          if (spec.keep(row)) m.set(roomKey(row), [...(m.get(roomKey(row)) || []), row]);
        by.set(spec, m);
      }
      const rooms = [...new Set(specs.flatMap((sp) => [...(by.get(sp) as Map<string, FactRow[]>).keys()]))].sort(
        (a, b) => (a === '' ? 1 : b === '' ? -1 : Number(a) - Number(b)),
      );
      const got = runQuery(s, {
        source: 'people',
        range: R,
        by: [{ field: 'room' }],
        measure: { kind: 'formula', expr },
      });
      if (!got.ok) throw new Error('seed ' + seed + ': ' + got.error);
      expect(
        got.rows.map((k) => k.key),
        'seed ' + seed,
      ).toEqual(rooms);
      const want = (p: Pos) => finish(expr, evalPlain(expr, p, by, rooms));
      const k = expr.t === 'op' && expr.op === 'pctOf' ? 0.1 : 0.01;
      const at = (n: number | null, none: boolean | undefined) => (none ? null : n);
      for (const [i] of rooms.entries()) {
        const msg = 'seed ' + seed + ' room ' + rooms[i];
        expect(near(at(got.cells[i][0], got.none?.cells[i][0]), want({ kind: 'cell', i }), k), msg + ' cell').toBe(
          true,
        );
        expect(near(at(got.rowTotals[i], got.none?.rowTotals[i]), want({ kind: 'row', i }), k), msg + ' row').toBe(
          true,
        );
      }
      if (rooms.length) {
        expect(
          near(at(got.colTotals[0], got.none?.colTotals[0]), want({ kind: 'col' }), k),
          'seed ' + seed + ' col',
        ).toBe(true);
        expect(near(at(got.total, got.none?.total), want({ kind: 'total' }), k), 'seed ' + seed + ' total').toBe(true);
      }
      checked += 1;
    }
    expect(checked).toBeGreaterThan(200);
  });
});
