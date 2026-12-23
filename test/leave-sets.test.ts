// Leave rules of an ΕΠΟΠ and an ΟΒΑ in «Στρατιώτες» (ΦΕΚ proposal 5): who follows which rules, the leave year, the numbers of
// ΚΥΑ ΦΕΚ Β΄ 2808/2016 (άρθρα 2, 3 and 42), no common limit, no ΤΑΠ, no conscript discharge day. Only made-up names.
import { describe, expect, it } from 'vitest';
import { balanceOf, rightOf, usedDays } from '../src/core/leaves/balance';
import { leaveCheck, leaveLeft } from '../src/core/leaves/check';
import { dischargeDay } from '../src/core/leaves/discharge';
import { dischargeDays } from '../src/core/leaves/dischargeDays';
import { KAN_KEY, leaveFacts } from '../src/core/leaves/facts';
import { defaultRule, ruleOf, SHORT_KEY, SICK_KEY, TAP_KEY } from '../src/core/leaves/rules';
import { autoLeaveSet, leaveSetOf, yearSpan } from '../src/core/leaves/sets';
import { tapNext } from '../src/core/leaves/tap';
import { readLeaveRule } from '../src/core/model/leaveRule';
import type { Person } from '../src/core/model/person';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Status, TypeKey } from '../src/core/model/status';
import {
  draftOf,
  earnKindsOf,
  forMonthsLine,
  resetCmd,
  resetPlan,
  ruleCmd,
  ruleOfDraft,
  ruleRows,
} from '../src/renderer/features/list-edit/model/leaveRulesView';
import { dischargeBlock } from '../src/renderer/widgets/person-sheet/model/dischargeBlock';
import { leaveBlock, leaveDraft, leavePerson } from '../src/renderer/widgets/person-sheet/model/leaveBlock';

const man = (x: Partial<Person> = {}): Person =>
  ({ id: 1, last: 'ΝΙΚΑΣ', first: 'Αντώνης', rank: 'ΔΝΕΑΣ', origin: 'ΕΠΟΠ', active: true, ...x }) as Person;
let n = 0;
const st = (type: TypeKey, from: string, to: string, x: Partial<Status> = {}): Status =>
  ({ id: 's' + ++n, pid: 1, type, from, to, ...x }) as Status;
const kan = (from: string, to: string) => st('LEAVE', from, to, { kind: 'Κανονική' });
const world = (p: Person, statuses: Status[] = [], set: Partial<AppState['settings']> = {}): AppState => {
  const s = emptyState();
  s.people = [p];
  s.statuses = statuses;
  s.settings = { ...s.settings, ...set };
  return s;
};
const TODAY = '2026-12-23';

