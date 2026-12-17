// L25.16: the five rules of «Η εικόνα της Ίλης» on fixed states and fixed days.
//
// Purpose: each rule gives the expected sentence and numbers; a rule that is off, a threshold that is not reached and 0 rooms
//   give nothing; a hidden finding stays hidden until its numbers change; the order is bad first.
// Does NOT: draw anything (analyses-findings-screen.test.ts) or time anything (analytics-findings-perf.test.ts).
import { describe, expect, it } from 'vitest';
import { limitFinding, oldOffices, type LimitInput } from '../src/core/analytics/findingsMore';
import { emptyTomorrow, noDuty, roomMean, stateFindings } from '../src/core/analytics/findingsState';
import { sortFindings, splitHidden, type Finding } from '../src/core/analytics/findingTypes';
import { hideKey, readRule, ruleSet, RULE_DEFAULTS, type RuleDef, type RuleSet } from '../src/core/analytics/ruleDefs';
import { postsOn, postsOf } from '../src/core/duty/posts';
import { emptyState, type AppState } from '../src/core/model/state';
import type { UnitSumLine } from '../src/core/org/unitSum';
import { person } from './support/analyses-people-world';

const TODAY = '2026-12-15'; // a Tuesday
const TOMORROW = '2026-12-16';
const set = (rule: keyof typeof RULE_DEFAULTS, o: Partial<RuleSet> = {}): RuleSet => ({ ...RULE_DEFAULTS[rule], ...o });
const seatKeys = (s: AppState): string[] => postsOf(s.settings).map((p) => p.k);

describe('empty seats tomorrow', () => {
  it('counts the seats of tomorrow with nobody, by service, in the words of the screens', () => {
    const s = emptyState();
    s.people = [person(1)];
    const all = postsOn(s.settings, TOMORROW).length;
    expect(all).toBeGreaterThan(3);
    const [f] = emptyTomorrow(s, TODAY, set('emptyTomorrow'));
    expect(f.sentence.startsWith('Αύριο, Τετ 16/12, μένουν ' + all + ' κενές θέσεις: ')).toBe(true);
    expect(f.tone).toBe('bad');
    expect(f.bars?.reduce((t, b) => t + b.value, 0)).toBe(all);
    expect(f.act).toEqual({ t: 'guard', day: TOMORROW });
    expect(f.key).toBe('emptyTomorrow:' + TOMORROW);
  });
  it('says «μένει 1 κενή θέση» for one and nothing when every seat is filled', () => {
    const s = emptyState();
    s.people = [person(1)];
    const seats = seatKeys(s);
    s.guards[TOMORROW] = Object.fromEntries(seats.slice(1).map((k) => [k, 1]));
    const [f] = emptyTomorrow(s, TODAY, set('emptyTomorrow'));
    expect(f.sentence).toMatch(/^Αύριο, Τετ 16\/12, μένει 1 κενή θέση: /);
    s.guards[TOMORROW] = Object.fromEntries(seats.map((k) => [k, 1]));
    expect(emptyTomorrow(s, TODAY, set('emptyTomorrow'))).toEqual([]);
  });
  it("a bigger threshold hides it, a rule that is off gives nothing, the tone is the user's", () => {
    const s = emptyState();
    s.people = [person(1)];
    const seats = seatKeys(s);
    s.guards[TOMORROW] = Object.fromEntries(seats.slice(2).map((k) => [k, 1]));
    expect(emptyTomorrow(s, TODAY, set('emptyTomorrow', { num: 2 }))).toHaveLength(1);
    expect(emptyTomorrow(s, TODAY, set('emptyTomorrow', { num: 3 }))).toEqual([]);
    expect(stateFindings('emptyTomorrow', s, TODAY, set('emptyTomorrow', { on: false }))).toEqual([]);
    expect(emptyTomorrow(s, TODAY, set('emptyTomorrow', { tone: 'warn' }))[0].tone).toBe('warn');
  });
});

