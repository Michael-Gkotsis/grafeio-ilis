// PR 2.35: a cadre member in many groups (`groupsOf`, `inGroup`, the commands), the fill with a member in two groups, the
// month total that counts once, «Φύλο» (card, filter, Έντυπα column) and the ΗΚΑΙ row of a built-in rank. Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { autoFill, dutyCfgOf, groupsOf, inGroup, monthLimit, personOf, withGroups } from '../src/shared/cadreDuty';
import { dutySections } from '../src/shared/cadreDuty';
import { cadreMatch } from '../src/core/cadre/cadre';
import { FIELDS } from '../src/core/reports/fields';
import { fieldValue } from '../src/core/reports/fieldValue';
import { guessHk } from '../src/core/people/hkRows';
import { fakeState } from './fixtures';

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-11-17', newId: () => 'q' + ++n }).state;
const CFG: Partial<CadreDutyCfg> = {
  groups: [
    {
      id: 'g1',
      name: 'ΟΜΑΔΑ Α',
      services: [{ id: 's1', name: 'Υπηρεσία Α', short: 'ΥΑ', perDay: 1, h24: false, hkCol: '' }],
    },
    {
      id: 'g2',
      name: 'ΟΜΑΔΑ Β',
      services: [{ id: 's2', name: 'Υπηρεσία Β', short: 'ΥΒ', perDay: 1, h24: false, hkCol: '' }],
    },
  ],
};
function base(): AppState {
  let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δοκιμή' });
  s = run(s, { t: 'setSettings', settings: { cadreDuty: { ...CFG, rest: 0 } as CadreDutyCfg }, text: 'δοκιμή' });
  for (let i = 0; i < 3; i++)
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΕΠΩΝΥΜΟ' + i, first: 'ΟΝΟΜΑ' + i } });
  return s;
}

describe('groupsOf / inGroup / withGroups', () => {
  it('reads group first, then more, with no empty id and no repeat', () => {
    expect(groupsOf({})).toEqual([]);
    expect(groupsOf({ group: 'g1' })).toEqual(['g1']);
    expect(groupsOf({ group: 'g1', more: ['g2', 'g1', ''] })).toEqual(['g1', 'g2']);
    expect(inGroup({ group: 'g1', more: ['g2'] }, 'g2')).toBe(true);
    expect(inGroup({ group: 'g1' }, 'g2')).toBe(false);
    expect(inGroup({}, '')).toBe(false);
  });
  it('writes the first group to `group` (an older version reads it) and the rest to `more`', () => {
    expect(withGroups({ limit: 3 }, ['g1', 'g2'])).toEqual({ limit: 3, group: 'g1', more: ['g2'] });
    expect(withGroups({ group: 'g1', more: ['g2'] }, ['g2'])).toEqual({ group: 'g2' });
    expect(withGroups({ group: 'g1' }, [])).toEqual({});
  });
});

describe('setCadreMember', () => {
  it('adds and takes out one member of one group, one command each, other groups stay', () => {
    let s = base();
    const [a] = s.cadreList.map((x) => x.id);
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a, on: true });
    s = run(s, { t: 'setCadreMember', gid: 'g2', cid: a, on: true });
    expect(personOf(s, a)).toEqual({ group: 'g1', more: ['g2'] });
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a, on: false });
    expect(personOf(s, a)).toEqual({ group: 'g2' });
    s = run(s, { t: 'setCadreMember', gid: 'g2', cid: a, on: false });
    expect(personOf(s, a)).toEqual({});
  });
  it('refuses an unknown group or member and a change that changes nothing', () => {
    const s = base();
    const [a] = s.cadreList.map((x) => x.id);
    expect(() => run(s, { t: 'setCadreMember', gid: 'zz', cid: a, on: true })).toThrow();
    expect(() => run(s, { t: 'setCadreMember', gid: 'g1', cid: 'nope', on: true })).toThrow();
    expect(() => run(s, { t: 'setCadreMember', gid: 'g1', cid: a, on: false })).toThrow();
  });
  it('setCadreGroup leaves only the one group of a member in many groups', () => {
    let s = base();
    const [a, b] = s.cadreList.map((x) => x.id);
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a, on: true });
    s = run(s, { t: 'setCadreMember', gid: 'g2', cid: a, on: true });
    s = run(s, { t: 'setCadreGroup', gid: 'g1', cids: [b] });
    expect(personOf(s, a)).toEqual({ group: 'g2' });
    expect(personOf(s, b)).toEqual({ group: 'g1' });
  });
});