describe('whose rules', () => {
  it('goes by the origin and the rank; the choice on the card wins', () => {
    expect(leaveSetOf(man())).toBe('pro');
    expect(leaveSetOf(man({ origin: 'ΟΒΑ' }))).toBe('oba');
    expect(leaveSetOf(man({ origin: '', rank: 'ΣΤΡ' }))).toBe('con');
    expect(leaveSetOf(man({ origin: undefined, rank: 'ΔΝΕΑΣ' }))).toBe('con');
    expect(leaveSetOf(man({ origin: '', rank: 'Στρατιώτης ΟΒΑ' }))).toBe('oba');
    expect(leaveSetOf(man({ origin: '', rank: 'Στρ. ΕΠΟΠ' }))).toBe('pro');
    const p = man({ leaveSet: 'con' });
    expect(leaveSetOf(p)).toBe('con');
    expect(autoLeaveSet(p)).toBe('pro');
  });
  it('a leave year is the calendar year; for an ΟΒΑ it starts on the day of his ανακατάταξη', () => {
    expect(yearSpan({}, 'pro', TODAY)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(yearSpan({}, 'oba', TODAY)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    const e = { enlist: '2025-03-10' };
    expect(yearSpan(e, 'oba', '2026-03-09')).toEqual({ from: '2025-03-10', to: '2026-03-09' });
    expect(yearSpan(e, 'oba', '2026-03-10')).toEqual({ from: '2026-03-10', to: '2027-03-09' });
    expect(yearSpan(e, 'pro', '2026-03-10').from).toBe('2026-01-01');
  });
});

describe('the numbers of the ΚΥΑ', () => {
  it('ΕΠΟΠ: Κανονική 30 each year, last year not counted', () => {
    const s = world(man(), [kan('2025-07-01', '2025-07-20'), kan('2026-07-01', '2026-07-10')]);
    const row = balanceOf(s, s.people[0], TODAY).rows.find((r) => r.key === KAN_KEY)!;
    expect(row).toMatchObject({ used: 10, right: { total: 30, now: 30 }, max: null, inLimit: false });
    expect(usedDays(s, s.people[0], KAN_KEY)).toBe(30); // with no year: all his days
    expect(balanceOf(s, s.people[0], TODAY).common).toBeNull();
  });
  it('ΕΠΟΠ: 5 days for each δίμηνο in the year he came in, 30 from the next', () => {
    const s = world(man({ enlist: '2026-05-01' }));
    expect(rightOf(s, s.people[0], KAN_KEY, '2026-09-15')).toEqual({ total: 20, now: 10 });
    expect(rightOf(s, s.people[0], KAN_KEY, '2027-01-05')).toEqual({ total: 30, now: 30 });
  });
  it('ΟΒΑ: 5 days for each full δίμηνο of each year, Αναρρωτική 30 a year', () => {
    const s = world(man({ origin: 'ΟΒΑ', enlist: '2025-03-10' }));
    expect(rightOf(s, s.people[0], KAN_KEY, '2026-03-09')).toEqual({ total: 30, now: 30 });
    expect(rightOf(s, s.people[0], KAN_KEY, '2026-07-20')).toEqual({ total: 30, now: 10 });
    expect(rightOf(s, s.people[0], SICK_KEY, TODAY)).toEqual({ total: 30, now: 30 });
  });
  it('the days before he came count only in the year he came', () => {
    const s = world(man({ leaveBefore: { [KAN_KEY]: 8 }, inOn: '2025-10-01' }));
    const used = (day: string) => balanceOf(s, s.people[0], day).rows.find((r) => r.key === KAN_KEY)!.used;
    expect(used('2025-12-01')).toBe(8);
    expect(used(TODAY)).toBe(0);
  });
  it('no ΤΑΠ, no conscript discharge day; a day typed by hand stays', () => {
    const border = { border: { from: '2025-01-01' } };
    const s = world(man({ enlist: '2026-01-10', inOn: '2026-01-10' }), [], border);
    expect(tapNext(s, s.people[0], TODAY)).toBeNull();
    expect(leaveFacts(s, s.people[0], TODAY)).toMatchObject({ lvKan: 25, lvTap: null });
    expect(dischargeDay(s, s.people[0])).toBeNull();
    const hand = man({ dischargeFix: { on: '2027-05-01', why: 'παραίτηση' } });
    expect(dischargeDay(world(hand), hand)?.on).toBe('2027-05-01');
    expect(dischargeDays(s, s.people)).toMatchObject({ all: false, groups: [] });
  });
  it('a conscript next to him keeps the conscript rules', () => {
    const p = man({ origin: '', rank: 'ΣΤΡ', enlist: '2026-02-10' });
    const s = world(p);
    expect(rightOf(s, p, KAN_KEY, TODAY)).toEqual({ total: 18, now: 15 });
    expect(balanceOf(s, p, TODAY).common?.limit).toBe(36);
    expect(dischargeDay(s, p)?.on).toBe('2027-02-10');
  });
});

describe('the check of a new leave', () => {
  it('only warns over the right of the year and names the year', () => {
    const s = world(man(), [kan('2026-07-01', '2026-07-25')]);
    const v = leaveCheck(s, 1, KAN_KEY, '2026-12-20', '2026-12-28', TODAY);
    expect(v.block).toBeNull();
    expect(v.warn).toEqual(['ΕΠΟΠ ΔΝΕΑΣ ΝΙΚΑΣ Α.: με αυτή περνά τις 30 μέρες κανονικής του 2026 κατά 4.']);
  });
  it('cuts a leave over New Year between the two years', () => {
    const s = world(man(), [kan('2026-07-01', '2026-07-25')]);
    // 5 days in 2026 (25 + 5 = 30) and 10 in 2027: neither year goes over
    expect(leaveCheck(s, 1, KAN_KEY, '2026-12-27', '2027-01-10', TODAY).warn).toEqual([]);
    expect(leaveCheck(s, 1, KAN_KEY, '2026-12-26', '2027-01-10', TODAY).warn).toHaveLength(1);
    expect(leaveLeft(s, 1, KAN_KEY, '2026-12-27', '2027-01-10', TODAY)).toEqual({ left: 5, after: 0 });
  });
});

describe('the rules of the clerk', () => {
  const base = { ...emptyState().settings };
  it('reads a yearly rule and drops junk', () => {
    expect(readLeaveRule({ earn: { k: 'year', days: 25, grow: 'first' } })?.earn).toEqual({
      k: 'year',
      days: 25,
      grow: 'first',
    });
    expect(readLeaveRule({ earn: { k: 'year', days: 25, grow: 'x' } })?.earn).toEqual({ k: 'year', days: 25 });
  });
  it('a change for the ΕΠΟΠ is stored apart and leaves the conscripts alone; the default leaves no key', () => {
    const row = ruleRows(base, 'pro').find((r) => r.key === KAN_KEY)!;
    expect(row).toMatchObject({ sentence: '30 μέρες τον χρόνο', most: '—', inLimit: false });
    const res = ruleOfDraft({ ...draftOf(row.rule), days: '25' }, row.rule);
    if (!res.ok) throw new Error(res.error);
    const cmd = ruleCmd(base, res.rule, 'pro');
    if (cmd.t !== 'setSettings') throw new Error('setSettings');
    expect(cmd.settings).toEqual({
      leaveSets: { pro: { [KAN_KEY]: { earn: { k: 'year', days: 25, grow: 'first' } } } },
    });
    const now = { ...base, ...cmd.settings };
    expect(ruleOf(now, KAN_KEY, 'pro').earn).toMatchObject({ days: 25 });
    expect(ruleOf(now, KAN_KEY, 'oba').earn).toMatchObject({ days: 30 });
    expect(ruleOf(now, KAN_KEY)).toEqual(ruleOf(base, KAN_KEY));
    expect(resetPlan(now)).toBeNull();
    expect(resetPlan(now, 'pro')).toEqual(['Κανονική: 25 μέρες τον χρόνο → 30 μέρες τον χρόνο']);
    expect((resetCmd(now, 'pro') as { settings: object }).settings).toEqual({ leaveSets: undefined });
    expect((ruleCmd(now, defaultRule(KAN_KEY, 'Κανονική', 'pro'), 'pro') as { settings: object }).settings).toEqual({
      leaveSets: undefined,
    });
  });
  it('the ΤΑΠ is only in the table of the conscripts; «Μικρής διάρκειας» has its rule when the unit has the kind', () => {
    const s = {
      ...base,
      border: { from: '2026-01-01' },
      lists: { leaveKinds: { add: [{ id: 'x', name: 'Μικρής διάρκειας' }] } },
    };
    const keys = (set: 'con' | 'pro') => ruleRows(s as never, set).map((r) => r.key);
    expect(keys('con')).toContain(TAP_KEY);
    expect(keys('pro')).not.toContain(TAP_KEY);
    expect(earnKindsOf('oba')).not.toContain('border');
    expect(ruleOf(s as never, SHORT_KEY, 'pro').earn).toEqual({ k: 'year', days: 10 });
    expect(ruleOf(s as never, SHORT_KEY).earn).toEqual({ k: 'none' });
  });
  it('says when the days are earned', () => {
    expect(forMonthsLine(defaultRule(KAN_KEY, 'Κανονική', 'pro'))).toBe(
      'Κάθε χρόνο 30 μέρες · τη χρονιά που κατατάχθηκε 5 για κάθε 2 πλήρεις μήνες.',
    );
  });
});

describe('the soldier card', () => {
  it('names the rules and the year, with no common limit and no months of θητεία', () => {
    const s = world(man({ enlist: '2020-01-10' }), [kan('2026-07-01', '2026-07-06')], {
      border: { from: '2026-01-01' },
    });
    const d = leaveBlock(s, s.people[0], TODAY);
    expect(d.rows.find((r) => r.key === KAN_KEY)?.text).toBe('Πήρε 6 από 30 το 2026 · μένουν 24');
    expect(d.rows.some((r) => r.key === TAP_KEY)).toBe(false);
    expect(d.common).toBeNull();
    expect(d.fields[0]).toEqual({ label: 'Κανόνες αδειών', text: 'ΕΠΟΠ' });
    expect(d.fields.map((f) => f.label)).not.toContain('Παραμεθόριος');
    expect(dischargeBlock(s, s.people[0], TODAY)).toMatchObject({
      serve: '',
      day: null,
      approx: '',
      none: 'ΕΠΟΠ: δεν απολύεται με ΕΣΣΟ',
    });
  });
  it('«Άλλαξε» writes the choice and «Αυτόματα» takes it out', () => {
    const p = man();
    const a = leavePerson(p, { ...leaveDraft(p, []), set: 'oba' });
    expect(a.ok && a.person.leaveSet).toBe('oba');
    const b = a.ok ? leavePerson(a.person, { ...leaveDraft(a.person, []), set: '' }) : a;
    expect(b.ok && 'leaveSet' in b.person).toBe(false);
  });
});
