// The weight of a service: it changes the ORDER only; the number of duties is always the true count. Made-up names.
import { describe, expect, it } from 'vitest';
import { calBook } from '../src/core/cadre/monthCal';
import { soldierTally } from '../src/core/cadre/dutyTallyPeople';
import { monthSpread, spreadLines } from '../src/core/cadre/monthSpread';
import { dutyCheckCells } from '../src/core/duty/dutyCheckCells';
import { dutyCount, limitWhy } from '../src/core/duty/dutyLimit';
import { dutyStats, monthStats, rangeStats } from '../src/core/duty/dutyStats';
import { weightsOf } from '../src/core/duty/dutyWeight';
import { monthCountOf } from '../src/core/duty/seatCount';
import { catalogueOf, runTable } from '../src/core/tableview';
import { addDays } from '../src/core/lib/dates';
import { everyBlock } from '../src/core/model/settingsAccess';
import { apply, undoCheck } from './support/duty-weight-run';
import { fairMap, fairOf, fillDay, dutyPool, isHol } from '../src/shared/rules';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { TODAY, WHEN, world } from './support/tableview-world';

const START = '2026-10-01';
const DAYS = Array.from({ length: 30 }, (_, i) => addDays(START, i));
const HEAVY = { th: 1, mg: 3 };

const fill = (s: AppState, days = DAYS) =>
  days.reduce((st, d) => {
    const r = fillDay(st, d);
    return { ...st, guards: r.guards };
  }, s);
const withRule = (s: AppState, weights: Record<string, number>) => apply(s, weights, true);
const plain = (m: Map<number, unknown>) => [...m].sort((a, b) => a[0] - b[0]);

describe('off = as before', () => {
  it('rule off with weights, or rule on with all 1: same seats, no weighted fields', () => {
    for (const n of [24, 40, 63]) {
      const base = fakeState(n);
      const a = fill(base);
      for (const s of [apply(base, HEAVY, false), withRule(base, {})]) {
        expect(weightsOf(s)).toBeNull();
        expect(fill(s).guards).toEqual(a.guards);
        const f = fairMap(fill(s), dutyPool(s), '2026-11-01');
        expect([...f.values()].some((x) => 'load' in x || 'loadHol' in x || 'loadShare' in x)).toBe(false);
      }
    }
  });
});

describe('on = the weight totals lie close together', () => {
  it.each([true, false])(
    '45 men, rotation %s: never more than one heavy duty apart, the same seats filled',
    (rotate) => {
      const base = fakeState(45);
      base.rules = { ...base.rules, rotate };
      const on = withRule(base, HEAVY);
      const w = weightsOf(on)!;
      const off = fill(base),
        done = fill(on);
      const spread = (st: AppState, hol: boolean) => {
        const load = new Map(dutyPool(base).map((p) => [p.id, 0]));
        for (const d of DAYS.filter((x) => !hol || isHol(base.settings, x)))
          for (const [k, pid] of Object.entries(st.guards[d])) load.set(pid, load.get(pid)! + w.key(k));
        const v = [...load].filter(([id]) => base.people[id - 1].si === 'Ι1' && id !== 6).map((x) => x[1]);
        return Math.max(...v) - Math.min(...v);
      };
      expect(spread(done, false)).toBeLessThanOrEqual(HEAVY.mg);
      expect(spread(done, true)).toBeLessThan(spread(off, true));
      for (const d of DAYS) expect(Object.keys(done.guards[d]).length).toBe(Object.keys(off.guards[d]).length);
      const sp = monthSpread(done, DAYS);
      expect(spreadLines(sp, 1).head).toContain(' ο καθένας · βάρος από ');
      expect(spreadLines(monthSpread(off, DAYS), 1).head).not.toContain('βάρος');
    },
  );
});

describe('a small unit, where every man serves every second day', () => {
  it('the heavy holiday seats go round, also when «όχι συνεχόμενες αργίες» cannot hold for anybody', () => {
    const base = fakeState(30);
    base.rules = { ...base.rules, rotate: true };
    const on = withRule(base, HEAVY);
    const w = weightsOf(on)!;
    const done = fill(on);
    const load = new Map(dutyPool(base).map((p) => [p.id, 0]));
    for (const d of DAYS.filter((x) => isHol(base.settings, x)))
      for (const [k, pid] of Object.entries(done.guards[d])) load.set(pid, load.get(pid)! + w.key(k));
    const v = [...load].filter(([id]) => base.people[id - 1].si === 'Ι1' && id !== 6).map((x) => x[1]);
    expect(Math.max(...v) - Math.min(...v)).toBeLessThanOrEqual(HEAVY.mg);
  });
});

describe('the load walks like the count', () => {
  it('«Μετρά για 1» takes the heavier duty; previous duties take the weight of the kind', () => {
    const base = fakeState(10);
    const d = '2026-10-05';
    const s = withRule(
      { ...base, guards: { [d]: { th1: 1, mg1: 1 } }, dutyOnce: { [d]: ['1'] }, baseline: { 1: { mg: 2, sk: 1 } } },
      HEAVY,
    );
    const f = fairOf(s, 1, '2026-11-01');
    expect([f.total, f.load]).toEqual([4, 3 + 2 * 3 + 1]);
  });
});

describe('9 stays 9', () => {
  it('every count reader gives the same number with weights on, on the same seats', () => {
    const off = world();
    const ids = Object.fromEntries(
      everyBlock(off.settings)
        .filter((b) => b.who !== 'cadre')
        .map((b) => [b.of || b.id, 2.5]),
    );
    const on = withRule(off, ids);
    expect(weightsOf(on)).not.toBeNull();
    const month = TODAY.slice(0, 7);
    const read = (s: AppState) => {
      const people = dutyPool(s);
      const fair = fairMap(s, people, TODAY);
      return {
        stats: plain(dutyStats(s)),
        month: plain(monthStats(dutyStats(s), month)),
        range: plain(rangeStats(s, addDays(TODAY, -40), TODAY, true)),
        counts: people.map((p) => [
          fair.get(p.id)!.total,
          fair.get(p.id)!.hol,
          fair.get(p.id)!.byKind,
          fair.get(p.id)!.share,
          monthCountOf(s, TODAY, p.id),
          dutyCount(s, TODAY, p.id, 'all'),
          dutyCount(s, TODAY, p.id, 'month'),
          limitWhy(s, TODAY, p.id),
        ]),
        check: dutyCheckCells(s, DAYS),
        cal: calBook(s, month),
        tally: soldierTally(s),
        tables: catalogueOf(s).map((c) =>
          runTable(s, { v: 1, row: { by: 'soldier' }, cols: [c.id], period: { k: 'month' } } as never, WHEN),
        ),
      };
    };
    expect(read(on)).toEqual(read(off));
  });
});

describe('the command', () => {
  it('saves rule and weights in one step, on every version, with the words; 1 removes the field', () => {
    undoCheck();
  });
  it('a weight an older or newer app wrote wrong counts as 1', () => {
    const s = fakeState(10);
    const blocks = s.settings.blocks.map((b) => ({ ...b, weight: 7.3 }));
    expect(weightsOf({ ...s, rules: { ...s.rules, weigh: true }, settings: { ...s.settings, blocks } })).toBeNull();
  });
});
