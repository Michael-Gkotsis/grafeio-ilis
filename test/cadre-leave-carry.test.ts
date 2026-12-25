// Last year's days of a στέλεχος are used first (Michael 25/12/2026): the balance, the warnings, and a leave that an older
// version had already counted on the wrong year. Made-up names.
import { describe, expect, it } from 'vitest';
import { cadreSummary, leaveOverdraft, quotaBalances } from '../src/core/cadre/balance';
import { proposedCadreFree } from '../src/core/cadre/leaveDays';
import { cadreLeaveNotes } from '../src/core/cadre/leaveNotes';
import { leavePaidBy, leavePaidText } from '../src/core/cadre/leavePaid';
import { leaveSheets } from '../src/core/cadre/leaveSheets';
import type { CadreAbs, CadreGrant } from '../src/core/model/cadreRecord';
import type { CadreLeaveRules } from '../src/core/model/cadreLeaveRule';
import { emptyState, type AppState } from '../src/core/model/state';
import { apply, type Command } from '../src/shared/commands';

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2027-01-10', newId: () => 'n' + ++n }).state;
const rec = (from: string, to: string, free?: number, kind = 'ka'): CadreAbs => ({
  id: 'a' + ++n,
  cid: 'c1',
  kind,
  from,
  to,
  ...(free ? { free } : {}),
});
const typed = (days: number, year = 2027): CadreGrant => ({
  id: 'g' + ++n,
  cid: 'c1',
  year,
  quota: 'ka',
  days,
  kind: 'carry',
});
const man = { id: 'c1', last: 'ΔΟΚΙΜΟΣ', first: 'Βήτα', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', active: true, order: 0 };
// 20 days of June 2026: 10 of the 30 are left
const JUNE = rec('2026-06-01', '2026-06-20');
const world = (abs: CadreAbs[], grants: CadreGrant[] = [], rules: CadreLeaveRules = {}): AppState => {
  const s = emptyState();
  s.cadreList = [man] as never;
  s.cadreAbs = abs;
  s.cadreGrants = grants;
  s.settings = { ...s.settings, cadreLeaveRules: rules };
  return s;
};
const ka = (s: AppState, year: number, today?: string) => quotaBalances(s, 'c1', year, undefined, today)[0];
const left = (s: AppState) => [ka(s, 2026).left, ka(s, 2027).left];
const cand = (from: string, to: string, free?: number) => ({ kind: 'ka', from, to, ...(free ? { free } : {}) });

describe('the days of last year go first', () => {
  it('31/12–02/01 with 10 days left from 2026 takes nothing from 2027', () => {
    expect(left(world([JUNE, rec('2026-12-31', '2027-01-02')]))).toEqual([7, 30]);
  });
  it('the holidays at the end are the free ones, so the day that counts is 31/12', () => {
    const s = world([JUNE]);
    const free = proposedCadreFree(s.settings, 'ka', '2026-12-31', '2027-01-02');
    expect(free).toBe(2);
    expect(left(world([JUNE, rec('2026-12-31', '2027-01-02', free)]))).toEqual([9, 30]);
    // also with nothing left from 2026: the day belongs to 2026
    expect(left(world([rec('2026-06-01', '2026-06-30'), rec('2026-12-31', '2027-01-02', free)]))).toEqual([-1, 30]);
  });
  it('when they are used up, the new year pays the rest', () => {
    expect(left(world([JUNE, rec('2026-12-28', '2027-01-14')]))).toEqual([0, 22]);
  });
  it('a leave that is all in January takes them too', () => {
    expect(left(world([JUNE, rec('2027-01-11', '2027-01-15')]))).toEqual([5, 30]);
  });
  it('they hold up to 31/01: the days after it are of the new year', () => {
    expect(left(world([JUNE, rec('2027-01-28', '2027-02-03')]))).toEqual([6, 27]);
    expect(left(world([JUNE, rec('2027-02-01', '2027-02-05')]))).toEqual([10, 25]);
  });
  it('the last day is a setting; without one they hold all the year', () => {
    const abs = [JUNE, rec('2027-03-29', '2027-04-02')];
    expect(left(world(abs, [], { ka: { carryUntil: '03-31' } }))).toEqual([7, 28]);
    expect(left(world(abs, [], { ka: { carryUntil: null } }))).toEqual([5, 30]);
  });
  it('working days: only the working days of January are paid by last year', () => {
    const s = world([JUNE, rec('2026-12-31', '2027-01-05')]);
    s.settings = { ...s.settings, cadreLeave: { count: 'working' } };
    // June: 14 working days (01/06 is the holiday of Αγίου Πνεύματος); then 31/12, 04/01 and 05/01
    expect(left(s)).toEqual([30 - 14 - 3, 30]);
  });
  it('the ΑΜΔ takes nothing from last year', () => {
    const s = world([JUNE, rec('2026-12-31', '2027-01-02', 0, 'amd')]);
    expect([2026, 2027].map((y) => quotaBalances(s, 'c1', y)[1].left)).toEqual([9, 8]);
  });
  it('what 2027 leaves goes to 2028, but the unused days of 2026 do not', () => {
    const s = world([JUNE, rec('2027-05-03', '2027-05-29'), rec('2028-01-10', '2028-01-14')]);
    expect([2026, 2027, 2028].map((y) => ka(s, y).left)).toEqual([10, 0, 28]);
  });
  it('a member with nothing written in the old year gets no days from it', () => {
    expect(left(world([rec('2027-01-11', '2027-01-15')]))).toEqual([30, 25]);
  });
});

describe('what the screens and the Excel show', () => {
  const s = world([JUNE, rec('2027-01-11', '2027-01-13')]);
  it('up to the last day the new year also counts what is left from the old one', () => {
    expect(ka(s, 2027, '2027-01-20')).toMatchObject({ carry: 10, entitled: 40, used: 3, left: 37 });
    expect(ka(s, 2027, '2027-02-01')).toMatchObject({ carry: 3, entitled: 33, used: 3, left: 30 });
    expect(ka(s, 2027).prev).toEqual({ counted: 10, days: 10, used: 3, typed: false, until: '2027-01-31' });
    expect(ka(s, 2026)).toMatchObject({ used: 23, left: 7, next: 3 });
  });
  it('the list and the Excel follow it', () => {
    expect(cadreSummary(s, man as never, 2027, '2027-01-20').quotas[0].left).toBe(37);
    const one = leaveSheets(s, 2027, '2027-02-01', 'c1').find((x) => x.name === 'ΑΔΕΙΕΣ ΣΤΕΛΕΧΟΥΣ');
    expect(one?.rows[0]).toEqual(['Κανονική άδεια', 33, 3, 30]);
  });
});

describe('the leave window', () => {
  it('says which year pays', () => {
    const s = world([JUNE]);
    expect(leavePaidBy(s, 'c1', cand('2026-12-28', '2027-01-14'))).toEqual([
      { year: 2026, days: 10 },
      { year: 2027, days: 8 },
    ]);
    expect(leavePaidText(s, 'c1', cand('2026-12-31', '2027-01-02', 2))).toBe('Μετρά: 1 μέρα από το 2026.');
    expect(leavePaidText(s, 'c1', cand('2027-01-28', '2027-02-03'))).toBe('Μετρά: 4 μέρες από το 2026, 3 από το 2027.');
    expect(leavePaidText(s, 'c1', cand('2027-03-01', '2027-03-05'))).toBeNull();
    expect(leavePaidText(s, 'c1', { ...cand('2026-12-31', '2027-01-02'), kind: 'amd' })).toBeNull();
  });
  it('a correction of the same leave does not count it twice', () => {
    const old = rec('2026-12-31', '2027-01-02');
    const s = world([JUNE, old]);
    expect(leavePaidBy(s, 'c1', { ...cand('2026-12-31', '2027-01-04'), id: old.id })).toEqual([
      { year: 2026, days: 5 },
    ]);
  });
  it('warns for 2027 when a late leave of December takes the days January had used', () => {
    const jan = rec('2027-01-04', '2027-01-13');
    const s = world([JUNE, jan, rec('2027-05-03', '2027-06-01')]);
    expect(left(s)).toEqual([0, 0]);
    expect(leaveOverdraft(s, 'c1', cand('2026-12-07', '2026-12-11'))).toEqual([
      { name: 'Κανονική άδεια', year: 2027, left: -5 },
    ]);
  });
  it('says that last year’s days have ended when the leave would need them', () => {
    const s = world([JUNE, rec('2027-03-01', '2027-03-30')]);
    expect(cadreLeaveNotes(s, 'c1', cand('2027-05-03', '2027-05-07'))).toContain(
      'Οι 10 μέρες από πέρσι ίσχυαν ως 31/01.',
    );
  });
});

describe('a member who was already counted on the wrong year', () => {
  // as an older version wrote it: the leave and, to give the lost day back, a number written by hand
  const leave = rec('2026-12-31', '2027-01-02', 2);
  it('is right with the stored leave as it is', () => {
    const s = world([JUNE, leave]);
    expect(left(s)).toEqual([9, 30]);
    expect(s.cadreAbs[1]).toEqual(leave);
  });
  it('a number written by hand wins, and «Όπως τις μετρά η εφαρμογή» (its delete) brings the count back', () => {
    const g = typed(1);
    const s = world([JUNE, leave, rec('2027-01-11', '2027-01-15')], [g]);
    expect(left(s)).toEqual([8, 26]);
    expect(ka(s, 2027).prev).toMatchObject({ counted: 9, days: 1, typed: true });
    const fixed = run(s, { t: 'deleteCadreGrant', id: g.id });
    expect(left(fixed)).toEqual([4, 30]);
    expect(fixed.cadreAbs).toEqual(s.cadreAbs);
  });
  it('the clerk can write 0, only for the days of last year', () => {
    const s = world([JUNE, rec('2027-01-11', '2027-01-15')]);
    const { id: _id, ...grant } = typed(0);
    expect(left(run(s, { t: 'saveCadreGrant', grant }))).toEqual([10, 25]);
    expect(() => run(s, { t: 'saveCadreGrant', grant: { ...grant, kind: 'extra' } })).toThrow('όχι 0');
  });
  it('a number by hand above the count never takes the old year below 0', () => {
    expect(left(world([JUNE, rec('2027-01-04', '2027-01-15')], [typed(12)]))).toEqual([0, 30]);
  });
});
