// G1 + G2 part 1: leave rules, ΤΑΠ months and reminders, common limit, discharge day (pure core, fixed days).
import { describe, expect, it } from 'vitest';
import { balanceOf, borderMonths, commonLimit, rightOf, usedDays } from '../src/core/leaves/balance';
import { leaveCheck, leaveLeft } from '../src/core/leaves/check';
import { KAN_KEY, leaveFacts } from '../src/core/leaves/facts';
import { dischargeDay } from '../src/core/leaves/discharge';
import { addMonths, fullMonths } from '../src/core/leaves/months';
import { kindKey, leaveKeyOf, rulesOf, ruleOf, TAP_KEY } from '../src/core/leaves/rules';
import { enlistOf, notServiceDays, serveMonths } from '../src/core/leaves/service';
import { tapNext, tapReminders } from '../src/core/leaves/tap';
import { readLeaveRule } from '../src/core/model/leaveRule';
import type { Person } from '../src/core/model/person';
import { emptyState } from '../src/core/model/state';
import type { AppState } from '../src/core/model/state';
import type { Status, TypeKey } from '../src/core/model/status';
import { TAP_LEAVE, listRows } from '../src/core/people/ranks';
import { userItem } from '../src/core/people/hkRows';
import { personDischarge } from '../src/core/people/unitMode';

const man = (x: Partial<Person> = {}): Person =>
  ({ id: 1, last: 'ΝΙΚΑΣ', first: 'Αντώνης', rank: 'ΣΤΡ', active: true, ...x }) as Person;
let n = 0;
const st = (type: TypeKey, from: string, to: string, x: Partial<Status> = {}): Status =>
  ({ id: 's' + ++n, pid: 1, type, from, to, ...x }) as Status;
const world = (p: Person, statuses: Status[] = [], set: Partial<AppState['settings']> = {}): AppState => {
  const s = emptyState();
  s.people = [p];
  s.statuses = statuses;
  s.settings = { ...s.settings, ...set };
  return s;
};
const TODAY = '2027-10-01';

describe('month arithmetic', () => {
  it('keeps the day and cuts to the last day of a short month', () => {
    expect(addMonths('2027-01-16', 8)).toBe('2027-09-16');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2027-03-31', 1)).toBe('2027-04-30');
    expect(addMonths('2027-01-31', 12)).toBe('2028-01-31');
    expect(addMonths('2027-03-16', -2)).toBe('2027-01-16');
  });
  it('counts full months', () => {
    expect(fullMonths('2027-01-16', '2027-02-15')).toBe(1);
    expect(fullMonths('2027-01-16', '2027-02-14')).toBe(0);
    expect(fullMonths('2027-01-16', '2027-01-10')).toBe(0);
    expect(fullMonths('2027-01-31', '2027-02-27')).toBe(1);
    expect(fullMonths('2027-01-16', '2027-09-16')).toBe(8);
  });
});

