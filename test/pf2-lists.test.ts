// PF.2: ΕΣΣΟ, Πόστα, Ρόλοι and Θέσεις στελεχών as lists that also offer what the people already have.
import { describe, expect, it } from 'vitest';
import { derivedRows, essoOptions, fieldOptions, heldValues, withCurrent } from '../src/core/people/fieldLists';
import { toggleChange, planAdd } from '../src/renderer/features/list-edit/model/listsPlans';
import { IDS, usedBy } from '../src/renderer/features/list-edit/model/listsView';
import { LIST_NAME, listOf, listRows, type UserLists } from '../src/shared/ranks';
import type { AppState } from '../src/shared/domain';
import { apply } from '../src/shared/commands';
import { fakeState } from './fixtures';

const D = '2026-10-12';
const withPeople = (): AppState => {
  let s = fakeState(6);
  s = apply(
    s,
    { t: 'saveCadre', cadre: { rank: 'ΙΛΧΟΣ', hk: 'Ίλαρχοι', last: 'ΥΠΟΘΕΤΙΚΟΣ', first: 'Α', role: 'Διοικητής' } },
    { today: D, newId: () => 'c1' },
  ).state;
  return {
    ...s,
    people: s.people.map((p, i) => ({
      ...p,
      post: ['Στρατολογία', 'ΣΤΡΑΤΟΛΟΓΙΑ', 'Στρατολογία', null, 'ΚΨΜ', ' '][i] as string | null,
      role: i === 0 ? 'ΓΡΑΦΕΑΣ' : null,
      essos: i < 4 ? '2026 Γ΄' : '2025 Δ΄',
    })),
  };
};

