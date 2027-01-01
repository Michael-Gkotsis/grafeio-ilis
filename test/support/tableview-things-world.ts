// A made-up office with cadre, their duties and absences, weapons, vehicles, exits, leaves and medical records.
import { starterPlan } from '../../src/core/armory/starter';
import { registry } from '../../src/core/assets/assets';
import type { TableDef, ThingKey } from '../../src/core/tableview';
import type { AppState } from '../../src/shared/domain';
import type { RoomPlan, WhoRef } from '../../src/core/model/roomPlan';
import { benchState } from '../../bench/state';
import { roomPlan } from './room-world';

export const TODAY = '2026-12-15';
export const WHEN = { today: TODAY, now: 9 * 60 + 41 };

let kept: AppState | undefined;

/** The κάτοψη of the office: one rack for each rack letter of its weapons. */
function withRoom(s: AppState): AppState {
  let n = 0;
  const seats = registry(s).map((r) => ({ rack: r.a.rack || '', wpos: r.a.wpos || '' }));
  return { ...s, weaponPlans: [starterPlan(seats, () => 'room-' + ++n)] };
}

/** Built once for each test file: the full setup takes some seconds. */
export function thingsWorld(): AppState {
  if (!kept) {
    const s = withMore(benchState({ n: 60, days: 40, fut: 8, end: TODAY, unit: true, full: true }));
    kept = withRoom({ ...s, roomPlans: plansOf(s) });
  }
  return kept;
}

/** Notes, secondments, moves, «Δεν θέλει υπηρεσία», a penalty and measures: the records the bench office does not have. */
function withMore(s: AppState): AppState {
  const [a, b, c, d] = s.people.filter((p) => p.active);
  const [x, y, z] = s.cadreList.filter((m) => m.active);
  const aps = (id: string, pid: number, from: string, to: string, more: object = {}) =>
    ({ id, pid, type: 'APS' as const, from, to, ...more }) as AppState['statuses'][number];
  return {
    ...s,
    statuses: [
      ...s.statuses,
      aps('aps1', a.id, '2026-12-10', '2026-12-20', { note: '2Η ΜΟΙΡΑ' }),
      aps('aps2', b.id, '2026-12-14', '2026-12-15', { kind: 'ΣΧΟΛΕΙΟ', open: true }),
    ],
    people: s.people.map((p) =>
      p.id === c.id
        ? {
            ...p,
            moves: [{ id: 'mv1', dir: 'out' as const, why: 'ΜΕΤΑΘΕΣΗ', where: 'ΕΒΡΟΣ', on: '2026-12-28', at: '08:00' }],
          }
        : p.id === d.id
          ? { ...p, active: false, outOn: '2026-12-01', outWhy: 'ΑΠΟΛΥΣΗ', outTo: 'ΠΟΛΙΤΗΣ' }
          : p,
    ),
    notes: [
      {
        id: 'n1',
        text: 'ΝΑ ΡΩΤΗΣΩ ΤΟΝ ΙΑΤΡΟ',
        at: '2026-12-15',
        pids: [a.id],
        rem: '2026-12-14',
        remAt: '08:00',
        star: true,
      },
      { id: 'n2', text: 'ΠΑΛΙΑ ΑΝΟΙΧΤΗ', at: '2026-10-01', pids: [b.id], cids: [x.id] },
      { id: 'n3', text: 'ΤΕΛΕΙΩΣΕ', at: '2026-12-03', done: '2026-12-04' },
    ],
    cadreNoDuty: [{ id: 'nd1', cid: x.id, from: '2026-12-18', to: '2026-12-19', note: 'ΓΑΜΟΣ' }],
    cadreAbs: [
      ...s.cadreAbs,
      {
        id: 'cp1',
        cid: y.id,
        kind: 'tim',
        from: '2026-12-14',
        to: '2026-12-16',
        pun: { kind: 'Κράτηση', by: 'ΔΚΤΗΣ', lvl: 'ypo', reason: 'ΑΡΓΟΠΟΡΙΑ', on: '2026-12-13' },
      },
    ],
    settings: {
      ...s.settings,
      measures: [{ id: 'm1', name: 'ΕΛΑΦΡΙΑ', stops: { h24: true, dows: [0] }, length: { t: 'until' } }],
    },
    cadreDutyOf: {
      ...s.cadreDutyOf,
      [x.id]: {
        ...s.cadreDutyOf?.[x.id],
        measures: [{ mid: 'm1', from: '2026-12-01', to: '2026-12-31', why: 'ΓΟΝΙΚΗ' }],
      },
      [y.id]: {
        ...s.cadreDutyOf?.[y.id],
        no24: { why: 'ΠΑΙΔΙ', until: '2026-12-20' },
        measures: [{ mid: 'f:preg', from: '2026-12-01' }],
      },
      [z.id]: { ...s.cadreDutyOf?.[z.id], noDow: [0] },
    },
  } as AppState;
}

/** Two drawn θάλαμοι and one of στελέχη, with a few people in beds and on φοριαμοί. */
function plansOf(s: AppState): RoomPlan[] {
  const put = (plan: RoomPlan, refs: WhoRef[]): RoomPlan => {
    const left = [...refs];
    const doors = [...refs];
    return {
      ...plan,
      items: plan.items.map((it) => ({
        ...it,
        slots: it.slots?.map((slot) => {
          const who = (it.k === 'lock1' ? doors : left).shift();
          return who ? { ...slot, who: [who] } : slot;
        }),
      })),
    };
  };
  const soldiers = (room: number): WhoRef[] =>
    s.people.filter((p) => p.active && p.room === room).map((p): WhoRef => `p:${p.id}`);
  const cadre = s.cadreList.filter((c) => c.active).map((c): WhoRef => `c:${c.id}`);
  return [
    put(roomPlan('p1', 1, 4, 5), soldiers(1).slice(0, 5)),
    put(roomPlan('p2', 2, 3, 3), soldiers(2).slice(0, 4)),
    put(roomPlan('pc', null, 1, 2), cadre.slice(0, 2)),
  ];
}

/** A table of one kind of thing, over one day unless `period` says else. */
export const thingDef = (of: ThingKey, cols: string[], more: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'thing', of },
  cols,
  period: { k: 'range', from: TODAY, to: TODAY },
  ...more,
});