describe('keys, rules and readers', () => {
  it('names the key of a leave status', () => {
    expect(leaveKeyOf({ type: 'LEAVE' })).toBe(kindKey('Κανονική'));
    expect(leaveKeyOf({ type: 'LEAVE', kind: 'Κανονική άδεια' })).toBe(kindKey('Κανονική'));
    expect(leaveKeyOf({ type: 'HON' })).toBe('t:HON');
    expect(leaveKeyOf({ type: 'SICK' })).toBe('t:SICK');
    expect(leaveKeyOf({ type: 'PUN' })).toBeNull();
  });
  it('has the ΚΥΑ defaults and lets the clerk change them', () => {
    const s = emptyState().settings;
    const k = ruleOf(s, kindKey('Κανονική'));
    expect(k.earn).toEqual({ k: 'per', days: 3, months: 2, rest: true });
    expect(k.max).toBe(30);
    expect(k.inLimit).toBe(true);
    expect(ruleOf(s, 't:SICK').asService).toEqual({ days: 3, months: 2, rest: true });
    expect(ruleOf(s, 't:HON')).toMatchObject({ max: 40, inLimit: false });
    expect(ruleOf(s, kindKey('ΑΜΔ'))).toMatchObject({ earn: { k: 'none' }, inLimit: false });
    const own = { ...s, leaveRules: { [kindKey('Κανονική')]: { max: 20, inLimit: false } } };
    expect(ruleOf(own, kindKey('Κανονική'))).toMatchObject({ max: 20, inLimit: false, earn: { k: 'per', days: 3 } });
  });
  it('lists ΤΑΠ only with the border switch, and the own kinds', () => {
    const s = emptyState().settings;
    expect(rulesOf(s)[TAP_KEY]).toBeUndefined();
    expect(rulesOf({ ...s, border: { from: '2026-01-01' } })[TAP_KEY].earn).toEqual({ k: 'border', days: 2 });
    const own = { ...s, lists: { leaveKinds: { add: [{ name: 'Γονική', col: 'eid' }] } } };
    expect(rulesOf(own)[kindKey('Γονική')]).toMatchObject({ earn: { k: 'none' }, inLimit: false });
  });
  it('the ready ΤΑΠ kind shows only while the unit is in a border area', () => {
    expect(listRows(undefined, 'leaveKinds').some((r) => r.name === 'ΤΑΠ')).toBe(false);
    const row = listRows(undefined, 'leaveKinds', { border: true }).find((r) => r.name === 'ΤΑΠ');
    expect(row).toMatchObject({ ready: true, col: 'eid', code: 'Τ.Α.Π' });
    expect(userItem(undefined, 'leaveKinds', 'ΤΑΠ')).toBeUndefined();
    expect(userItem(undefined, 'leaveKinds', 'ΤΑΠ', { border: true })).toBe(TAP_LEAVE);
    const mine = { leaveKinds: { add: [{ name: 'ΤΑΠ', col: 'ka' }] } };
    expect(listRows(mine, 'leaveKinds', { border: true }).filter((r) => r.name === 'ΤΑΠ')).toEqual([
      expect.objectContaining({ col: 'ka', builtin: false }),
    ]);
  });
  it('readers never throw on junk', () => {
    for (const bad of [
      null,
      undefined,
      5,
      'x',
      [],
      { earn: 3 },
      { earn: { k: 'per', days: 'x' } },
      { max: -1, inLimit: 'y' },
    ])
      expect(readLeaveRule(bad)).toEqual({});
    expect(
      readLeaveRule({
        earn: { k: 'border', days: 2 },
        max: 9,
        inLimit: false,
        asService: { days: 3, months: 2 },
        z: 1,
      }),
    ).toEqual({
      earn: { k: 'border', days: 2 },
      max: 9,
      inLimit: false,
      asService: { days: 3, months: 2 },
    });
    const s = world(man(), [], { leaveRules: { 'k:X': 7, 't:SICK': [] } as never });
    expect(ruleOf(s.settings, 't:SICK').max).toBeNull();
    expect(() => rulesOf(s.settings)).not.toThrow();
  });
});

describe('service months and enlistment', () => {
  it('8, 9 or 12 months; missing = 12', () => {
    const serves: (8 | 9 | 12 | undefined)[] = [8, 9, 12, undefined];
    expect(serves.map((serve) => serveMonths({ serve }))).toEqual([8, 9, 12, 12]);
  });
  it('enlist: the card, else the settings ΕΣΣΟ day, else the first of the series month, else null', () => {
    const s = emptyState();
    expect(enlistOf(man({ enlist: '2027-01-16' }), s)).toBe('2027-01-16');
    expect(enlistOf(man({ essos: '2027 Α΄' }), s)).toBe('2027-02-01');
    s.settings.essos = { s: 'Α', y: 2027, from: '2027-02-03' };
    expect(enlistOf(man({ essos: '2027 Α΄' }), s)).toBe('2027-02-03');
    expect(enlistOf(man({ essos: '2027 Β΄' }), s)).toBe('2027-05-01');
    expect(enlistOf(man(), s)).toBeNull();
  });
  it('personDischarge keeps its months for 9, 12 and missing; 8 is 8', () => {
    const at = (serve?: 8 | 9 | 12) => personDischarge({ essos: '2026 Γ΄', serve });
    expect(at(9)).toEqual({ y: 2027, m: 5 });
    expect(at(12)).toEqual({ y: 2027, m: 8 });
    expect(at(undefined)).toEqual({ y: 2027, m: 8 });
    expect(at(8)).toEqual({ y: 2027, m: 4 });
  });
});

