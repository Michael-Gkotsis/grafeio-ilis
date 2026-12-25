// The duty totals of a period equal the numbers the app says elsewhere, for soldiers and cadre.
import { beforeAll, describe, expect, it } from 'vitest';
import { bucketsOf, tallyRows, tallyShown } from '../src/core/cadre/dutyTally';
import { cadreTally, soldierTally } from '../src/core/cadre/dutyTallyPeople';
import { lastMonths, spanDays, tallyChips, tallyPeriod, tallySpan } from '../src/core/cadre/tallyPeriod';
import { dutyStats, rangeStats } from '../src/core/duty/dutyStats';
import { kindLabel } from '../src/core/duty/checkKinds';
import { onceKeyOfPid } from '../src/core/duty/dutyOnce';
import { runTable } from '../src/core/tableview';
import type { AppState } from '../src/shared/domain';
import { thingDef, thingsWorld } from './support/tableview-things-world';
import { TODAY, WHEN, world } from './support/tableview-world';

let s: AppState;
beforeAll(() => {
  s = world();
  // one man with 2 duties on a day that counts 1
  const [pid, x] = [...dutyStats(s)].find(([, v]) => v.log.length > 2)!;
  const d = x.log[0].d;
  s = {
    ...s,
    dutyLog: { ...s.dutyLog, [d]: [...(s.dutyLog?.[d] || []), { pid, kind: 'other' }] },
    dutyOnce: { [d]: [onceKeyOfPid(pid)] },
  };
});

const PERIODS: [string, string, string][] = [
  ['a whole month', '2026-11-01', '2026-11-30'],
  ['part of a month', '2026-11-02', '2026-11-20'],
  ['all', '2026-09-01', '2027-01-31'],
  ['one day', '2026-12-05', '2026-12-05'],
];

describe('soldiers', () => {
  it.each(PERIODS)('%s equals rangeStats: total, holidays and every service', (_n, from, to) => {
    const st = rangeStats(s, from, to, false);
    const { people, cols } = soldierTally(s);
    const rows = tallyRows(people, from, to, 's', TODAY);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      const x = st.get(Number(r.key));
      expect([r.key, r.total, r.hol]).toEqual([r.key, x?.total ?? 0, x?.hol ?? 0]);
      for (const col of cols) {
        const keys = Object.keys(x?.byKind || {}).filter((k) => kindLabel(s, k) === col.name);
        const want = keys.reduce((a, k) => a + x!.byKind[k], 0);
        expect([r.key, col.name, r.cells[col.id]?.n ?? 0]).toEqual([r.key, col.name, want]);
      }
    }
    // nobody with duties is missing
    for (const [pid, x] of st) if (x.total) expect(tallyShown(rows).map((r) => r.key)).toContain(String(pid));
  });

  it('the day, week and month cells add up to the total; hand totals only in the month split', () => {
    const { people } = soldierTally(s);
    for (const by of ['d', 'w', 'm'] as const)
      for (const r of tallyRows(people, '2026-09-01', '2027-01-31', by, TODAY)) {
        const sum = Object.values(r.cells).reduce((a, x) => a + x.n, 0);
        const hand = r.hand.reduce((a, h) => a + h.total, 0);
        expect([by, r.key, sum]).toEqual([by, r.key, by === 'm' ? r.total : r.total - hand]);
      }
    const man = tallyRows(people, '2026-11-01', '2026-11-30', 'm', TODAY).find((r) => r.key === '2')!;
    expect(man.hand).toHaveLength(1);
    expect(tallyRows(people, '2026-11-02', '2026-11-30', 'm', TODAY).find((r) => r.key === '2')!.hand).toHaveLength(0);
  });

  it('a day that counts 1 shows in both services and once in the total', () => {
    const [d, [who]] = Object.entries(s.dutyOnce!)[0];
    const r = tallyRows(soldierTally(s).people, d, d, 's', TODAY).find((x) => x.key === who)!;
    expect(r.total).toBe(1);
    expect(Object.values(r.cells).reduce((a, x) => a + x.n, 0)).toBeGreaterThan(1);
  });

  it('says who has duties from before the app and does not count them', () => {
    const t = { ...s, baseline: { 2: { th: 7, hol: 3 } } };
    const at = (state: AppState) => tallyRows(soldierTally(state).people, '2026-09-01', '2027-01-31', 's', TODAY);
    const man = at(t).find((r) => r.key === '2')!;
    expect(man.before).toBe(true);
    expect(man.total).toBe(at(s).find((r) => r.key === '2')!.total);
  });
});

