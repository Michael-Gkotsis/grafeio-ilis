// The weapons room as data: the reader, the places of the racks, the commands and the first drawing.
// Purpose: a place comes only from the weapon's rack and number; nothing about a weapon changes.
import { describe, expect, it } from 'vitest';
import { armoryOf, planWeapons } from '../src/core/armory/places';
import { placeProblem, rackDefaults } from '../src/core/armory/pieces';
import { readWeaponPlans } from '../src/core/armory/readPlans';
import { freeLetter, starterPlan } from '../src/core/armory/starter';
import { apply as applyCmd, type Command } from '../src/shared/commands';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { RackItem, WeaponPlan } from '../src/core/model/weaponPlan';
import type { AppState } from '../src/core/model/state';
import { registry } from '../src/core/assets/assets';
import { nowReader } from '../src/core/assets/weaponNow';
import { weaponInfo } from '../src/core/weapons/weaponInfo';
import { fakeState } from './fixtures';

const rack = (id: string, letter: string, o: Partial<RackItem> = {}): RackItem => ({
  id,
  k: 'stand',
  x: 0,
  y: 0,
  w: 250,
  h: 45,
  rack: letter,
  ...rackDefaults('stand')!,
  per: 10,
  ...o,
});
const plan = (items: RackItem[], o: Partial<WeaponPlan> = {}): WeaponPlan => ({
  id: 'w1',
  name: 'Οπλαποθήκη',
  w: 800,
  h: 500,
  items,
  ...o,
});

const state = (): AppState => {
  const s = fakeState(3);
  s.weaponPlans = undefined;
  s.assets = [];
  s.weaponLog = [];
  s.people = s.people.map((p, i) => ({
    ...p,
    active: true,
    weapon: 'W' + i,
    rack: i < 2 ? 'Α' : '',
    wpos: i < 2 ? String(i + 1) : '',
  }));
  s.cadreList = [
    {
      id: 'k',
      pid: 900,
      active: true,
      rank: 'Λοχίας',
      last: 'ΝΙΚΟΥ',
      first: 'Α',
      weapon: 'C1',
      rack: 'Α',
      wpos: '3',
    } as Cadre,
  ];
  return s;
};
let ids = 0;
const run = (s: AppState, c: Command) => applyCmd(s, c, { today: '2027-01-01', newId: () => 'u' + ++ids });
const apply = run;
const weapons = (s: AppState) => {
  const at = { day: '2027-01-01', hm: '10:00' };
  return planWeapons(s, registry(s, at), nowReader(s, weaponInfo(s, at.day, at.hm)));
};

describe('the places of a rack', () => {
  it('a soldier, a στέλεχος and a free place', () => {
    const s = state();
    const a = armoryOf([plan([rack('r', 'Α')])], weapons(s));
    const slots = a.racks[0]!.sides.flat();
    expect(slots.map((x) => x.state).slice(0, 4)).toEqual(['in', 'in', 'in', 'free']);
    expect(slots[2]!.w!.holder!.cid).toBe('k');
    expect(a.racks[0]!.free).toBe(7);
    expect(a.noPlace.map((w) => w.weapon)).toEqual(['W2']);
    expect(a.off).toEqual([]);
  });

  it('two in one place are one place with «more»; a number on no plan is named', () => {
    const s = state();
    s.people[1] = { ...s.people[1]!, wpos: '1' };
    s.people[2] = { ...s.people[2]!, rack: 'Α', wpos: '77' };
    const a = armoryOf([plan([rack('r', 'Α')])], weapons(s));
    expect(a.racks[0]!.sides[0]![0]!.more).toBe(1);
    expect(a.off.map((w) => w.weapon)).toEqual(['W2']);
  });

  it('a man out of the strength keeps his place until he hands the weapon in', () => {
    const s = state();
    s.people[0] = { ...s.people[0]!, active: false };
    const slot = armoryOf([plan([rack('r', 'Α')])], weapons(s)).racks[0]!.sides[0]![0]!;
    expect(slot.w?.weapon).toBe('W0');
  });
});