describe('PF.2 lists of ΕΣΣΟ, post, role and cadre position', () => {
  it('the four lists exist with their Greek titles, no base items, and show in the Λίστες drop-down', () => {
    expect(LIST_NAME.essos).toBe('ΕΣΣΟ');
    expect(LIST_NAME.posts).toBe('Πόστα');
    expect(LIST_NAME.roles).toBe('Ρόλοι');
    expect(LIST_NAME.cadreRoles).toBe('Θέσεις στελεχών');
    for (const id of ['essos', 'posts', 'roles', 'cadreRoles'] as const) {
      expect(IDS).toContain(id);
      expect(listOf(undefined, id)).toEqual([]);
    }
  });

  it('derived items come from the people and the cadre; one proposal for «Στρατολογία» and «ΣΤΡΑΤΟΛΟΓΙΑ», with a count', () => {
    const s = withPeople();
    expect(heldValues(s, 'posts')).toEqual([
      { name: 'ΚΨΜ', n: 1 },
      { name: 'Στρατολογία', n: 3 },
    ]);
    expect(heldValues(s, 'roles')).toEqual([{ name: 'ΓΡΑΦΕΑΣ', n: 1 }]);
    expect(heldValues(s, 'cadreRoles')).toEqual([{ name: 'Διοικητής', n: 1 }]);
    expect(heldValues(s, 'essos').map((v) => v.name)).toEqual(['2025 Δ΄', '2026 Γ΄']);
    const used = usedBy('posts', s);
    expect(used.get('ΣΤΡΑΤΟΛΟΓΙΑ')?.pids.size).toBe(3);
  });

  it('nothing is written: people and settings stay as they are', () => {
    const s = withPeople();
    const before = JSON.stringify([s.people, s.settings]);
    derivedRows(s, 'posts', s.settings.lists);
    fieldOptions(s, 'roles', s.settings.lists);
    expect(JSON.stringify([s.people, s.settings])).toBe(before);
  });

  it('an own item wins over the same derived value; own items come first in the options', () => {
    const s = withPeople();
    const lists: UserLists = { posts: { add: [{ name: 'ΣΤΡΑΤΟΛΟΓΙΑ' }, { name: 'ΜΑΓΕΙΡΕΙΟ' }] } };
    expect(derivedRows(s, 'posts', lists).map((r) => r.name)).toEqual(['ΚΨΜ']);
    expect(fieldOptions(s, 'posts', lists)).toEqual(['ΣΤΡΑΤΟΛΟΓΙΑ', 'ΜΑΓΕΙΡΕΙΟ', 'ΚΨΜ']);
    expect(derivedRows(s, 'posts', lists)[0]).toMatchObject({ derived: true, builtin: false, hidden: false });
  });

  it('hiding a derived item stops the proposal, the person keeps the value, and showing it again brings it back', () => {
    const s = withPeople();
    const row = derivedRows(s, 'posts', undefined).find((r) => r.name === 'ΚΨΜ')!;
    const lists = toggleChange(s.settings.lists || {}, 'posts', row).next;
    expect(lists.posts?.hide).toEqual(['ΚΨΜ']);
    expect(fieldOptions(s, 'posts', lists)).toEqual(['Στρατολογία']);
    expect(derivedRows(s, 'posts', lists).find((r) => r.name === 'ΚΨΜ')?.hidden).toBe(true);
    expect(s.people.some((p) => p.post === 'ΚΨΜ')).toBe(true);
    const back = toggleChange(lists, 'posts', { ...row, hidden: true }).next;
    expect(fieldOptions(s, 'posts', back)).toContain('ΚΨΜ');
  });

  it('a settings object of today (no new keys) reads the same, and the new keys are plain optional additions', () => {
    const today: UserLists = { specs: { add: [{ name: 'ΠΝ' }], hide: ['ΤΘ'] } };
    expect(listRows(today, 'specs')).toEqual(listRows({ ...today }, 'specs'));
    expect(Object.keys(today)).not.toContain('posts');
    const saved = JSON.parse(JSON.stringify({ ...today, roles: { add: [{ name: 'ΓΡΑΦΕΑΣ' }] } })) as UserLists;
    expect(listOf(saved, 'roles')).toEqual(['ΓΡΑΦΕΑΣ']);
    expect(listOf(saved, 'specs')).toContain('ΠΝ');
  });

  it('a new typed value is added with the list command of the card and then is an own item; a person keeps a typed value too', async () => {
    const s = withPeople();
    const rows = listRows({}, 'roles');
    const plan = planAdd({
      id: 'roles',
      lists: {},
      rows,
      pick: undefined,
      curChoice: '',
      n: 'ΜΑΓΕΙΡΑΣ',
      form: {
        name: 'ΜΑΓΕΙΡΑΣ',
        choice: null,
        acc: '',
        max: '',
        code: '',
        warn: false,
        note: false,
        nBadge: false,
        nXl: false,
        back: '',
        ltext: '',
        lduty: false,
        lout: false,
      },
    });
    expect(plan?.ok && plan.change.next.roles?.add?.map((x) => x.name)).toEqual(['ΜΑΓΕΙΡΑΣ']);
    const typed = apply(
      s,
      { t: 'updatePerson', person: { ...s.people[1], role: 'Νέος ρόλος' } },
      { today: D, newId: () => 'x' },
    );
    expect(typed.state.people[1].role).toBe('Νέος ρόλος');
    expect(heldValues(typed.state, 'roles').map((v) => v.name)).toContain('Νέος ρόλος');
  });

  it('ΕΣΣΟ in unit mode: the series of the calendar first, then the other items written differently', () => {
    const s = withPeople();
    const lists: UserLists = { essos: { add: [{ name: '2026 γ΄' }, { name: 'ΕΙΔΙΚΗ' }] } };
    expect(essoOptions(s, lists, ['2026 Γ΄', '2025 Δ΄'])).toEqual(['2026 Γ΄', '2025 Δ΄', 'ΕΙΔΙΚΗ']);
  });

  it('a value that is hidden or written in other capitals stays selectable in the form', () => {
    expect(withCurrent(['ΣΤΡΑΤΟΛΟΓΙΑ'], 'Στρατολογία')).toEqual(['Στρατολογία']);
    expect(withCurrent(['Α'], 'Β')).toEqual(['Α', 'Β']);
    expect(withCurrent(['Α'], null)).toEqual(['Α']);
  });
});
