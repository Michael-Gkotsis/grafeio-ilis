// Penalties: the two tables of ΠΔ 48/2022, the unit's own numbers, the warnings and «Επίπληξη». Made-up names.
import { describe, expect, it } from 'vitest';
import { badgeStatuses, noNotes } from '../src/core/people/kinds';
import { isReprimand } from '../src/core/people/reprimand';
import { punKindsOf } from '../src/core/people/reprimand';
import {
  cadreGroup,
  levelNums,
  PUN_LEVELS,
  punWarnings,
  readPunLevels,
  soldierGroup,
} from '../src/core/statuses/punLevels';
import { overMax, punText } from '../src/core/statuses/punish';
import { hkaiBack } from '../src/renderer/shared/lib/sheets/hkai';
import { numsOfDraft, punCmd, punFek, punRows } from '../src/renderer/features/list-edit/model/punLevelsView';
import { emptyState, type AppState } from '../src/core/model/state';
import { punishedOn } from '../src/main/shared/forms/froura';
import { apply, type Command } from '../src/shared/commands';
import { fakeState } from './fixtures';

const DAY = '2027-03-01';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: DAY, newId: () => 'x' + ++n }).state;
const declare = (s: AppState, cmd: Record<string, unknown>) =>
  run(s, { t: 'declare', cmd: { pids: [1], type: 'PUN', from: DAY, to: DAY, ...cmd } } as never);
const world = (): AppState => {
  const s = fakeState(4);
  s.statuses = [];
  return s;
};

describe('the tables', () => {
  it('table 42 and table 43', () => {
    expect(levelNums(undefined, 't42', 'ypo')).toEqual([6, 4, 0]);
    expect(levelNums(undefined, 't43', 'ypo')).toEqual([4, 8, 4]);
    expect(levelNums(undefined, 't43', 'str')).toEqual([0, 50, 40]);
    expect(levelNums(undefined, 't42', 'dim')).toEqual([null, null, null]);
    expect(PUN_LEVELS).toHaveLength(9);
  });
  it('who follows which table', () => {
    expect(soldierGroup({ rank: 'ΣΤΡ' })).toBe('str');
    expect(soldierGroup({ rank: 'ΔΕΚ', origin: 'ΕΠΟΠ' })).toBe('epop');
    expect(cadreGroup({ rank: 'ΛΧΙΑΣ' })).toBe('cadre');
    expect(cadreGroup({ rank: 'ΔΕΚ', origin: 'ΟΒΑ' })).toBe('oba');
  });
});

describe('warnings', () => {
  const w = (kind: string, days: number, level: string | undefined, group: 'str' | 'epop' | 'oba' | 'cadre') =>
    punWarnings(undefined, { kind, days, level }, [group]);
  it('over what the commander gives, per category', () => {
    expect(w('Κράτηση', 10, 'ypo', 'str')).toEqual(['Για στρατιώτη δίνει ως 8 μέρες κράτηση. Εδώ είναι 10.']);
    expect(w('Κράτηση', 8, 'ypo', 'str')).toEqual([]);
    expect(w('Κράτηση', 5, 'ypo', 'epop')).toEqual(['Για ΕΠΟΠ δίνει ως 4 μέρες κράτηση. Εδώ είναι 5.']);
    expect(w('Φυλάκιση', 2, 'ypo', 'cadre')).toEqual(['Δεν δίνει φυλάκιση σε στέλεχος.']);
    expect(w('Φυλάκιση', 5, 'ypo', 'oba')).toEqual(['Για ΟΒΑ δίνει ως 4 μέρες φυλάκιση. Εδώ είναι 5.']);
    expect(w('Στέρηση εξόδου', 3, 'syg', 'str')).toEqual(['Δεν δίνει στέρηση εξόδου σε στρατιώτη.']);
  });
  it('a kind the category does not have, with or without a level', () => {
    expect(w('Στέρηση εξόδου', 3, undefined, 'epop')).toEqual(['Η στέρηση εξόδου δεν είναι ποινή για ΕΠΟΠ.']);
    expect(w('Περιορισμός', 3, undefined, 'str')).toEqual(['Ο περιορισμός δεν είναι ποινή για στρατιώτη.']);
  });
  it('nothing without a level or for an own kind; one line for each category', () => {
    expect(w('Κράτηση', 40, undefined, 'str')).toEqual([]);
    expect(w('Δική μου', 40, 'ypo', 'str')).toEqual([]);
    expect(punWarnings(undefined, { kind: 'Κράτηση', days: 30, level: 'mona' }, ['str', 'epop', 'str'])).toEqual([
      'Για στρατιώτη δίνει ως 20 μέρες κράτηση. Εδώ είναι 30.',
      'Για ΕΠΟΠ δίνει ως 15 μέρες κράτηση. Εδώ είναι 30.',
    ]);
  });
  it('the old «πάνω από N» stays as before', () => {
    expect(overMax('Κράτηση', 9)).toBe(8);
  });
});