/** Rooms 1..4 with three soldiers each; room 1 did 12 duties this month, the others 6 each. */
function roomWorld(): AppState {
  const s = emptyState();
  s.people = Array.from({ length: 12 }, (_, i) => person(i + 1, { room: Math.floor(i / 3) + 1 }));
  const seats = seatKeys(s);
  for (let d = 1; d <= 12; d++) {
    const day = '2026-12-' + String(d).padStart(2, '0');
    s.guards[day] = { [seats[0]]: 1 };
    if (d <= 6) {
      s.guards[day][seats[1]] = 4;
      s.guards[day][seats[2]] = 7;
      s.guards[day][seats[3]] = 10;
    }
  }
  // a duty of last month does not count
  s.guards['2026-11-30'] = { [seats[0]]: 4 };
  return s;
}
describe('a room above the mean', () => {
  it('names the room, its duties, the distance from the mean of the rooms and the people', () => {
    const [f] = roomMean(roomWorld(), TODAY, set('roomMean'));
    expect(f.sentence).toBe(
      'Ο θάλαμος Θ1 έκανε 4,0 υπηρεσίες ανά άτομο, ο μέσος όρος των θαλάμων είναι 2,5.',
    );
    expect(f.tone).toBe('warn');
    expect(f.bars?.map((b) => [b.label, b.value])).toEqual([
      ['Θ1', 4],
      ['Θ2', 2],
      ['Θ3', 2],
      ['Θ4', 2],
    ]);
    expect(f.mean).toBe(2.5);
    expect(f.sig).toBe('4:2.5');
    expect(f.who).toEqual(['p:1']);
    expect(f.why.lines[0]).toBe('Περίοδος: 01/12 ως 15/12 (ο μήνας ως σήμερα)');
    expect(f.key).toBe('roomMean:1');
  });
  it('shows up and goes away with the threshold (10% of 2,5 = 2,75; 60% = 4)', () => {
    expect(roomMean(roomWorld(), TODAY, set('roomMean', { num: 60 }))).toHaveLength(1);
    expect(roomMean(roomWorld(), TODAY, set('roomMean', { num: 61 }))).toEqual([]);
  });
  it('never fires with 0 rooms, with one room, or when no room is above', () => {
    const s = roomWorld();
    s.settings = { ...s.settings, rooms: { n: 0, per: 4 } };
    expect(roomMean(s, TODAY, set('roomMean'))).toEqual([]);
    const one = roomWorld();
    one.people = one.people.map((p) => ({ ...p, room: 1 }));
    expect(roomMean(one, TODAY, set('roomMean'))).toEqual([]);
    const even = roomWorld();
    even.guards = {};
    expect(roomMean(even, TODAY, set('roomMean'))).toEqual([]);
  });
  it('uses the own name of a room', () => {
    const s = roomWorld();
    s.settings = { ...s.settings, rooms: { n: 8, per: 4, names: ['Αετοί'] } };
    expect(roomMean(s, TODAY, set('roomMean'))[0].sentence.startsWith('Ο θάλαμος Αετοί έκανε 4,0 υπηρεσίες ανά άτομο')).toBe(true);
  });
});

describe('a room above the mean, per man', () => {
  it('a big room with the same duties per man is not above the mean', () => {
    const s = emptyState();
    // room 1 has 6 men and 12 duties, room 2 has 3 men and 6 duties: 2 each per man
    s.people = [
      ...Array.from({ length: 6 }, (_, i) => person(i + 1, { room: 1 })),
      ...Array.from({ length: 3 }, (_, i) => person(i + 7, { room: 2 })),
    ];
    const seats = seatKeys(s);
    for (let d = 1; d <= 6; d++) {
      const day = '2026-12-' + String(d).padStart(2, '0');
      s.guards[day] = { [seats[0]]: 1, [seats[1]]: 2, [seats[2]]: 7 };
    }
    expect(roomMean(s, TODAY, set('roomMean'))).toEqual([]);
  });
  it('a room with no man who can do duties is skipped', () => {
    const s = roomWorld();
    s.people = s.people.map((p) => (p.room === 4 ? { ...p, active: false } : p));
    s.caps[4] = { none: 'Καμία υπηρεσία' };
    const [f] = roomMean(s, TODAY, set('roomMean'));
    expect(f.bars?.map((b) => b.label)).toEqual(['Θ1', 'Θ2', 'Θ3']);
  });
});

