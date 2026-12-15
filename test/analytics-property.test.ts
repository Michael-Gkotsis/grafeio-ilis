// L25.2: 500 seeds of random states and questions: the engine equals a plain count written by hand in the test.
//
// Purpose: for soldiers, statuses and duties, the count of every cell is the same as filter + group written plainly
//   (no engine code); the cells add up to the total; every row of every source has only fields that the source lists.
// Does NOT: the examples with exact numbers (analytics-query.test.ts) or the time (analytics-perf.test.ts).
// Why: the engine groups, orders and totals in one pass; a plain loop is the check that cannot share its bugs.
import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import { SOURCES, fieldIn } from '../src/core/analytics/sources';
import { makeCtx } from '../src/core/analytics/srcCommon';
import { SOURCE_IDS, type Table } from '../src/core/analytics/types';
import { addDays, daysBetween } from '../src/core/lib/dates';
import { postsOf, postsOn } from '../src/core/duty/posts';
import { emptyState, type AppState } from '../src/core/model/state';
import { TYPES, type Status, type TypeKey } from '../src/core/model/status';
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
const inStrength = (p: Person) => (p.active || (!!p.outOn && p.outOn >= R.from)) && (!p.inOn || p.inOn <= R.to);
const tally = (keys: (string | number | null)[]): Map<string, number> => {
  const m = new Map<string, number>();
  for (const k of keys) m.set(String(k ?? ''), (m.get(String(k ?? '')) ?? 0) + 1);
  return m;
};
/** The engine's one-dimension table as a map from key to number. */
const asMap = (t: Table): Map<string, number> => new Map(t.rows.map((k, i) => [k.key, t.cells[i][0]]));
const same = (got: Map<string, number>, want: Map<string, number>) => {
  const trimmed = new Map([...got].filter(([, v]) => v > 0));
  expect([...trimmed].sort()).toEqual([...want].sort());
};
const sums = (t: Table) => {
  const all = t.cells.flat().reduce((a, b) => a + b, 0);
  expect(all).toBe(t.total);
  expect(t.rowTotals.reduce((a, b) => a + b, 0)).toBe(t.total);
  expect(t.colTotals.reduce((a, b) => a + b, 0)).toBe(t.total);
  expect(t.ids.flat(2).length).toBe(t.total);
};
const run = (s: AppState, source: 'people' | 'status' | 'duties', by: { field: string }[], filters = [] as never[]) => {
  const r = runQuery(s, { source, range: R, by, filters, measure: { kind: 'count' } });
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('500 seeds: the engine counts what a plain loop counts', () => {
  it('soldiers: filter by room, group by one or two fields', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const r = rng(seed);
      const s = randomState(r);
      const room = pick(r, [1, 2, 3, 4, null]);
      const live = s.people.filter(inStrength).filter((p) => p.room === room);
      const f = [{ op: 'is', field: 'room', value: room }] as never[];
      const field = pick(r, ['si', 'rank', 'active']);
      const plain = (p: Person) => (field === 'si' ? p.si : field === 'rank' ? p.rank : p.active ? '1' : '0');
      same(asMap(run(s, 'people', [{ field }], f)), tally(live.map(plain)));
      const two = run(s, 'people', [{ field: 'si' }, { field: 'rank' }], f);
      sums(two);
      const want = tally(live.map((p) => p.si + '|' + p.rank));
      const got = new Map<string, number>();
      for (const [i, a] of two.rows.entries())
        for (const [j, b] of two.cols.entries()) if (two.cells[i][j]) got.set(a.key + '|' + b.key, two.cells[i][j]);
      same(got, want);
    }
  });
  it('own measure: count of X minus count of not-X (L25.7) is the plain difference, by rank', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const r = rng(seed);
      const s = randomState(r);
      const si = pick(r, SI);
      const q = runQuery(s, {
        source: 'people',
        range: R,
        by: [{ field: 'rank' }],
        measure: {
          kind: 'formula',
          a: { m: { kind: 'count' }, only: [{ op: 'is', field: 'si', value: si }] },
          op: 'minus',
          b: { m: { kind: 'count' }, only: [{ op: 'isNot', field: 'si', value: si }] },
        },
      });
      if (!q.ok) throw new Error(q.error);
      const live = s.people.filter(inStrength);
      const want = tally(live.map((p) => p.rank));
      for (const [i, row] of q.rows.entries()) {
        const mine = live.filter((p) => p.rank === row.key);
        expect(q.cells[i][0]).toBe(mine.filter((p) => p.si === si).length - mine.filter((p) => p.si !== si).length);
      }
      expect(q.rows.map((k) => k.key).sort()).toEqual([...want.keys()].sort());
      expect(q.total).toBe(live.filter((p) => p.si === si).length - live.filter((p) => p.si !== si).length);
    }
  });
  it('statuses: the ones that touch the range, by kind, for one room', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const r = rng(seed * 7 + 1);
      const s = randomState(r);
      const room = int(r, 1, 4);
      const pm = new Map(s.people.map((p) => [p.id, p]));
      const hit = s.statuses.filter(
        (st) => st.from <= R.to && (st.open || st.to >= R.from) && pm.get(st.pid)?.room === room,
      );
      const t = run(s, 'status', [{ field: 'type' }], [{ op: 'is', field: 'room', value: room }] as never[]);
      same(asMap(t), tally(hit.map((st) => TYPES[st.type].long)));
      sums(t);
      // the days inside the range
      const days = hit.reduce((a, st) => {
        const from = [st.from, R.from].sort()[1];
        const to = st.open || st.to > R.to ? R.to : st.to;
        return a + daysBetween(from, to);
      }, 0);
      const sum = runQuery(s, {
        source: 'status',
        range: R,
        filters: [{ op: 'is', field: 'room', value: room }],
        measure: { kind: 'sum', field: 'days' },
      });
      expect(sum.ok && sum.total).toBe(days);
    }
  });
  it('duties: seats of the days, filled or empty, by the room of the man', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const r = rng(seed * 13 + 5);
      const s = randomState(r);
      const pm = new Map(s.people.map((p) => [p.id, p]));
      const rows: { room: number | null; filled: boolean }[] = [];
      for (let d = 0; d < 14; d++) {
        const day = addDays(R.from, d);
        const g = s.guards[day] || {};
        for (const po of postsOn(s.settings, day))
          rows.push({ room: g[po.k] != null ? (pm.get(g[po.k])?.room ?? null) : null, filled: g[po.k] != null });
      }
      const filled = run(s, 'duties', [{ field: 'room' }], [{ op: 'is', field: 'filled', value: true }] as never[]);
      same(asMap(filled), tally(rows.filter((x) => x.filled).map((x) => x.room)));
      sums(filled);
      const all = run(s, 'duties', [{ field: 'filled' }]);
      expect(all.total).toBe(rows.length);
      same(asMap(all), tally(rows.map((x) => (x.filled ? '1' : '0'))));
    }
  });
});

describe('the rows of every source have only fields the source lists', () => {
  it('on a few random states', () => {
    const q = {
      source: 'people' as const,
      range: { from: R.from, to: addDays(R.from, 4) },
      measure: { kind: 'count' as const },
    };
    for (let seed = 1; seed <= 20; seed++) {
      const s = randomState(rng(seed));
      for (const id of SOURCE_IDS) {
        const src = SOURCES[id];
        const query = {
          ...q,
          source: id,
          filters: id === 'metrics' ? [{ op: 'is' as const, field: 'metricId', value: 'str.total' }] : [],
        };
        const built = src.build(makeCtx(s, q.range), query);
        for (const row of built.rows)
          for (const k of Object.keys(row.v)) expect(fieldIn(src, k, built.extra), id + '.' + k).toBeDefined();
      }
    }
  });
});