describe('days used and rights', () => {
  const k = kindKey('Κανονική');
  it('counts the days of a leave, an open leave to today, and leaveBefore', () => {
    const p = man({ leaveBefore: { [k]: 2 } });
    const s = world(p, [st('LEAVE', '2027-03-01', '2027-03-05'), st('LEAVE', '2027-03-04', '2027-03-06')]);
    expect(usedDays(s, p, k)).toBe(6 + 2);
    const open = world(man(), [st('LEAVE', '2027-09-28', '2027-09-28', { open: true })]);
    expect(usedDays(open, man(), k, TODAY)).toBe(4);
    expect(usedDays(open, man(), k)).toBe(1);
  });
  it('right of the Κανονική: 18 for 12 months, 15 for 9 (ΚΥΑ 2016, άρθρο 29: the month left over counts); now = full periods served', () => {
    const p12 = man({ enlist: '2027-01-16' });
    const p9 = man({ enlist: '2027-01-16', serve: 9 });
    const s = world(p12);
    expect(rightOf(s, p12, k, TODAY)).toEqual({ total: 18, now: 12 });
    expect(rightOf(s, p9, k, TODAY).total).toBe(15);
    expect(rightOf(s, man(), k, TODAY)).toEqual({ total: 18, now: null });
    expect(rightOf(s, p12, 't:HON', TODAY)).toEqual({ total: null, now: null });
  });
  it('common limit is 3 a month of service: 36, 27', () => {
    const s = world(man());
    expect(commonLimit(s, { serve: undefined })).toBe(36);
    expect(commonLimit(s, { serve: 9 })).toBe(27);
    expect(commonLimit(world(man(), [], { leaveCommon: { perMonth: 2 } }), { serve: 9 })).toBe(18);
  });
  it('balance has a row for each kind and the common numbers', () => {
    const p = man({ enlist: '2027-01-16' });
    const s = world(p, [st('LEAVE', '2027-03-01', '2027-03-04'), st('HON', '2027-04-01', '2027-04-02')]);
    const b = balanceOf(s, p, TODAY);
    expect(b.rows.find((r) => r.key === k)).toMatchObject({ used: 4, max: 30, inLimit: true });
    expect(b.rows.find((r) => r.key === 't:HON')).toMatchObject({ used: 2, max: 40, inLimit: false });
    expect(b.common).toEqual({ used: 4, limit: 36 });
  });
});

