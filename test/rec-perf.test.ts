// The time a form with records takes: 150 soldiers, 30 `x:` columns, one month.
import { describe, expect, it } from 'vitest';
import { benchState } from '../bench/state';
import { resolveRec } from '../src/core/reports/recResolve';
import { xDefs } from '../src/core/reports/xCols';
import { col, recForm, TODAY } from './support/rec-paper';

describe('resolveRec', () => {
  it('150 soldiers, 30 columns of one month', () => {
    const s = benchState({ n: 150, days: 40, fut: 8, end: TODAY, unit: true, full: true });
    const cols = xDefs(s, 'soldier')
      .filter((d) => d.period)
      .slice(0, 30)
      .map((d, i) => ({ c: i + 1, f: col(d.k).f }));
    expect(cols).toHaveLength(30);
    const form = recForm({ v: 1, of: 'soldier', period: { k: 'month' } }, { cols });
    resolveRec(s, form, TODAY); // warm up
    const times = [0, 1, 2].map(() => {
      const at = performance.now();
      const out = resolveRec(s, form, TODAY);
      expect(out.ids?.length).toBeGreaterThan(100);
      return performance.now() - at;
    });
    const ms = Math.min(...times);
    process.stdout.write('rec: 150 soldiers x 30 columns ' + ms.toFixed(0) + ' ms\n');
    expect(ms).toBeLessThan(600);
  });
});