describe('the unit changes the numbers', () => {
  const rowOf = (s: AppState, id: string) => punRows(s.settings, 't43').find((r) => r.id === id)!;
  it('stores only the difference and goes back with «Όπως το ΦΕΚ»', () => {
    let s = run(world(), punCmd(world().settings, 't43', 'ypo', [4, 10, 4]));
    expect(s.settings.punLevels).toEqual({ t43: { ypo: [4, 10, 4] } });
    expect(punFek(rowOf(s, 'ypo'), 't43')).toBe('Άλλαξε από το ΦΕΚ: κράτηση 8 → 10');
    expect(punWarnings(s.settings.punLevels, { kind: 'Κράτηση', days: 10, level: 'ypo' }, ['str'])).toEqual([]);
    s = run(s, punCmd(s.settings, 't43', 'ypo', rowOf(s, 'ypo').law));
    expect(s.settings.punLevels).toBeUndefined();
    expect(punFek(rowOf(s, 'ypo'), 't43')).toBeNull();
  });
  it('reads junk without throwing; the draft accepts empty and 0', () => {
    expect(readPunLevels({ t43: { ypo: ['a', -1, 3], nope: [1, 2, 3] }, x: 1 })).toEqual({
      t43: { ypo: [null, null, 3] },
    });
    expect(readPunLevels('x')).toEqual({});
    expect(numsOfDraft(['', '0', '8'])).toEqual({ ok: true, nums: [null, 0, 8] });
    expect(numsOfDraft(['1.5', '', ''])).toMatchObject({ ok: false });
  });
  it('an empty state has none', () => {
    expect(emptyState().settings.punLevels).toBeUndefined();
  });
});

describe('Επίπληξη', () => {
  const s = declare(world(), { kind: 'Επίπληξη', to: '2027-03-09', by: 'ΛΧΙΑ ΔΟΚΙΜΙΟ' });
  const st = s.statuses[0];
  it('is one day and only a record', () => {
    expect(punKindsOf(undefined)).toContain('Επίπληξη');
    expect([st.from, st.to, st.fit]).toEqual([DAY, DAY, undefined]);
    expect(isReprimand(st, s.settings.lists)).toBe(true);
    expect(noNotes(s.statuses, s.settings.lists)).toEqual([]);
    expect(badgeStatuses(s.statuses, s.settings.lists)).toEqual([]);
    expect(punishedOn(s, DAY)).toEqual([]);
  });
  it('is on the paper of the day with no number of days', () => {
    const text = punText(s.people[0], st, s.settings.lists).plain;
    expect(text).toContain('ΜΕ ΕΠΙΠΛΗΞΗ');
    expect(text).not.toContain('ΗΜΕΡ');
    expect(JSON.stringify(hkaiBack(s, DAY))).toContain('ΕΠΙΠΛΗΞΗ');
  });
  it('an own item of the same name behaves as before', () => {
    const own = world();
    own.settings.lists = { punKinds: { add: [{ name: 'Επίπληξη' }] } };
    const t = declare(own, { kind: 'Επίπληξη', to: '2027-03-03' });
    expect(isReprimand(t.statuses[0], t.settings.lists)).toBe(false);
    expect(t.statuses[0].to).toBe('2027-03-03');
    expect(punishedOn(t, DAY)).toHaveLength(1);
  });
});
