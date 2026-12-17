// Tests of src/core/org/pool.ts (office levels L4.1): the pool of the offices below and the overlay for the unit's duties.
import { describe, expect, it } from 'vitest';
import { fillDay } from '../src/core/duty/autofill';
import { guardUnavailable } from '../src/core/duty/dutyCheck';
import { seatMap } from '../src/core/duty/indexes';
import { postBy } from '../src/core/duty/posts';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { addDays, type ISODate } from '../src/core/lib/dates';
import { postTxt } from '../src/core/model/blocks';
import type { BlockDef } from '../src/core/model/duty';
import type { Person } from '../src/core/model/person';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import {
  belowIndex,
  mergeStates,
  poolOf,
  poolWindow,
  remapPid,
  stripBelow,
  withBelow,
  type Office,
  type PoolOffice,
} from '../src/core/org';
import { fakePeople } from './fixtures';

const DAY = '2026-10-13';
const FROM = '2026-10-01';
const TO = '2026-11-30';
const A: Office = { id: 'A', level: 'company', name: '1ος Λόχος' };
const B: Office = { id: 'B', level: 'company', name: '2ος Λόχος' };

const soldiers = (n: number): Person[] => fakePeople(n).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' }));
const company = (n: number): AppState => ({ ...emptyState(), people: soldiers(n) });

const BLOCK: BlockDef = {
  id: 'u1',
  kind: 'th',
  name: 'ΦΡΟΥΡΑ ΜΟΝΑΔΑΣ',
  armed: false,
  custom: true,
  posts: [1, 2, 3, 4, 5, 6].map((i) => ({ k: 'u1s' + i, label: 'Θ' + i, short: 'Θ' + i })),
};
/** The unit: its own blocks (6 seats a day) and `n` own soldiers. */
const unit = (n: number): AppState => {
  const s = emptyState();
  return { ...s, people: soldiers(n), settings: { ...s.settings, blocks: [BLOCK] } };
};
const pool = (o: Office, i: number, s: AppState, self = 'U') => poolOf(o, i, s, FROM, TO, self);
const leave = (pid: number, from: ISODate, to: ISODate): Status =>
  ({ id: 'l' + pid, pid, type: 'LEAVE', from, to }) as Status;

describe('poolOf', () => {
  it('remaps ids like mergeStates, keeps names, skips cadre, keeps gone', () => {
    const s = company(4);
    s.people[3] = { ...s.people[3], cid: 'c1' };
    s.gone = [{ ...s.people[0], id: 99 }];
    const p = pool(A, 1, s);
    const merged = mergeStates(
      [
        { office: B, state: emptyState() },
        { office: A, state: s },
      ],
      s.settings,
    );
    expect(p.people.map((x) => x.id)).toEqual([2_000_001, 2_000_002, 2_000_003]);
    expect(p.people.map((x) => x.id)).toEqual(merged.people.filter((x) => x.cid === undefined).map((x) => x.id));
    expect(p.people.every((x) => x.sub === A.name)).toBe(true);
    expect(p.people[0].last).toBe(s.people[0].last);
    expect(p.gone.map((x) => x.id)).toEqual([2_000_099]);
    expect(belowIndex(2_000_001)).toBe(1);
    expect(belowIndex(5)).toBeNull();
    expect(belowIndex(-2_000_001)).toBeNull();
  });
  it('company seats and log become labelled duties; a seat sent by the unit is left out', () => {
    const s = company(4);
    s.guards = { [DAY]: { th1: 3 } };
    s.dutyLog = {
      [DAY]: [
        { pid: 2, kind: 'th' },
        { pid: 1, kind: 'op', x: 'U', l: 'Σκοπιά' },
        { pid: 4, kind: 'op', l: 'Άλλο' },
      ],
    };
    const label = postTxt(postBy(s, 'th1')!);
    const list = pool(A, 0, s, 'U').duties[DAY];
    expect(list.map((d) => d.pid)).toEqual([1_000_003, 1_000_002, 1_000_004]);
    expect(list.map((d) => d.l)).toEqual([label + ' · 1ος Λόχος', 'Θαλαμοφύλακας · 1ος Λόχος', 'Άλλο · 1ος Λόχος']);
    expect(list.every((d) => d.l!.endsWith(' · 1ος Λόχος'))).toBe(true);
    expect(list.some((d) => d.pid === 1_000_001)).toBe(false);
    expect(list[0].l).toBe(label + ' · 1ος Λόχος');
  });
  it('window days and statuses', () => {
    expect(poolWindow('2026-10-15')).toEqual({ from: '2026-08-31', to: '2026-12-14' });
    const s = company(2);
    s.statuses = [leave(1, '2026-01-01', '2026-01-10'), leave(2, '2026-09-25', '2026-10-05')];
    expect(pool(A, 0, s).statuses.map((x) => x.pid)).toEqual([1_000_002]);
  });
});

