// Whether a στέλεχος carries days from last year depends on his leaves and on the balance written by hand, never on an
// unrelated status. Made-up names.
import { describe, expect, it } from 'vitest';
import { quotaBalances } from '../src/core/cadre/balance';
import type { CadreAbs } from '../src/core/model/cadreRecord';
import { emptyState, type AppState } from '../src/core/model/state';

let n = 0;
const rec = (from: string, to: string, kind = 'ka'): CadreAbs => ({ id: 'a' + ++n, cid: 'c1', kind, from, to });
const world = (abs: CadreAbs[]): AppState => {
  const s = emptyState();
  s.cadreList = [{ id: 'c1', last: 'ΔΟΚΙΜΟΣ', first: 'Βήτα', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', active: true }];
  s.cadreAbs = abs;
  return s;
};
const left = (abs: CadreAbs[]) => [2027, 2028].map((y) => quotaBalances(world(abs), 'c1', y)[0].left);
const JUNE = rec('2026-06-01', '2026-06-10');
const LATE = rec('2028-01-10', '2028-01-14');
// one day on duty out of the unit, no leave
const EY = (day: string) => rec(day, day, 'ey');

describe('what the app knows about the old year', () => {
  it('an unrelated status moves no days between years', () => {
    expect(left([JUNE, LATE, EY('2027-03-01')])).toEqual(left([JUNE, LATE]));
  });
  it('a leave written once is enough: the unused days of the next years are carried', () => {
    // 2027 has no leave: its 30 days pay the January of 2028
    expect(left([JUNE, LATE])).toEqual([25, 30]);
  });
  it('a member with only other statuses before the year gets no days from it', () => {
    expect(left([EY('2027-03-01'), LATE])).toEqual([30, 25]);
  });
});
