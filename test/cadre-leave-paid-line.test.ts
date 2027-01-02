// The line «Μετρά: …» of a leave of a στέλεχος: its days add up to the leave, and it says when the new leave changes the
// year that pays another one. Made-up names.
import { describe, expect, it } from 'vitest';
import { leavePaidBy, leavePaidText } from '../src/core/cadre/leavePaid';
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
const cand = (from: string, to: string) => ({ kind: 'ka', from, to });
const sum = (s: AppState, c: ReturnType<typeof cand>) => leavePaidBy(s, 'c1', c).reduce((a, p) => a + p.days, 0);

describe('the days of the line', () => {
  it('add up to the days of the leave, also when other leaves change their year', () => {
    // a January leave that 2026 starts to pay once the new December leave is written
    const s = world([rec('2027-01-11', '2027-01-16')]);
    expect(sum(s, cand('2026-12-20', '2027-01-03'))).toBe(15);
    // December of 2027 with leaves around it
    const t = world([rec('2026-06-01', '2026-06-04'), rec('2028-01-10', '2028-01-20')]);
    expect(sum(t, cand('2027-12-28', '2028-01-03'))).toBe(7);
  });
});

describe('the other leaves', () => {
  // 10 days of 2026 are left; the January leave uses 5 of them
  const june = rec('2026-06-01', '2026-06-20');

  it('says that a new December leave changes the year of a January one', () => {
    const s = world([june, rec('2027-01-04', '2027-01-08')]);
    expect(leavePaidText(s, 'c1', cand('2026-12-22', '2026-12-31'))).toBe(
      'Η άδεια από 04/01 μετρά πια 5 μέρες από το 2027.',
    );
    expect(leavePaidText(s, 'c1', cand('2026-12-26', '2026-12-31'))).toBe(
      'Η άδεια από 04/01 μετρά πια 1 μέρα από το 2027.',
    );
    expect(leavePaidText(s, 'c1', cand('2026-12-27', '2026-12-31'))).toBeNull();
  });
});