describe('withBelow', () => {
  it('an empty list gives the same object; pools keep guards, settings and rules', () => {
    const u = unit(2);
    expect(withBelow(u, [])).toBe(u);
    const pools = [pool(A, 0, company(3))];
    const o = withBelow(u, pools);
    expect(o.people).toHaveLength(5);
    expect(o.guards).toBe(u.guards);
    expect(o.settings).toBe(u.settings);
    expect(o.rules).toBe(u.rules);
    expect(withBelow(u, pools)).toBe(o);
  });
  it('after a duty command (only guards changed) the overlay keeps the same people, statuses, log, gone and caps', () => {
    const u = unit(2);
    const pools = [pool(A, 0, company(3))];
    const o = withBelow(u, pools);
    const o2 = withBelow({ ...u, guards: { ...u.guards, [DAY]: {} } }, pools);
    expect(o2).not.toBe(o);
    for (const k of ['people', 'statuses', 'dutyLog', 'gone', 'caps'] as const) expect(o2[k]).toBe(o[k]);
    // a changed field or other pools make that part again
    expect(withBelow({ ...u, people: [...u.people] }, pools).people).not.toBe(o.people);
    expect(withBelow(u, [pool(A, 0, company(3))]).people).not.toBe(o.people);
  });
});

/** Fills `days` days from DAY on the overlay of `u`, like the month fill: apply each day's guards. */
function fillDays(u: AppState, pools: PoolOffice[], days: number): AppState {
  let cur = u;
  for (let i = 0; i < days; i++) {
    const d = addDays(DAY, i);
    const r = fillDay(withBelow(cur, pools), d);
    cur = { ...cur, guards: r.guards };
  }
  return cur;
}
const countOf = (g: AppState['guards']) => {
  const m = new Map<number, number>();
  for (const pid of Object.values(g).flatMap((day) => Object.values(day))) if (pid) m.set(pid, (m.get(pid) ?? 0) + 1);
  return m;
};

