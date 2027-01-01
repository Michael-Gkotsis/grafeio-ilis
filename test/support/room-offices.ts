// Made-up offices with κατόψεις whose soldier numbers, room numbers, cadre ids and plan ids are the same, joined.
import type { AppState } from '../../src/core/model/state';
import { emptyState } from '../../src/core/model/state';
import { mergeStates, type Office } from '../../src/core/org';
import { cadre, roomPlan, step, world } from './room-world';

export const SELF = 'unit';
export const DAY = '2027-01-01';

const at = (plan: string, item: string, slot = 0) => ({ plan, item, slot });

/** One office: `n` soldiers in the rooms 1 and 2, two θάλαμοι of soldiers, one of στελέχη, people on some places. */
export function officeState(n: number): AppState {
  const rooms = Array.from({ length: 5 + n }, (_, i) => (i % 2) + 1);
  let s = world(rooms, {
    roomPlans: [roomPlan('r1', 1, 2, 3), roomPlan('r2', 2, 1, 2), roomPlan('st', null, 1, 1)],
    cadreList: [cadre('k', { livesIn: true }), cadre('m', { livesIn: true }), cadre('z', { livesIn: true })],
  });
  const service = { id: 'v', name: 'ΕΞΩ', short: 'ΕΞ', perDay: 1, h24: false, hkCol: 'allh' };
  s.settings = {
    ...s.settings,
    cadreDuty: { ...emptyState().settings.cadreDuty!, groups: [{ id: 'g', name: 'Ο', services: [service] }] },
  } as AppState['settings'];
  s.cadreDuties = [{ id: 'd', cid: 'z', svc: 'v', date: DAY }] as AppState['cadreDuties'];
  s = step(s, { t: 'giveBed', who: 'p:1', ...at('r1', 'b1') });
  s = step(s, { t: 'giveBed', who: 'p:2', ...at('r2', 'b1') });
  s = step(s, { t: 'giveBed', who: 'c:k', ...at('st', 'b1') });
  if (n > 1) s = step(s, { t: 'giveBed', who: 'p:3', ...at('r1', 'b1', 1) });
  s = step(s, { t: 'giveLocker', who: 'p:1', on: true, ...at('r1', 'l1') });
  s = step(s, { t: 'giveLocker', who: 'c:k', on: true, ...at('r1', 'l1') });
  s.statuses.push({ id: 'x', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: DAY, to: '2027-01-05' });
  s.statuses.push({ id: 'y', pid: 2, type: 'NOS', from: DAY, to: DAY });
  return s;
}

export const office = (id: string, name: string): Office => ({ id, level: 'company', name });

/** The own office, a λόχος, a second λόχος and its διμοιρία, in the order the join takes them. */
export function offices() {
  return [
    { office: office(SELF, 'Μονάδα'), state: officeState(0), own: true as const },
    { office: office('a', '1ος Λόχος'), state: officeState(1), slot: 0 },
    { office: office('b', '2ος Λόχος'), state: officeState(2), slot: 1 },
    { office: office('c', '1η Διμοιρία'), state: officeState(3), slot: 100 },
  ];
}

export function joinedRooms() {
  const all = offices();
  return { all, joined: mergeStates(all, all[0].state.settings, { self: SELF }) };
}
