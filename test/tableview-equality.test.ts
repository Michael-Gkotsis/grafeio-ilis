// «Αναλύσεις», the table engine: the numbers are the numbers of the other screens.
import { beforeAll, describe, expect, it } from 'vitest';
import { runTable } from '../src/core/tableview';
import { strengthAt } from '../src/core/duty/presence';
import { dutyStats, monthStats, rangeStats } from '../src/core/duty/dutyStats';
import { withAutoOuts } from '../src/core/outs/autoOut';
import { strengthView } from '../src/core/outs/strengthView';
import { addDays } from '../src/core/lib/dates';
import { coversDay } from '../src/core/model/status';
import { live, noDutyOf } from '../src/core/people/kinds';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, world } from './support/tableview-world';

let s: AppState;
beforeAll(() => {
  s = world();
});

describe('strength of a day', () => {
  it('equals the page Δύναμη on every day', () => {
    const from = addDays(TODAY, -12);
    const r = runTable(
      s,
      {
        v: 1,
        row: { by: 'day' },
        cols: ['str.total', 'str.present', 'str.kol', 'str.away', 'str.free', 'duty.men'],
        period: { k: 'range', from, to: addDays(TODAY, 4) },
      },
      WHEN,
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.length).toBe(17);
    for (const row of r.rows) {
      const at = strengthAt(s.rules, row.key, WHEN.today, WHEN.now);
      const v = strengthView(withAutoOuts(s, row.key), row.key, at);
      expect([row.key, ...row.cells.slice(0, 4)]).toEqual([row.key, v.total, v.present, v.kol, v.absent]);
      const [present, free, duty] = [row.cells[1], row.cells[4], row.cells[5]] as number[];
      expect(free).toBeLessThanOrEqual(present);
      // a present man with a statement that allows no duty (ΕΥ) is not free either
      const noDuty = new Set(
        live(s)
          .filter((x) => !x.pending && coversDay(x, row.key) && noDutyOf(x, s.settings.lists))
          .map((x) => x.pid),
      );
      expect(free).toBeGreaterThanOrEqual(present - duty - noDuty.size);
    }
  });
});

describe('duties of a range', () => {
  it('a whole month equals monthStats for every man, hand totals included', () => {
    const st = dutyStats(s);
    for (const [ym, last] of [
      ['2026-10', '2026-10-31'],
      ['2026-11', '2026-11-30'],
      ['2026-12', '2026-12-31'],
    ]) {
      const month = monthStats(st, ym);
      const range = rangeStats(s, ym + '-01', last, false, st);
      for (const p of s.people) {
        const a = month.get(p.id);
        const b = range.get(p.id);
        expect([ym, p.id, b?.total ?? 0, b?.hol ?? 0]).toEqual([ym, p.id, a?.total ?? 0, a?.hol ?? 0]);
      }
    }
  });
  it('a part of a month leaves the hand totals out', () => {
    const all = rangeStats(s, '2026-11-01', '2026-11-30', false);
    const part = rangeStats(s, '2026-11-02', '2026-11-30', false);
    expect((all.get(2)?.total ?? 0) - (part.get(2)?.total ?? 0)).toBeGreaterThanOrEqual(4);
  });
});