describe('the unit fills with the soldiers of the companies', () => {
  const pools = [pool(A, 0, company(10)), pool(B, 1, company(5))];
  it('fills every seat and spreads by the men', () => {
    const filled = fillDays(unit(2), pools, 20);
    for (let i = 0; i < 20; i++) expect(Object.keys(filled.guards[addDays(DAY, i)] ?? {})).toHaveLength(6);
    const c = countOf(filled.guards);
    const all = [1, 2, ...pools.flatMap((p) => p.people.map((x) => x.id))];
    const counts = all.map((p) => c.get(p) ?? 0);
    // the same engine on 17 own soldiers spreads by 2 over 20 days (rest days), so the pool must not be worse
    const own = countOf(fillDays(unit(17), [], 20).guards);
    const ownCounts = Array.from({ length: 17 }, (_, i) => own.get(i + 1) ?? 0);
    const spread = (v: number[]) => Math.max(...v) - Math.min(...v);
    expect(spread(counts)).toBeLessThanOrEqual(spread(ownCounts));
    const sum = (p: PoolOffice) => p.people.reduce((n, x) => n + (c.get(x.id) ?? 0), 0);
    expect(sum(pools[1]) / sum(pools[0])).toBeGreaterThan(0.4);
    expect(sum(pools[1]) / sum(pools[0])).toBeLessThan(0.6);
  });
  it('rest: a company duty on d keeps the man out of d-1, d, d+1 with the label as the reason', () => {
    const cs = company(10);
    cs.guards = { [DAY]: { th1: 3 } };
    const p = pool(A, 0, cs);
    const u = withBelow(unit(2), [p]);
    const man = remapPid(0, 3);
    const label = postTxt(postBy(cs, 'th1')!) + ' · 1ος Λόχος';
    expect(guardUnavailable(u, DAY, man, 'u1s1')).toBe('Ήδη ' + label);
    expect(guardUnavailable(u, addDays(DAY, -1), man, 'u1s1')).toBeTruthy();
    expect(guardUnavailable(u, addDays(DAY, 1), man, 'u1s1')).toBeTruthy();
    expect(guardUnavailable(u, addDays(DAY, 2), man, 'u1s1')).toBeNull();
    for (const k of [-1, 0, 1]) {
      expect(Object.values(fillDay(u, addDays(DAY, k)).guards[addDays(DAY, k)] ?? {})).not.toContain(man);
    }
  });
  it('a company leave blocks the man and ruleBreaks flags his existing seat', () => {
    const cs = company(10);
    cs.statuses = [leave(4, DAY, addDays(DAY, 2))];
    const p = pool(A, 0, cs);
    const man = remapPid(0, 4);
    const u = { ...unit(2), guards: { [DAY]: { u1s1: man } } };
    const o = withBelow(u, [p]);
    expect(guardUnavailable(o, DAY, man, 'u1s2')).toBeTruthy();
    expect(Object.values(fillDay(o, addDays(DAY, 1)).guards[addDays(DAY, 1)] ?? {})).not.toContain(man);
    expect(ruleBreaks(o, [DAY]).map((b) => [b.key, b.pid])).toEqual([['u1s1', man]]);
  });
  it('«Καμία υπηρεσία» in the company: never placed', () => {
    const cs = company(10);
    cs.caps = { 2: { none: 'x' } };
    const p = pool(A, 0, cs);
    expect(p.none).toEqual([1_000_002]);
    const filled = fillDays(unit(2), [p], 10);
    expect(countOf(filled.guards).get(1_000_002)).toBeUndefined();
  });
});

describe('stripBelow', () => {
  it('gives back the base people and the new guards; refuses a changed overlay field', () => {
    const base = unit(2);
    const over = withBelow(base, [pool(A, 0, company(10))]);
    const r = fillDay(over, DAY);
    const next = { ...over, guards: r.guards };
    const out = stripBelow(base, over, next)!;
    expect(out.people).toBe(base.people);
    expect(out.statuses).toBe(base.statuses);
    expect(out.dutyLog).toBe(base.dutyLog);
    expect(out.caps).toBe(base.caps);
    expect(out.guards).toBe(r.guards);
    expect(stripBelow(base, over, { ...next, people: [...over.people] })).toBeNull();
    expect(stripBelow(base, over, { ...next, statuses: [] })).toBeNull();
  });
});

describe('names and size', () => {
  it('a seat of a man who is gone in the company keeps his name', () => {
    const cs = company(3);
    const gone = { ...cs.people[2], id: 77 };
    cs.gone = [gone];
    const o = withBelow(unit(2), [pool(A, 0, cs)]);
    expect(seatMap(o).get(1_000_077)?.last).toBe(gone.last);
  });
  it('5 companies x 150 soldiers: the overlay is made once and cached', () => {
    const pools = [0, 1, 2, 3, 4].map((i) => pool({ id: 'C' + i, level: 'company', name: 'Λ' + i }, i, company(150)));
    const u = unit(2);
    const a = withBelow(u, pools);
    expect(a.people).toHaveLength(752);
    expect(withBelow(u, pools)).toBe(a);
  });
});