describe('soldiers with no duty for many days', () => {
  function world(): AppState {
    const s = emptyState();
    s.people = [
      person(1), // duty on the 10th: inside the 10 days
      person(2), // last duty 01/12: 14 days
      person(3), // no duty ever
      person(4), // «Καμία υπηρεσία»
      person(5, { skips: [{ id: 'k', from: '2026-12-10', to: '2026-12-20' }] }), // an exception today
      person(6), // on leave the whole window
      person(7, { inOn: '2026-12-12' }), // arrived inside the window
      person(8, { active: false }),
    ];
    const seats = seatKeys(s);
    s.guards['2026-12-10'] = { [seats[0]]: 1 };
    s.guards['2026-12-01'] = { [seats[0]]: 2 };
    s.caps[4] = { none: 'Καμία υπηρεσία' };
    s.statuses = [{ id: 'l', pid: 6, type: 'LEAVE', from: '2026-12-01', to: '2026-12-20' }];
    return s;
  }
  it('lists who has none, the longest first, without those who cannot', () => {
    const [f] = noDuty(world(), TODAY, set('noDuty'));
    expect(f.sentence).toBe('2 στρατιώτες δεν έχουν κάνει υπηρεσία εδώ και 10+ μέρες.');
    expect(f.lines).toEqual(['ΕΠΩΝΥΜΟ3 Ο. (καμία ακόμα)', 'ΕΠΩΝΥΜΟ2 Ο. (14 μέρες)']);
    expect(f.who).toEqual(['p:3', 'p:2']);
    expect(f.tone).toBe('warn');
  });
  it('changes with the days, with the number of people, and with «και N ακόμα»', () => {
    // 3 days: man 1 (last duty on the 10th) and man 7 (arrived on the 12th, before the window) count too
    expect(noDuty(world(), TODAY, set('noDuty', { days: 3 }))[0].sentence).toBe(
      '4 στρατιώτες δεν έχουν κάνει υπηρεσία εδώ και 3+ μέρες.',
    );
    expect(noDuty(world(), TODAY, set('noDuty', { num: 3 }))).toEqual([]);
    const s = world();
    s.people = [...s.people, ...Array.from({ length: 6 }, (_, i) => person(20 + i))];
    const f = noDuty(s, TODAY, set('noDuty'))[0];
    expect(f.lines).toHaveLength(5);
    expect(f.lines?.[4]).toBe('και 4 ακόμα');
    expect(f.sentence).toBe('8 στρατιώτες δεν έχουν κάνει υπηρεσία εδώ και 10+ μέρες.');
  });
  it('says «1 στρατιώτης» for one and nothing for none', () => {
    const s = world();
    s.people = s.people.filter((p) => p.id === 3);
    expect(noDuty(s, TODAY, set('noDuty'))[0].sentence).toBe('1 στρατιώτης δεν έχει κάνει υπηρεσία εδώ και 10+ μέρες.');
    s.people = [];
    expect(noDuty(s, TODAY, set('noDuty'))).toEqual([]);
  });
});