describe('cadre', () => {
  it.each(PERIODS)('%s equals the cadre table of «Αναλύσεις»', (_n, from, to) => {
    const c = thingsWorld();
    const a = runTable(c, thingDef('cadre', ['cadre.duties', 'cadre.hol'], { period: { k: 'range', from, to } }), WHEN);
    if (!a.ok) throw new Error(a.error);
    const rows = new Map(tallyRows(cadreTally(c).people, from, to, 's', TODAY).map((r) => ['c:' + r.key, r]));
    const items = a.rows.filter((r) => r.kind === 'row');
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) {
      const r = rows.get(i.key)!;
      expect([i.key, r.total, r.hol]).toEqual([i.key, i.cells[0] ?? 0, i.cells[1] ?? 0]);
      expect(r.week).toBe(r.total - r.hol);
    }
  });

  it('every duty has a service column', () => {
    const c = thingsWorld();
    const { people, cols } = cadreTally(c);
    for (const p of people)
      for (const d of p.days) for (const [id] of d.ids) expect(cols.map((x) => x.id)).toContain(id);
  });
});

describe('the period', () => {
  const all = { from: '2026-10-01', to: '2026-12-31' };
  it('junk falls back to «Όλες» and «Έως» before «Από» is one day', () => {
    expect(tallyPeriod('x', '2026-12-01', all)).toEqual(all);
    expect(tallyPeriod('2026-02-31', '2026-12-01', all)).toEqual(all);
    expect(tallyPeriod(undefined, undefined, all)).toEqual(all);
    expect(tallyPeriod('2026-12-05', '2026-12-01', all)).toEqual({ from: '2026-12-05', to: '2026-12-05' });
    expect(spanDays(tallyPeriod('2000-01-01', '2099-01-01', all))).toBe(3660);
  });

  it('has the choices of «Αναλύσεις»; the series only when it is known', () => {
    const chips = tallyChips({ settings: s.settings }, TODAY, all);
    const of = (l: string) => chips.find((x) => x.label === l);
    expect(of('Αυτή η εβδομάδα')).toMatchObject({ from: '2026-12-14', to: '2026-12-20' });
    expect(of('Προηγούμενος μήνας')).toMatchObject({ from: '2026-11-01', to: '2026-11-30' });
    expect(of('3 μήνες')).toMatchObject({ from: '2026-10-01', to: '2026-12-31' });
    const none = tallyChips({ settings: { ...s.settings, essos: undefined } }, TODAY, all);
    expect(none.map((x) => x.label)).not.toContain('Όλη η σειρά ΕΣΣΟ');
  });

  it('«Όλες» covers a month written by hand; the last 3 months keep inside the period', () => {
    const p = soldierTally(s).people;
    expect(tallySpan(p, TODAY).from <= '2026-11-01').toBe(true);
    expect(tallySpan([], TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(lastMonths({ from: '2025-01-01', to: '2026-02-10' })).toEqual({ from: '2025-12-01', to: '2026-02-10' });
    expect(lastMonths({ from: '2026-01-20', to: '2026-02-10' })).toEqual({ from: '2026-01-20', to: '2026-02-10' });
    expect(bucketsOf('2026-12-30', '2027-01-02', 'm')).toEqual(['2026-12', '2027-01']);
  });
});
