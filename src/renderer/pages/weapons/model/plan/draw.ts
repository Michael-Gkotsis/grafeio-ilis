// The drawing mode of the weapons room: pure rules.
//
// Purpose: `makeItem` (a new or copied piece), `withLetters` (a new rack gets the next free letter), `newPlan`,
//   `newlyOff` (the weapons a change leaves with no place on a plan).
// Does NOT: keep the draft (useDraw.ts) or check what a save refuses (the command).
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import { armoryOf, type PlanWeapon } from '../../../../../core/armory/places';
import { isRack, rackDefaults } from '../../../../../core/armory/pieces';
import { freeLetter } from '../../../../../core/armory/starter';
import type { RackItem, WeaponPlan } from '../../../../../core/model/weaponPlan';
import type { MakeItem } from '../../../../../core/plan/edit';

/** A new or copied piece: a rack keeps its sides and places and loses its letter (`withLetters` gives the next one). */
export const makeItem =
  (newId: () => string): MakeItem<RackItem> =>
  (item) => {
    const { rack: _rack, no: _no, ...rest } = item;
    const base = rackDefaults(item.k);
    if (!base) return { ...rest, id: newId() };
    const { label: _label, ...bare } = rest;
    return { ...bare, id: newId(), sides: item.sides ?? base.sides, per: item.per ?? base.per, from: item.from ?? 1 };
  };

/** Gives every rack with no letter the next free one (`used` = the letters of the other rooms). */
export function withLetters(plan: WeaponPlan, used: readonly string[]): WeaponPlan {
  if (!plan.items.some((i) => isRack(i.k) && !i.rack)) return plan;
  const taken = [...used, ...plan.items.flatMap((i) => (i.rack ? [i.rack] : []))];
  const items = plan.items.map((i) => {
    if (!isRack(i.k) || i.rack) return i;
    const rack = freeLetter(taken);
    taken.push(rack);
    return { ...i, rack };
  });
  return { ...plan, items };
}

/** The first of «Οπλαποθήκη», «Οπλαποθήκη 2»… that no room has. */
export function newName(plans: readonly WeaponPlan[]): string {
  const has = new Set(plans.map((p) => p.name));
  const names = ['Οπλαποθήκη', ...plans.map((_, i) => `Οπλαποθήκη ${i + 2}`)];
  return names.find((n) => !has.has(n)) ?? 'Οπλαποθήκη';
}

/** An empty room of 8 x 5 m with a door. */
export function emptyPlan(plans: readonly WeaponPlan[], newId: () => string): WeaponPlan {
  const door: RackItem = { id: newId(), k: 'door', x: 600, y: 490, w: 100, h: 10, r: 180 };
  return { id: newId(), name: newName(plans), w: 800, h: 500, items: [door] };
}

/** How many more weapons have no place on a plan after `draft` takes the place of the stored plan. */
export function newlyOff(stored: readonly WeaponPlan[], draft: WeaponPlan, weapons: PlanWeapon[]): number {
  const others = stored.filter((p) => p.id !== draft.id);
  const before = armoryOf([...stored], weapons).off.length;
  return Math.max(0, armoryOf([...others, draft], weapons).off.length - before);
}
