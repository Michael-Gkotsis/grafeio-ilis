// The numbers of the law (ν. 5265/2026, ΦΕΚ Α΄ 3/10.01.2026· ΚΥΑ ΦΕΚ Β΄ 2808/2016): months of service, the last month of a leave
// right, φυλάκιση over 20 days, the day of discharge (Michael 23/12), and the command `setServe`.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import { rightOf } from '../src/core/leaves/balance';
import { dischargeDay } from '../src/core/leaves/discharge';
import { kindKey } from '../src/core/leaves/rules';
import { newServe, notServiceDays, periodsOf, serveMonths } from '../src/core/leaves/service';
import type { Person } from '../src/core/model/person';
import { readServe, SERVE_CHOICES } from '../src/core/model/serve';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Status, TypeKey } from '../src/core/model/status';

const man = (x: Partial<Person> = {}): Person =>
  ({ id: 1, last: 'ΝΙΚΑΣ', first: 'Αντώνης', rank: 'ΣΤΡ', active: true, ...x }) as Person;
let n = 0;
const st = (type: TypeKey, from: string, to: string, x: Partial<Status> = {}): Status =>
  ({ id: 's' + ++n, pid: 1, type, from, to, ...x }) as Status;
const jail = (from: string, to: string, days?: number) =>
  st('PUN', from, to, { kind: 'Φυλάκιση', ...(days ? { days } : {}) });
const world = (p: Person[], statuses: Status[] = [], set: Partial<AppState['settings']> = {}): AppState => {
  const s = emptyState();
  return { ...s, people: p, statuses, settings: { ...s.settings, ...set } };
};
const CTX = { today: '2026-12-23', newId: () => 'x' + ++n };
const KAN = kindKey('Κανονική');

describe('months of service (άρθρα 202, 246)', () => {
  it('knows 3, 6, 8, 9, 12 and 14; anything else is 12', () => {
    expect(SERVE_CHOICES.map((c) => c.m).sort((a, b) => a - b)).toEqual([3, 6, 8, 9, 12, 14]);
    expect([3, 6, 8, 9, 12, 14, 7, 'x', null, undefined].map(readServe)).toEqual([3, 6, 8, 9, 12, 14, 12, 12, 12, 12]);
    expect(serveMonths({ serve: 6 })).toBe(6);
  });
  it('a new man: 9 in a border unit, 12 elsewhere, or what the unit chose', () => {
    expect(newServe({})).toBe(12);
    expect(newServe({ border: { from: '2026-01-01' } })).toBe(9);
    expect(newServe({ border: { from: '2026-01-01' }, newServe: 8 })).toBe(8);
    expect(newServe({ newServe: 9 })).toBe(9);
  });
  it('setServe: one step for many men; 12 is no field; nothing to change = refused', () => {
    const s = world([man({ serve: 8 }), man({ id: 2, serve: 8 }), man({ id: 3 })]);
    const r = apply(s, { t: 'setServe', pids: [1, 3], serve: 9 }, CTX);
    expect(r.state.people.map((p) => p.serve)).toEqual([9, 8, 9]);
    expect(r.text).toContain('9 μήνες σε 2 στρατιώτες');
    expect('serve' in apply(s, { t: 'setServe', pids: [1], serve: 12 }, CTX).state.people[0]).toBe(false);
    expect(() => apply(s, { t: 'setServe', pids: [1], serve: 8 }, CTX)).toThrow('Διάλεξε στρατιώτες');
  });
});

describe('the month left over counts as a full δίμηνο (ΚΥΑ 2016, άρθρο 29)', () => {
  it('periods with and without the last month', () => {
    expect([8, 9, 12, 14].map((m) => periodsOf(m, 2, true))).toEqual([4, 5, 6, 7]);
    expect(periodsOf(9, 2)).toBe(4);
  });
  it('Κανονική: 12 months 18, 9 months 15, 8 months 12, 6 months 9, 3 months 6', () => {
    const right = (serve: Person['serve']) =>
      rightOf(world([man()]), man({ enlist: '2027-01-16', serve }), KAN, '2027-05-01').total;
    expect([12, 9, 8, 6, 3].map((m) => right(m as Person['serve']))).toEqual([18, 15, 12, 9, 6]);
  });
  it('during the service only full δίμηνα count; the last month counts when the service is complete', () => {
    const p = man({ enlist: '2027-01-16', serve: 9 });
    const now = (d: string) => rightOf(world([p]), p, KAN, d).now;
    expect([now('2027-04-20'), now('2027-09-16'), now('2027-10-16')]).toEqual([3, 12, 15]);
  });
  it('a rule the unit changed itself keeps its own way', () => {
    const own = { leaveRules: { [KAN]: { earn: { k: 'per' as const, days: 3, months: 2 } } } };
    expect(rightOf(world([man()], [], own), man({ enlist: '2027-01-16', serve: 9 }), KAN, '2027-05-01').total).toBe(12);
  });
});

describe('the day of discharge (άρθρο 203)', () => {
  it('Michael 23/12: enlisted 10/02/2026 for 12 months, the απολυτήριο says 10/02/2027', () => {
    expect(dischargeDay(world([man()]), man({ enlist: '2026-02-10' }))?.on).toBe('2027-02-10');
  });
  it('φυλάκιση: 20 days count as service, the ones over them move the day; all his penalties together', () => {
    const p = man({ enlist: '2026-02-10' });
    expect(dischargeDay(world([p], [jail('2026-05-01', '2026-05-20')]), p)?.on).toBe('2027-02-10');
    const two = world([p], [jail('2026-05-01', '2026-05-15'), jail('2026-07-01', '2026-07-10')]); // 15 + 10
    expect(notServiceDays(two, 1, '2026-12-31')).toBe(5);
    const d = dischargeDay(two, p);
    expect(d?.on).toBe('2027-02-15');
    expect(d?.why).toEqual(['10/02/2026 + 12 μήνες', '+ 5 μέρες φυλάκισης πάνω από τις 20']);
  });
  it('another penalty never moves it', () => {
    const p = man({ enlist: '2026-02-10' });
    const s = world([p], [st('PUN', '2026-05-01', '2026-06-20', { kind: 'Κράτηση' })]);
    expect(dischargeDay(s, p)?.on).toBe('2027-02-10');
  });
  it('the unit changes the number, or lets every day count', () => {
    const p = man({ enlist: '2026-02-10' });
    const list = [jail('2026-05-01', '2026-05-25')];
    expect(dischargeDay(world([p], list, { jailFree: 0 }), p)?.on).toBe('2027-03-07');
    expect(dischargeDay(world([p], list, { jailFree: null }), p)?.on).toBe('2027-02-10');
  });
});