describe('a measure on the wrong side of its limit', () => {
  const x = (o: Partial<LimitInput> = {}): LimitInput => ({
    id: 'cat:avail',
    name: 'Διαθέσιμοι',
    per: 'day',
    limit: { value: 90, side: 'min' },
    unit: '%',
    value: 87,
    range: { from: '2026-12-01', to: TODAY },
    ...o,
  });
  it('speaks for a minimum that is not reached and a maximum that is passed', () => {
    const f = limitFinding(x(), set('measureLimit')) as Finding;
    expect(f.sentence).toBe('Διαθέσιμοι: 87% στις 15/12, κάτω από το όριό σου 90%.');
    expect(f.act).toEqual({ t: 'measure', id: 'cat:avail' });
    expect(f.tone).toBe('bad');
    const g = limitFinding(
      x({ per: 'period', value: 12, unit: '', limit: { value: 10, side: 'max' } }),
      set('measureLimit'),
    ) as Finding;
    expect(g.sentence).toBe('Διαθέσιμοι: 12 από 01/12 ως 15/12, πάνω από το όριό σου 10.');
  });
  it('is quiet on the limit, inside it, with no answer, or when the rule is off', () => {
    expect(limitFinding(x({ value: 90 }), set('measureLimit'))).toBeNull();
    expect(limitFinding(x({ value: 95 }), set('measureLimit'))).toBeNull();
    expect(limitFinding(x({ value: null }), set('measureLimit'))).toBeNull();
    expect(limitFinding(x(), set('measureLimit', { on: false }))).toBeNull();
  });
});

describe('offices with old data', () => {
  const line = (id: string, name: string, at: string | null): UnitSumLine => ({
    office: { id, name, level: 'company' },
    row: at ? { total: 10, apo: 1, kol: 1, avail: 8, guardsN: 0 } : null,
    ...(at ? { last: { at, file: 'x.gil' } } : {}),
  });
  it('lists the offices whose newest package is older than the days, with the words of the paper', () => {
    const f = oldOffices(
      [
        line('a', '3ος Λόχος', '2026-12-05 08:00'),
        line('b', '2ος Λόχος', '2026-12-14 08:00'),
        line('c', 'Χωρίς', null),
      ],
      TODAY,
      set('oldOffice'),
    ) as Finding;
    expect(f.sentence).toBe('1 γραφείο έχει παλιά στοιχεία.');
    expect(f.lines).toEqual(['Για τον 3ο Λόχο τα νούμερα είναι της 05/12.']);
    expect(f.bars).toEqual([{ label: '3ος Λόχος', value: 10, mark: true }]);
    expect(f.act).toEqual({ t: 'exchange' });
  });
  it('is quiet when every office is within the days', () => {
    expect(oldOffices([line('a', 'Α', '2026-12-13 08:00')], TODAY, set('oldOffice'))).toBeNull();
    expect(oldOffices([line('a', 'Α', '2026-12-05 08:00')], TODAY, set('oldOffice', { days: 10 }))).toBeNull();
    expect(oldOffices([line('a', 'Α', '2026-12-05 08:00')], TODAY, set('oldOffice', { on: false }))).toBeNull();
  });
});

describe('order, hiding and the stored numbers', () => {
  const f = (key: string, tone: Finding['tone'], sig = '1'): Finding => ({
    rule: 'noDuty',
    key,
    sig,
    tone,
    sentence: key,
    act: { t: 'who' },
    actLabel: '',
    why: { rule: '', lines: [] },
  });
  it('puts bad first and keeps the order inside a tone', () => {
    expect(
      sortFindings([f('a', 'warn'), f('b', 'bad'), f('c', 'ok'), f('d', 'warn'), f('e', 'bad')]).map((x) => x.key),
    ).toEqual(['b', 'e', 'a', 'd', 'c']);
  });
  it('hides a finding until its numbers change', () => {
    const one = f('noDuty', 'warn', '5');
    const defs: RuleDef[] = [{ id: 'rule:noDuty', kind: 'rule', rule: 'noDuty', on: true, hide: [hideKey(one)] }];
    expect(splitHidden([one], defs)).toEqual({ shown: [], hidden: [one] });
    expect(splitHidden([f('noDuty', 'warn', '6')], defs).shown).toHaveLength(1);
  });
  it('a rule with no stored entry has the defaults; a stored one changes only what it says', () => {
    expect(ruleSet([], 'noDuty')).toEqual(RULE_DEFAULTS.noDuty);
    const d = readRule({ rule: 'noDuty', on: false, days: 20, tone: 'bad' }) as RuleDef;
    expect(ruleSet([d], 'noDuty')).toEqual({ on: false, num: 1, days: 20, tone: 'bad', hide: [] });
  });
});