describe('the reader', () => {
  it('drops junk, keeps unknown kinds and fields, clamps sizes', () => {
    const raw = [
      null,
      { id: 'a', name: 'Α', w: 1, h: 99999, items: [{ id: 'i', k: 'later', x: 0, y: 0, w: 10, h: 10, extra: 1 }, 3] },
      { id: 'a', name: 'Β', w: 500, h: 500, items: [] },
    ];
    const got = readWeaponPlans(raw);
    expect(got).toHaveLength(1);
    expect([got[0]!.w, got[0]!.h]).toEqual([150, 3000]);
    expect(got[0]!.items).toEqual([expect.objectContaining({ k: 'later', extra: 1 })]);
    expect(readWeaponPlans('no')).toEqual([]);
  });
});

describe('the commands', () => {
  const save = (s: AppState, p: WeaponPlan) => run(s, { t: 'saveWeaponPlan', plan: p });

  it('save, change and delete write only the plans; the same drawing is no change', () => {
    const s = state();
    const first = save(s, plan([rack('r', 'Α')]));
    expect(first.text).toBe('Κάτοψη «Οπλαποθήκη»: νέα');
    expect(first.state.people).toBe(s.people);
    expect(save(first.state, plan([rack('r', 'Α')])).text).toBe('');
    const gone = run(first.state, { t: 'deleteWeaponPlan', id: 'w1' });
    expect(gone.state.weaponPlans).toEqual([]);
    expect(gone.state.people).toBe(s.people);
    expect(apply(first.state, { t: 'deleteWeaponPlan', id: 'w1' }).state.weaponPlans).toEqual([]);
  });

  it('refuses a bad size, a piece outside, a name and a place twice', () => {
    const s = save(state(), plan([rack('r', 'Α')])).state;
    const other = (o: Partial<WeaponPlan>, items = [rack('x', 'Β')]) => plan(items, { id: 'w2', name: 'Β', ...o });
    expect(() => save(s, other({ w: 100 }))).toThrow();
    expect(() => save(s, other({}, [rack('x', 'Β', { x: 900 })]))).toThrow();
    expect(() => save(s, other({ name: 'οπλαποθήκη' }))).toThrow(/Υπάρχει ήδη/);
    expect(() => save(s, other({ name: ' ' }))).toThrow(/Γράψε όνομα/);
    expect(() => save(s, other({}, [rack('x', 'Α', { from: 10 })]))).toThrow('Η θέση Α 10 υπάρχει σε δύο οπλοβαστούς.');
    expect(() => save(s, other({}, [rack('x', '')]))).toThrow(/γράμμα/);
    expect(save(s, other({}, [rack('x', 'Α', { from: 11 })])).state.weaponPlans).toHaveLength(2);
    expect(placeProblem([rack('a', 'Α'), rack('b', 'Α', { from: 11 })])).toBeNull();
  });
});

describe('the first drawing from the racks the weapons have', () => {
  it('one rack for each letter, places up to a round number, a door, and it can be saved', () => {
    const s = state();
    let n = 0;
    const p = starterPlan(
      [
        { rack: 'Α', wpos: '12' },
        { rack: 'Β', wpos: '60' },
        { rack: '', wpos: '3' },
      ],
      () => 'n' + n++,
    );
    const racks = p.items.filter((i) => i.rack);
    expect(racks.map((i) => [i.rack, i.sides, i.per])).toEqual([
      ['Α', 1, 15],
      ['Β', 2, 30],
    ]);
    expect(p.items.filter((i) => i.k === 'door')).toHaveLength(1);
    expect(run(s, { t: 'saveWeaponPlan', plan: p }).state.weaponPlans).toHaveLength(1);
    expect(freeLetter(['Α', 'Β'])).toBe('Γ');
  });

  it('reads «Ε21» with no «Θέση» as rack Ε, and «Ε2» with a «Θέση» as its own rack', () => {
    const seats = [
      { rack: 'Ε21', wpos: '' },
      { rack: 'ε 7', wpos: '' },
      { rack: 'Ζ2', wpos: '4' },
    ];
    let n = 0;
    const racks = starterPlan(seats, () => 'n' + n++).items.filter((i) => i.rack);
    expect(racks.map((i) => [i.rack, i.per])).toEqual([
      ['Ε', 25],
      ['Ζ2', 5],
    ]);
  });

  it('puts a weapon with place «05» in place 5', () => {
    const w = { assetKey: 'a', weapon: '1', type: '', rack: 'Α', wpos: '05', out: false, why: '' };
    const a = armoryOf([plan([rack('r', 'Α')])], [w]);
    expect(a.racks[0]!.sides[0]![4]!.w?.weapon).toBe('1');
    expect(a.off).toHaveLength(0);
  });
});
