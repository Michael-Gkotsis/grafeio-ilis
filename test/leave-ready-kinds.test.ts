// Ready leave kinds of the ΚΥΑ and the «Άτυπη» (ΦΕΚ proposals 16 and 9): lists, rules, shared limits, ΗΚΑΙ. Made-up names.
import { describe, expect, it } from 'vitest';
import { balanceOf } from '../src/core/leaves/balance';
import { leaveCheck } from '../src/core/leaves/check';
import { rareMax } from '../src/core/leaves/groups';
import { kindKey, ruleOf, rulesOf } from '../src/core/leaves/rules';
import { hkaiLeavesClosed } from '../src/core/hkai/hkaiText';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import type { Person } from '../src/core/model/person';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { listOf, listRows } from '../src/core/people/ranks';
import { apply, type Command } from '../src/shared/commands';

const DAY = '2027-03-10';
const man = {
  id: 1,
  last: 'ΔΟΚΙΜΟΣ',
  first: 'Άλφα',
  rank: 'ΣΤΡ',
  active: true,
  essos: '2027 Α',
  si: 'Ι1',
} as unknown as Person;
let n = 0;
const lv = (kind: string, from: string, to: string): Status =>
  ({ id: 's' + ++n, pid: 1, type: 'LEAVE', kind, from, to }) as Status;
const world = (statuses: Status[] = [], set: Partial<AppState['settings']> = {}): AppState => {
  const s = emptyState();
  s.people = [man];
  s.statuses = statuses;
  s.settings = { ...s.settings, ...set };
  return s;
};
const NINE = [
  'Άτυπη',
  'Αιμοδοσίας',
  'Ορκωμοσίας',
  'Αγροτική',
  'Φοιτητική',
  'Θεομηνίας',
  'Προσωπική',
  'Γονική',
  'Επικίνδυνης εργασίας',
];

describe('the ready kinds are offered in the windows only', () => {
  it('come with `ready`, never without it (Excel dropdowns)', () => {
    const offered = listOf(undefined, 'leaveKinds', { border: false });
    expect(offered).toEqual(expect.arrayContaining(NINE));
    expect(offered).not.toContain('ΤΑΠ');
    for (const k of NINE) expect(listOf(undefined, 'leaveKinds')).not.toContain(k);
  });
  it('«Απόκρυψη» only hides', () => {
    const lists = { leaveKinds: { hide: ['Άτυπη'] } };
    expect(listOf(lists, 'leaveKinds', { border: false })).not.toContain('Άτυπη');
    expect(listRows(lists, 'leaveKinds', { border: false }).find((r) => r.name === 'Άτυπη')?.hidden).toBe(true);
  });
  it('an own item of the same name wins and has no ΦΕΚ rule', () => {
    const s = world([], { lists: { leaveKinds: { add: [{ name: 'Προσωπική', col: 'eid' }] } } }).settings;
    expect(listRows(s.lists, 'leaveKinds', { border: false }).filter((r) => r.name === 'Προσωπική')).toHaveLength(1);
    expect(ruleOf(s, kindKey('Προσωπική')).max).toBeNull();
    expect(ruleOf(emptyState().settings, kindKey('Προσωπική')).max).toBe(10);
  });
  it('a stored copy of the ready item keeps the rule', () => {
    const s = world([], { lists: { leaveKinds: { add: [{ name: 'Προσωπική', col: 'eid', ready: true }] } } }).settings;
    expect(ruleOf(s, kindKey('Προσωπική')).max).toBe(10);
  });
});

describe('«Άτυπη»', () => {
  it('is away in the app, present in the ΗΚΑΙ, and not written in «3. Άδειες»', () => {
    const s = world([lv('Άτυπη', DAY, DAY)]);
    const none = hkaiCounts(world(), DAY);
    const h = hkaiCounts(s, DAY);
    expect([h.total, h.apo, h.avail]).toEqual([none.total, none.apo, none.avail]);
    expect(hkaiLeavesClosed(s, DAY)).toBe(0);
    expect(hkaiLeavesClosed(world([lv('Κανονική', DAY, DAY)]), DAY)).toBe(1);
  });
  it('is never charged and never warns', () => {
    const s = world();
    expect(ruleOf(s.settings, kindKey('Άτυπη'))).toMatchObject({ earn: { k: 'free' }, max: null, inLimit: false });
    expect(leaveCheck(s, 1, kindKey('Άτυπη'), DAY, '2027-06-10', DAY)).toMatchObject({ warn: [], block: null });
  });
});

describe('limits of the rare kinds', () => {
  const K = kindKey('Αγροτική');
  it('has no balance row until he takes days', () => {
    expect(balanceOf(world(), man, DAY).rows.some((r) => r.key === K)).toBe(false);
    const rows = balanceOf(world([lv('Αγροτική', '2027-03-01', '2027-03-03')]), man, DAY).rows;
    expect(rows.find((r) => r.key === K)?.used).toBe(3);
  });
  it('three kinds share 20 days; the clerk can change or remove it', () => {
    const taken = [lv('Φοιτητική', '2027-02-01', '2027-02-12'), lv('Θεομηνίας', '2027-02-15', '2027-02-19')];
    const v = leaveCheck(world(taken), 1, K, '2027-03-01', '2027-03-06', DAY);
    expect(v.block).toBeTruthy();
    expect(v.warn.join(' ')).toContain('αγροτική, φοιτητική και θεομηνίας μαζί (20 μέρες) κατά 3');
    const off = world(taken, { leaveCommon: { perMonth: 3, rare: null } });
    expect(rareMax(off.settings)).toBeNull();
    expect(leaveCheck(off, 1, K, '2027-03-01', '2027-03-06', DAY).block).toBeNull();
  });
  it('each time, fewest and times only warn', () => {
    const blood = leaveCheck(world(), 1, kindKey('Αιμοδοσίας'), '2027-03-01', '2027-03-06', DAY);
    expect(blood.block).toBeNull();
    expect(blood.warn.join(' ')).toContain('ως 4 μέρες κάθε φορά. Εδώ είναι 6.');
    const parent = leaveCheck(world(), 1, kindKey('Γονική'), '2027-03-01', '2027-03-01', DAY);
    expect(parent.warn.join(' ')).toContain('τουλάχιστον 2');
    const oath = leaveCheck(
      world([lv('Ορκωμοσίας', '2027-02-01', '2027-02-02')]),
      1,
      kindKey('Ορκωμοσίας'),
      DAY,
      DAY,
      DAY,
    );
    expect(oath.warn.join(' ')).toContain('Με αυτή γίνονται 2.');
  });
  it('the rules of a ΕΠΟΠ have no conscript limits', () => {
    expect(rulesOf(world().settings, 'pro')[K]).toMatchObject({ max: null });
    expect(rulesOf(world().settings, 'pro')[kindKey('Άτυπη')].earn).toEqual({ k: 'free' });
  });
});

describe('one command, one undo', () => {
  it('declares an «Άτυπη»', () => {
    const cmd = {
      t: 'declare',
      cmd: { pids: [1], type: 'LEAVE', kind: 'Άτυπη', from: DAY, to: DAY },
    } as unknown as Command;
    const r = apply(world(), cmd, { today: DAY, newId: () => 'x' + ++n });
    expect(r.state.statuses).toHaveLength(1);
  });
});
