// «Αναλύσεις»: the office line and «Σύνολο» of an office give the same number of a day as the row of that day.
// A soldier who has not arrived has a weapon number; another one leaves today. Made-up people only.
import { describe, expect, it } from 'vitest';
import { runTable, type TableDef, whoList } from '../src/core/tableview';
import type { AppState } from '../src/shared/domain';
import { addDays } from '../src/core/lib/dates';
import { TODAY, WHEN, world } from './support/tableview-world';

const COLS = ['wp.with', 'look.disch'];

function withOutsiders(): AppState {
  const s = structuredClone(world());
  const [later, leaver] = s.people.filter((p) => p.active);
  Object.assign(later!, { inOn: addDays(TODAY, 5), weapon: '900001' });
  Object.assign(leaver!, { active: false, outOn: TODAY });
  return s;
}

const ask = (s: AppState, row: TableDef['row']) => {
  const def: TableDef = { v: 1, row, cols: COLS, period: { k: 'today' }, ends: ['total'] };
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return { def, r };
};

describe('one number of one day', () => {
  it('is the same on the office line, «Σύνολο», the day row and the list', () => {
    const s = withOutsiders();
    const byDay = ask(s, { by: 'day' }).r.rows[0]!.cells;
    const { def, r } = ask(s, { by: 'office' });
    expect(r.rows[0]!.cells).toEqual(byDay);
    expect(r.ends[0]!.cells).toEqual(byDay);
    expect(byDay[1]).toBeGreaterThan(0);
    for (const row of ['office', 'total'])
      COLS.forEach((col, i) => {
        const list = whoList(s, def, row, col, WHEN);
        expect(list.ok && list.rows.length).toBe(byDay[i]);
      });
  });
});
