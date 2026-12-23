// Days of a leave that are not charged (ΦΕΚ proposal 8) and the Αναρρωτική from duty (proposal 10). Made-up names.
import { describe, expect, it } from 'vitest';
import { usedDays } from '../src/core/leaves/balance';
import { dischargeDay } from '../src/core/leaves/discharge';
import { edgeDays, keptFree } from '../src/core/leaves/freeDays';
import { kindKey, SICK_KEY } from '../src/core/leaves/rules';
import type { Person } from '../src/core/model/person';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Status, TypeKey } from '../src/core/model/status';
import { apply, type Command } from '../src/shared/commands';

const TODAY = '2027-01-02';
const man = {
  id: 1,
  last: 'ΔΟΚΙΜΟΣ',
  first: 'Βήτα',
  rank: 'ΣΤΡ',
  active: true,
  serve: 12,
  enlist: '2027-01-10',
} as unknown as Person;
let n = 0;
const st = (type: TypeKey, from: string, to: string, x: Partial<Status> = {}): Status =>
  ({ id: 's' + ++n, pid: 1, type, from, to, ...x }) as Status;
const world = (statuses: Status[] = [], set: Partial<AppState['settings']> = {}, p: Person = man): AppState => {
  const s = emptyState();
  s.people = [p];
  s.statuses = statuses;
  s.settings = { ...s.settings, ...set };
  return s;
};
const run = (s: AppState, c: unknown) => apply(s, c as Command, { today: TODAY, newId: () => 'n' + ++n });
const KAN = kindKey('Κανονική');

describe('edgeDays', () => {
  const s = world().settings;
  it('takes the weekends at both ends, not inside', () => {
    expect(edgeDays(s, '2027-01-09', '2027-01-17')).toEqual(['2027-01-09', '2027-01-10', '2027-01-16', '2027-01-17']);
    expect(edgeDays(s, '2027-01-11', '2027-01-15')).toEqual([]);
  });
  it('adds a holiday next to a weekend, and gives all days when none is working', () => {
    expect(edgeDays(s, '2027-01-04', '2027-01-06')).toEqual(['2027-01-06']);
    expect(edgeDays(s, '2027-01-09', '2027-01-10')).toEqual(['2027-01-09', '2027-01-10']);
  });
});

describe('charged days', () => {
  it('a saved leave with no `free` is charged whole', () => {
    expect(usedDays(world([st('LEAVE', '2027-01-09', '2027-01-17')]), man, KAN)).toBe(9);
    expect(usedDays(world([st('LEAVE', '2027-01-09', '2027-01-17', { free: 4 })]), man, KAN)).toBe(5);
  });
  it('over New Year the free days leave the year of the first day', () => {
    const s = world([st('LEAVE', '2026-12-30', '2027-01-05', { free: 2 })]);
    expect(usedDays(s, man, KAN, TODAY, undefined, { from: '2026-01-01', to: '2026-12-31' })).toBe(0);
    expect(usedDays(s, man, KAN, TODAY, undefined, { from: '2027-01-01', to: '2027-12-31' })).toBe(5);
  });
  it('a shorter leave counts its free days again', () => {
    const s = world().settings;
    const old = st('LEAVE', '2027-01-09', '2027-01-17', { free: 4 });
    expect(keptFree(s, old, { ...old, to: '2027-01-14' }).free).toBe(2);
    const typed = st('LEAVE', '2027-01-09', '2027-01-17', { free: 6 });
    expect(keptFree(s, typed, { ...typed, to: '2027-01-12' }).free).toBe(4);
  });
});

describe('commands', () => {
  const declare = (free?: number) => ({
    t: 'declare',
    cmd: { pids: [1], type: 'LEAVE', kind: 'Κανονική', from: '2027-01-09', to: '2027-01-17', free },
  });
  it('declare keeps free and says it in the history', () => {
    const r = run(world(), declare(4));
    expect(r.state.statuses[0].free).toBe(4);
    expect(r.text).toContain('χρεώνονται 5');
  });
  it('declare without free writes none', () => {
    expect(run(world(), declare()).state.statuses[0]).not.toHaveProperty('free');
  });
  it('an approved request takes the number it is sent', () => {
    let s = run(world(), {
      t: 'addRequest',
      req: {
        pid: 1,
        date: TODAY,
        text: '',
        leave: { type: 'LEAVE', kind: 'Κανονική', from: '2027-01-09', to: '2027-01-17' },
      },
    }).state;
    s = run(s, { t: 'decideRequest', id: s.requests[0].id, ok: true, free: 4 }).state;
    expect(s.statuses[0].free).toBe(4);
  });
});

describe('Αναρρωτική from duty', () => {
  const sick = (onDuty?: true) => world([st('SICK', '2027-03-01', '2027-03-30', onDuty ? { onDuty } : {})]);
  it('does not move the discharge day, and still counts in the leave', () => {
    const plain = dischargeDay(world(), man)!.on;
    expect(dischargeDay(sick(), man)!.on > plain).toBe(true);
    expect(dischargeDay(sick(true), man)!.on).toBe(plain);
    expect(usedDays(sick(true), man, SICK_KEY)).toBe(30);
  });
});
