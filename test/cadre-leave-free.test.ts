// The days of a cadre leave that are not charged (ΦΕΚ proposal 8): the balance, New Year, and every cut. Made-up names.
import { describe, expect, it } from 'vitest';
import { leaveOverdraft, quotaBalances } from '../src/core/cadre/balance';
import { daysInYear, keepOutside, proposedCadreFree } from '../src/core/cadre/leaveDays';
import { clearRange } from '../src/core/cadre/plan';
import type { CadreAbs } from '../src/core/model/cadreRecord';
import { emptyState, type AppState } from '../src/core/model/state';
import { apply, type Command } from '../src/shared/commands';

let n = 0;
const ctx = () => ({ today: '2026-12-23', newId: () => 'n' + ++n });
// 05/12–13/12/2026 starts on Saturday and ends on Sunday
const FROM = '2026-12-05';
const TO = '2026-12-13';
const rec = (from: string, to: string, free?: number): CadreAbs => ({
  id: 'a1',
  cid: 'c1',
  kind: 'ka',
  from,
  to,
  ...(free ? { free } : {}),
});
const man = { id: 'c1', last: 'ΔΟΚΙΜΟΣ', first: 'Βήτα', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', active: true, order: 0 };
const world = (abs: CadreAbs[] = []): AppState => {
  const s = emptyState();
  s.cadreList = [man] as never;
  s.cadreAbs = abs;
  return s;
};
const run = (s: AppState, c: unknown) => apply(s, c as Command, ctx()).state;

describe('the free days of a new leave', () => {
  const s = world().settings;
  it('are the weekends at both ends, only for a kind that has them, only with calendar days', () => {
    expect(proposedCadreFree(s, 'ka', FROM, TO)).toBe(4);
    expect(proposedCadreFree(s, 'amd', FROM, TO)).toBe(0);
    expect(proposedCadreFree({ ...s, cadreLeave: { count: 'working' } as never }, 'ka', FROM, TO)).toBe(0);
  });
});

describe('charged days', () => {
  const s = world().settings;
  it('are the days less the free ones; an old record is charged whole', () => {
    expect(daysInYear(rec(FROM, TO, 4), 2026, 'calendar', s)).toBe(5);
    expect(daysInYear(rec(FROM, TO), 2026, 'calendar', s)).toBe(9);
    expect(daysInYear(rec(FROM, TO, 4), 2026, 'working', s)).toBe(5);
  });
  it('over New Year the free days are taken first from the first year, never below 0', () => {
    const a = rec('2026-12-30', '2027-01-05', 4);
    expect(daysInYear(a, 2026, 'calendar', s)).toBe(0);
    expect(daysInYear(a, 2027, 'calendar', s)).toBe(3);
  });
  it('reach the balance and the overdraft', () => {
    const w = world([rec(FROM, TO, 4)]);
    expect(quotaBalances(w, 'c1', 2026)[0].used).toBe(5);
    const long = { kind: 'ka', from: '2026-03-02', to: '2026-03-27' };
    expect(leaveOverdraft(w, 'c1', long)[0].left).toBe(-1);
    expect(leaveOverdraft(w, 'c1', { ...long, free: 1 })).toEqual([]);
  });
});

describe('every cut counts the free days again', () => {
  const s = world().settings;
  it('the parts left around a new record never have more than the whole had', () => {
    const parts = keepOutside(s, [rec(FROM, TO, 4)], { from: '2026-12-09', to: '2026-12-09' });
    expect(parts.map((p) => [p.from, p.to, p.free || 0])).toEqual([
      ['2026-12-05', '2026-12-08', 2],
      ['2026-12-10', '2026-12-13', 2],
    ]);
  });
  it('a new status of the window cuts the old leave', () => {
    const abs = { cid: 'c1', kind: 'nos', from: '2026-12-07', to: TO };
    const out = run(world([rec(FROM, TO, 4)]), { t: 'addCadreAbs', abs, replace: true });
    expect(out.cadreAbs.find((a) => a.kind === 'ka')).toMatchObject({ to: '2026-12-06', free: 2 });
  });
  it('«Σβήσε» of the plan', () => {
    const r = clearRange(world([rec(FROM, TO, 4)]), 'c1', '2026-12-05', '2026-12-06', ctx().newId);
    expect(r.cadreAbs[0]).toMatchObject({ from: '2026-12-07', free: 2 });
  });
  it('the command keeps a whole number, never more than the days', () => {
    const add = (free: number) => {
      const abs = { cid: 'c1', kind: 'ka', from: FROM, to: '2026-12-06', free };
      return run(world(), { t: 'addCadreAbs', abs }).cadreAbs[0];
    };
    expect(add(9).free).toBe(2);
    expect('free' in add(0)).toBe(false);
  });
});