describe('the fill with a member in two groups', () => {
  it('picks him for the services of both groups, and his month total counts once', () => {
    let s = base();
    const [a, b] = s.cadreList.map((x) => x.id);
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a, on: true });
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: b, on: true });
    s = run(s, { t: 'setCadreMember', gid: 'g2', cid: a, on: true });
    const r = autoFill(s, '2026-12');
    const mine = r.add.filter((x) => x.cid === a);
    expect(new Set(mine.map((x) => x.svc))).toEqual(new Set(['s1', 's2']));
    expect(new Set(mine.map((y) => y.date)).size).toBe(mine.length);
    expect(mine.length).toBeLessThanOrEqual(5); // the one limit 4 + 1 over both groups
    const withDuties = { ...s, cadreDuties: r.add.map((x, i) => ({ ...x, id: 'd' + i })) };
    const lim = monthLimit(withDuties, withDuties.cadreList[0], '2026-12');
    expect(lim.done).toBe(mine.length);
    expect(lim.roster).toBe(mine.length);
  });
  it('shows him in each group section of the grid', () => {
    let s = base();
    const [a] = s.cadreList.map((x) => x.id);
    s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a, on: true });
    s = run(s, { t: 'setCadreMember', gid: 'g2', cid: a, on: true });
    const secs = dutySections(s, '2026-12').filter((x) => x.kind === 'group');
    expect(secs.map((x) => x.people.map((c) => c.id))).toEqual([[a], [a]]);
  });
});

describe('«Φύλο» of a cadre member', () => {
  it('is saved, kept by an import-like save without it, cleared by an empty value, never guessed', () => {
    let s = base();
    const c0 = s.cadreList[0];
    expect(c0.sex).toBeUndefined();
    s = run(s, { t: 'saveCadre', cadre: { ...c0, sex: 'Θ' } });
    expect(s.cadreList[0].sex).toBe('Θ');
    const { sex: _x, ...noSex } = s.cadreList[0];
    s = run(s, { t: 'saveCadre', cadre: noSex });
    expect(s.cadreList[0].sex).toBe('Θ');
    s = run(s, { t: 'saveCadre', cadre: { ...noSex, sex: '' } });
    expect(s.cadreList[0].sex).toBeUndefined();
  });
  it('has a filter and an Έντυπα column', () => {
    const c = { id: 'a', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'Α', first: 'Β', active: true, sex: 'Θ' as const };
    expect(cadreMatch('women', c, undefined)).toBe(true);
    expect(cadreMatch('men', c, undefined)).toBe(false);
    expect(cadreMatch('men', { ...c, sex: undefined }, undefined)).toBe(false);
    expect(FIELDS.cadre.some((f) => f.k === 'csex')).toBe(true);
    const s = fakeState(20);
    expect(fieldValue(s, 'cadre', c, 'csex', 0, '2026-11-17')).toBe('Θ');
    expect(fieldValue(s, 'cadre', { ...c, sex: undefined }, 'csex', 0, '2026-11-17')).toBe('');
  });
});

describe('the ΗΚΑΙ row of a built-in cadre rank', () => {
  it('is the row of today until the user picks one, then the pick wins', () => {
    let s = base();
    const today = guessHk('ΛΧΙΑΣ', s.settings.lists);
    expect(today).toBe('Λοχίες');
    const m = s.cadreList[0];
    s = run(s, { t: 'setCadreRankRow', rank: 'ΛΧΙΑΣ', row: 'Αρχιλοχίες' });
    expect(guessHk('ΛΧΙΑΣ', s.settings.lists)).toBe('Αρχιλοχίες');
    expect(s.cadreList.find((x) => x.id === m.id)?.hk).toBe('Αρχιλοχίες');
    expect(s.settings.lists?.cadreRow).toBeTruthy();
    s = run(s, { t: 'setCadreRankRow', rank: 'ΛΧΙΑΣ', row: '' });
    expect(guessHk('ΛΧΙΑΣ', s.settings.lists)).toBe('Λοχίες');
    expect(s.cadreList.find((x) => x.id === m.id)?.hk).toBe('Λοχίες');
    expect(s.settings.lists?.cadreRow).toBeUndefined();
  });
  it('does not store the default row, keeps a row set by hand, refuses an unknown row', () => {
    let s = base();
    s = run(s, { t: 'setCadreRankRow', rank: 'ΛΧΙΑΣ', row: 'Λοχίες' });
    expect(s.settings.lists?.cadreRow).toBeUndefined();
    const id = s.cadreList[0].id;
    s = { ...s, cadreList: s.cadreList.map((x) => (x.id === id ? { ...x, hk: 'Δεκανείς' } : x)) };
    s = run(s, { t: 'setCadreRankRow', rank: 'ΛΧΙΑΣ', row: 'Αρχιλοχίες' });
    expect(s.cadreList.find((x) => x.id === id)?.hk).toBe('Δεκανείς');
    expect(s.cadreList.filter((x) => x.id !== id).every((x) => x.hk === 'Αρχιλοχίες')).toBe(true);
    expect(() => run(s, { t: 'setCadreRankRow', rank: 'ΛΧΙΑΣ', row: 'Δεν υπάρχει' })).toThrow();
  });
});
