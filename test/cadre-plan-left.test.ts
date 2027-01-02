// «Υπόλοιπο» of the leave plan is the one of the card today, also on the plan of a past January whose old days have
// expired. Made-up names.
import { describe, expect, it } from 'vitest';
import { quotaBalances } from '../src/core/cadre/balance';
import { planSheet } from '../src/core/cadre/plan';
import type { CadreAbs } from '../src/core/model/cadreRecord';
import { emptyState } from '../src/core/model/state';

const rec = (id: string, from: string, to: string): CadreAbs => ({ id, cid: 'c1', kind: 'ka', from, to });

describe('the days left on the leave plan', () => {
  const s = emptyState();
  s.cadreList = [{ id: 'c1', last: 'ΔΟΚΙΜΟΣ', first: 'Βήτα', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', active: true }];
  s.cadreAbs = [rec('a', '2026-06-01', '2026-06-20'), rec('b', '2027-01-11', '2027-01-14')];
  const card = (today: string) => quotaBalances(s, 'c1', 2027, undefined, today)[0].left;

  it('a past January shows what the card shows today', () => {
    expect(card('2027-02-20')).toBe(30);
    expect(planSheet(s, '2027-01', 'all', '2027-02-20').rows[0].left).toContain('ΚΑ 30');
  });
  it('in January both still have the days of last year', () => {
    expect(planSheet(s, '2027-03', 'all', '2027-01-04').rows[0].left).toContain('ΚΑ ' + card('2027-01-04'));
  });
});