describe('border months and ΤΑΠ', () => {
  const border = { from: '2026-01-01' };
  const p = man({ enlist: '2027-01-16', inOn: '2027-01-16', serve: 8 });
  it('no switch or a resident = 0 months', () => {
    expect(borderMonths(world(p), p, '2027-05-20')).toBe(0);
    const r = man({ ...p, resident: true });
    expect(borderMonths(world(r, [], { border }), r, '2027-05-20')).toBe(0);
    expect(tapReminders(world(r, [], { border }), r, '2027-05-20')).toEqual([]);
  });
  it('full months from the later day, minus lost days, plus the months before', () => {
    expect(borderMonths(world(p, [], { border }), p, '2027-05-20')).toBe(4);
    expect(borderMonths(world(p, [], { border: { from: '2027-03-01' } }), p, '2027-05-20')).toBe(2);
    expect(borderMonths(world(p, [st('ADK', '2027-02-01', '2027-02-10')], { border }), p, '2027-05-20')).toBe(3);
    expect(borderMonths(world(p, [st('ADK', '2027-02-01', '2027-02-10')], { border }), p, '2027-05-25')).toBe(4);
    const b = man({ ...p, borderBefore: 2 });
    expect(borderMonths(world(b, [], { border }), b, '2027-05-20')).toBe(6);
  });
  it('right of ΤΑΠ is 2 a full month', () => {
    const s = world(p, [], { border });
    expect(rightOf(s, p, TAP_KEY, '2027-05-20').now).toBe(8);
    expect(rightOf(s, p, TAP_KEY, '2027-05-20').total).toBe(16);
  });
  it('reminders: after 2 months and after 4; days taken lower what is owed', () => {
    const s = world(p, [], { border });
    expect(tapReminders(s, p, '2027-03-10')).toEqual([]);
    expect(tapReminders(s, p, '2027-03-20')).toEqual([{ due: '2027-04-15', owed: 4 }]);
    expect(tapReminders(s, p, '2027-05-20')).toEqual([
      { due: '2027-04-15', owed: 4 },
      { due: '2027-06-15', owed: 8 },
    ]);
    // nothing given: the card and «Λήξεις» name the LAST block, with the days of the first one in it
    expect(tapNext(s, p, '2027-05-20')).toEqual({ due: '2027-06-15', owed: 8 });
    const taken = world(p, [st('LEAVE', '2027-04-01', '2027-04-04', { kind: 'ΤΑΠ' })], { border });
    expect(tapReminders(taken, p, '2027-05-20')).toEqual([{ due: '2027-06-15', owed: 4 }]);
    expect(tapNext(taken, p, '2027-05-20')).toEqual({ due: '2027-06-15', owed: 4 });
    expect(
      tapNext(world(p, [st('LEAVE', '2027-04-01', '2027-04-08', { kind: 'ΤΑΠ' })], { border }), p, '2027-05-20'),
    ).toBeNull();
  });
  it('months before his arrival move the first block earlier', () => {
    const b = man({ ...p, borderBefore: 1 });
    expect(tapReminders(world(b, [], { border }), b, '2027-03-20')).toEqual([{ due: '2027-03-15', owed: 4 }]);
  });
});

describe('leaveCheck', () => {
  const k = kindKey('Κανονική');
  const base = { enlist: '2027-01-16', serve: 9 as const };
  it('over his right only warns, in Greek, with the soldier name', () => {
    const p = man(base);
    const s = world(p, [st('LEAVE', '2027-08-01', '2027-08-10')]);
    const v = leaveCheck(s, 1, k, '2027-09-20', '2027-09-25', TODAY);
    expect(v.block).toBeNull();
    expect(v.warn[0]).toBe(
      'ΣΤΡ ΝΙΚΑΣ Α.: με αυτή περνά τις 12 μέρες κανονικής που κέρδισε ως τώρα κατά 4 (σε όλη τη θητεία 15).',
    );
  });
  it('a new man: the line says what he earned so far and the whole service', () => {
    const p = man({ enlist: TODAY, serve: 12 as const });
    const v = leaveCheck(world(p, []), 1, k, TODAY, TODAY, TODAY);
    expect(v.block).toBeNull();
    expect(v.warn[0]).toMatch(
      /^ΣΤΡ ΝΙΚΑΣ Α\.: με αυτή περνά τις 0 μέρες κανονικής που κέρδισε ως τώρα κατά 1 \(σε όλη τη θητεία [1-9]\d*\)\.$/,
    );
  });
  it('over the common limit blocks; overOk allows it with a reason; days cap it', () => {
    const lots = [st('LEAVE', '2027-04-01', '2027-04-26')]; // 26 days, common limit of 9 months = 27
    const deny = leaveCheck(world(man(base), lots), 1, k, '2027-09-20', '2027-09-21', TODAY);
    expect(deny.over).toBe(1);
    expect(deny.block).toBe(
      'ΣΤΡ ΝΙΚΑΣ Α.: με αυτή περνά το κοινό όριο (27) κατά 1. Δεν έχει άδεια να περάσει το όριο.',
    );
    const ok = leaveCheck(
      world(man({ ...base, overOk: { why: 'Θάνατος συγγενή' } }), lots),
      1,
      k,
      '2027-09-20',
      '2027-09-24',
      TODAY,
    );
    expect(ok.block).toBeNull();
    expect(ok.over).toBe(4);
    expect(ok.warn.some((w) => w.endsWith('κατά 1 (επιτρέπεται: Θάνατος συγγενή).'))).toBe(true);
    const cap = man({ ...base, overOk: { why: 'Θάνατος συγγενή', days: 3 } });
    expect(leaveCheck(world(cap, lots), 1, k, '2027-09-20', '2027-09-24', TODAY).block).not.toBeNull();
    expect(leaveCheck(world(cap, lots), 1, k, '2027-09-20', '2027-09-22', TODAY).block).toBeNull();
  });
  it('the most of a kind blocks, a kind with no most does not', () => {
    const s = world(man({ enlist: '2027-01-16' }), [st('HON', '2027-03-01', '2027-04-07')]); // 38 days, most 40
    expect(leaveCheck(s, 1, 't:HON', '2027-05-01', '2027-05-05', TODAY).block).toContain(
      'το όριο (40 μέρες τιμητικής) κατά 3',
    );
    expect(leaveCheck(s, 1, 't:HON', '2027-05-01', '2027-05-02', TODAY).block).toBeNull();
    expect(leaveCheck(s, 1, kindKey('ΑΜΔ'), '2027-05-01', '2027-05-20', TODAY)).toEqual({
      warn: [],
      block: null,
      over: 0,
    });
  });
  it('ΤΑΠ for a resident warns and does not block', () => {
    const r = man({ enlist: '2027-01-16', resident: true });
    const s = world(r, [], { border: { from: '2026-01-01' } });
    const v = leaveCheck(s, 1, TAP_KEY, '2027-05-01', '2027-05-04', '2027-05-20');
    expect(v.block).toBeNull();
    expect(v.warn).toEqual(['ΣΤΡ ΝΙΚΑΣ Α.: μόνιμος κάτοικος της περιοχής, δεν δικαιούται ΤΑΠ. Μπορείς να τη δώσεις.']);
  });
  it('an unknown man gives an empty answer', () => {
    expect(leaveCheck(world(man()), 9, k, '2027-05-01', '2027-05-02', TODAY)).toEqual({
      warn: [],
      block: null,
      over: 0,
    });
  });
});

