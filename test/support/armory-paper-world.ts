// A weapons room with made-up weapons, for the tests of its printed papers.
import { rackDefaults } from '../../src/core/armory/pieces';
import type { Cadre } from '../../src/core/model/cadreRecord';
import type { AppState } from '../../src/core/model/state';
import type { RackItem, WeaponPlan } from '../../src/core/model/weaponPlan';
import { fakeState } from '../fixtures';

export const rack = (id: string, letter: string, o: Partial<RackItem> = {}): RackItem => ({
  id,
  k: 'stand',
  x: 40,
  y: 0,
  w: 250,
  h: 45,
  rack: letter,
  ...rackDefaults('stand')!,
  per: 30,
  ...o,
});

export const room = (items: RackItem[], o: Partial<WeaponPlan> = {}): WeaponPlan => ({
  id: 'w1',
  name: 'Οπλαποθήκη',
  w: 800,
  h: 500,
  items,
  ...o,
});

/** `n` soldiers with a weapon each; `place(i)` = rack and number of weapon i (empty = no place). */
export function armoryWorld(plans: WeaponPlan[], n: number, place: (i: number) => [string, number] | null): AppState {
  const s = fakeState(n);
  s.assets = [];
  s.weaponLog = [];
  s.cadreList = [] as Cadre[];
  s.weaponPlans = plans;
  s.settings.unit = ['2α επχία', '2η ίλη', ''];
  s.people = s.people.map((p, i) => {
    const at = place(i);
    return {
      ...p,
      active: true,
      room: 1 + (i % 6),
      weapon: String(110000 + i * 9),
      rack: at ? at[0] : '',
      wpos: at ? String(at[1]) : '',
    };
  });
  return s;
}
