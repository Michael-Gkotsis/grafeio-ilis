// «Νέα ΕΣΣΟ…» keeps the κατόψεις: the drawings and the cadre stay, the soldiers who go leave their places.
import { describe, expect, it } from 'vitest';
import { freshState } from '../src/core/esso/esso';
import type { RoomPlan } from '../src/core/model/roomPlan';
import type { Cadre } from '../src/core/model/cadreRecord';
import { fakeState } from './fixtures';

const E = { s: 'Δ', y: 2026 } as const;
const plan: RoomPlan = {
  id: 'r1',
  kind: 's',
  room: 1,
  name: '',
  w: 800,
  h: 600,
  items: [
    {
      id: 'b',
      k: 'bed2',
      x: 10,
      y: 10,
      w: 200,
      h: 90,
      no: '1',
      slots: [{ who: ['p:1'] }, { who: ['p:2'], st: 'hold', txt: 'Χ' }],
    },
    { id: 'l', k: 'lock1', x: 300, y: 10, w: 50, h: 50, slots: [{ no: '7', who: ['p:1', 'p:2', 'c:k'] }] },
    { id: 't', k: 'table', x: 400, y: 10, w: 120, h: 70 },
  ],
};
const next = (stay: number[]) => {
  const s = { ...fakeState(3), cadreList: [{ id: 'k', active: true } as Cadre], roomPlans: [plan] };
  return freshState(s, E, '2027-01-01', '/new', undefined, new Set(stay));
};

describe('Νέα ΕΣΣΟ: οι κατόψεις', () => {
  it('those who stay keep their id and their places; the others leave', () => {
    const out = next([2]);
    expect(out.people.map((p) => p.id)).toEqual([2]);
    expect(out.roomPlans![0].items.map((i) => i.slots)).toEqual([
      [{}, { who: ['p:2'], st: 'hold', txt: 'Χ' }],
      [{ no: '7', who: ['p:2', 'c:k'] }],
      undefined,
    ]);
  });
  it('with nobody staying only the cadre stay', () => {
    const slots = next([]).roomPlans![0].items.flatMap((i) => i.slots ?? []);
    expect(slots.flatMap((x) => x.who ?? [])).toEqual(['c:k']);
  });
  it('no plans: the key stays missing', () => {
    expect('roomPlans' in freshState(fakeState(2), E, '2027-01-01', '/new')).toBe(false);
  });
});