describe('discharge day', () => {
  it('enlist + months (the day of the απολυτήριο) for 12, 9 and 8 months', () => {
    const s = world(man());
    expect(dischargeDay(s, man({ enlist: '2027-02-01' }))?.on).toBe('2028-02-01');
    expect(dischargeDay(s, man({ enlist: '2027-02-01', serve: 9 }))?.on).toBe('2027-11-01');
    const d = dischargeDay(s, man({ enlist: '2027-01-16', serve: 8 }));
    expect(d?.on).toBe('2027-09-16');
    expect(d?.why).toEqual(['16/01/2027 + 8 μήνες']);
  });
  it('a start on the 31st ends on the last day of a short month', () => {
    expect(dischargeDay(world(man()), man({ enlist: '2027-07-31', serve: 8 }))?.on).toBe('2028-03-31');
    expect(dischargeDay(world(man()), man({ enlist: '2027-01-31', serve: 12 }))?.on).toBe('2028-01-31');
  });
  it('has no day without an enlistment day', () => {
    expect(dischargeDay(world(man()), man())).toBeNull();
    expect(dischargeDay(world(man()), man({ essos: '2027 Α΄' }))?.on).toBe('2028-02-01');
  });
  it('unexcused absence moves it later; the days count once', () => {
    const p = man({ enlist: '2027-01-16', serve: 8 });
    const s = world(p, [st('ADK', '2027-03-01', '2027-03-03'), st('LIP', '2027-03-02', '2027-03-04')]);
    expect(notServiceDays(s, 1, '2027-12-31')).toBe(4);
    const d = dischargeDay(s, p);
    expect(d?.on).toBe('2027-09-20');
    expect(d?.why[1]).toContain('4 μέρες');
  });
  it('Αναρρωτική over 3 days for each 2 months moves it later', () => {
    const p = man({ enlist: '2027-01-16' }); // 12 months: 18 days allowed
    const s = world(p, [st('SICK', '2027-03-01', '2027-03-20')]); // 20 days
    expect(notServiceDays(s, 1, '2027-12-31')).toBe(2);
    expect(dischargeDay(s, p)?.on).toBe('2028-01-18');
    const ok = world(p, [st('SICK', '2027-03-01', '2027-03-18')]);
    expect(dischargeDay(ok, p)?.on).toBe('2028-01-16');
  });
  it('a day typed by hand wins; days are added or taken', () => {
    const s = world(man());
    expect(dischargeDay(s, man({ enlist: '2027-02-01', dischargeFix: { on: '2027-12-24', why: 'απόφαση' } }))).toEqual({
      on: '2027-12-24',
      why: ['Μέρα που γράφτηκε με το χέρι (απόφαση)'],
    });
    expect(dischargeDay(s, man({ enlist: '2027-02-01', dischargeFix: { days: -2, why: 'ΕΣΣΟ' } }))?.on).toBe(
      '2028-01-30',
    );
    expect(dischargeDay(s, man({ enlist: '2027-02-01', dischargeFix: { days: 5 } }))?.on).toBe('2028-02-06');
  });
  it('the list of types that do not count is a setting', () => {
    const p = man({ enlist: '2027-02-01' });
    const s = world(p, [st('NOS', '2027-03-01', '2027-03-10')], { notService: ['NOS'] });
    expect(dischargeDay(s, p)?.on).toBe('2028-02-11');
  });
});

