// A θάλαμος with people on beds and doors, for the tests of its printed papers.
import type { AppState } from '../../src/core/model/state';
import type { WhoRef } from '../../src/core/model/roomPlan';
import { cadre, item, roomPlan, world } from './room-world';

/**
 * Θάλαμος 1: 2 bunks (1Α ΣΤΡ 1, 1Κ ΣΤΡ 2, 2Α broken, 2Κ kept), 3 doors (Φ1 ΣΤΡ 1, Φ2 ΣΤΡ 1+2, Φ3 free).
 * Θάλαμος 2: one bunk with nobody, no doors. Θάλαμος 3: 1 man and no κάτοψη.
 */
export function paperWorld(): AppState {
  const one = roomPlan('a', 1, 2, 3);
  const set = (id: string, i: number, patch: object) =>
    Object.assign(one.items.find((x) => x.id === id)!.slots![i], patch);
  set('b1', 0, { who: ['p:1'] });
  set('b1', 1, { who: ['p:2'] });
  set('b2', 0, { st: 'off' });
  set('b2', 1, { st: 'hold', txt: 'αναμονή' });
  set('l1', 0, { who: ['p:1'] });
  set('l2', 0, { who: ['p:1', 'p:2'] });
  const two = roomPlan('b', 2, 1, 0);
  const s = world([1, 1, 3], { roomPlans: [one, two], cadreList: [cadre('c1')] });
  s.settings.unit = ['1η ίλη', 'επιλαρχία αρμάτων', ''];
  return s;
}

/** A θάλαμος with `n` beds (bunks) and as many people. */
export function bigRoom(n: number): AppState {
  const plan = roomPlan('big', 1, 0, 0);
  plan.w = 1000;
  plan.h = 2400;
  plan.items = Array.from({ length: Math.ceil(n / 2) }, (_, i) =>
    item('b' + i, 'bed2', {
      no: String(i + 1),
      x: 10 + (i % 4) * 240,
      y: 10 + Math.floor(i / 4) * 110,
      slots: [0, 1].map((k) => ({ who: 2 * i + k < n ? [('p:' + (2 * i + k + 1)) as WhoRef] : [] })),
    }),
  );
  return world(Array(n).fill(1), { roomPlans: [plan] });
}