describe('G1 G2 part 3: skipId, asService null, the three numbers', () => {
  const k = kindKey('Κανονική');
  it('a status the window changes is not counted twice (skipId)', () => {
    const p = man({ enlist: '2027-01-16', serve: 9 });
    const a = st('LEAVE', '2027-04-01', '2027-04-26'); // 26 days of 27
    const s = world(p, [a]);
    expect(usedDays(s, p, k, TODAY)).toBe(26);
    expect(usedDays(s, p, k, TODAY, a.id)).toBe(0);
    expect(leaveCheck(s, 1, k, '2027-04-01', '2027-04-27', TODAY).block).not.toBeNull();
    expect(leaveCheck(s, 1, k, '2027-04-01', '2027-04-27', TODAY, a.id).block).toBeNull();
  });
  it('asService null = off, kept by the reader and by the rules', () => {
    expect(readLeaveRule({ asService: null })).toMatchObject({ asService: null });
    const s = emptyState().settings;
    expect(ruleOf(s, 't:SICK').asService).toBeTruthy();
    const off = { ...s, leaveRules: { 't:SICK': { asService: null } } };
    expect(ruleOf(off, 't:SICK').asService).toBeNull();
  });
  it('leaveLeft says what is left now and after this leave', () => {
    const p = man({ enlist: '2027-01-16' });
    const s = world(p, [st('LEAVE', '2027-03-01', '2027-03-10')]); // 10 used of 12 now
    expect(leaveLeft(s, 1, k, '2027-09-20', '2027-09-22', TODAY)).toEqual({ left: 2, after: -1 });
    expect(leaveLeft(s, 1, 't:HON', '2027-09-20', '2027-09-22', TODAY)).toBeNull();
    expect(leaveLeft(s, 99, k, '2027-09-20', '2027-09-22', TODAY)).toBeNull();
  });
  it('leaveFacts: empty with no right, ΤΑΠ and months only in a border unit', () => {
    const p = man({ enlist: '2027-01-16' });
    const plain = leaveFacts(world(p), p, TODAY);
    expect(plain.lvKan).toBe(12);
    expect(plain.lvTap).toBeNull();
    expect(plain.bMonths).toBeNull();
    expect(KAN_KEY).toBe(k);
    const b = world(p, [], { border: { from: '2027-03-01' } });
    const f = leaveFacts(b, p, TODAY);
    expect(f.bMonths).toBe(7);
    expect(f.lvTap).toBe(14);
    const r = man({ enlist: '2027-01-16', resident: true });
    expect(leaveFacts(world(r, [], { border: { from: '2027-03-01' } }), r, TODAY)).toMatchObject({
      lvTap: null,
      bMonths: null,
    });
  });
});
