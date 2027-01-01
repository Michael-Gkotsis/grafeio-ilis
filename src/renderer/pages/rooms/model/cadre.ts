// The people of a θάλαμος of στελέχη, and who may be picked for a place in any θάλαμος.
//
// Purpose: «Στελέχη χωρίς κρεβάτι», «Χωρίς φοριαμό», «Μένουν έξω»; `bedChoices` and `lockChoices` = the groups of the
//   search of a bed and of a φοριαμός, in the order that fits the θάλαμος; `doorsAway` = a man's φοριαμοί elsewhere.
// Does NOT: change anything (acts.ts says which command a press runs).
// Owner layer: renderer/pages/rooms (pure). Why: people.ts speaks of the soldiers; here the two kinds meet.
// @decision Michael 1/1/2027: στελέχη have θαλάμους and φοριαμούς, and can use φοριαμούς of the soldiers' rooms.
// Covering test: test/rooms-cadre.test.ts.
import type { Cadre } from '../../../../core/model/cadreRecord';
import type { RoomPlan, WhoRef } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { slotCode } from '../../../../core/rooms/pieces';
import { planName, planRouteId } from '../../../../core/rooms/plans';
import { roomIndex, type SlotAt } from '../../../../core/rooms/roomIndex';
import { BOTH, type Kinds } from './kinds';
import { bedGroups, bedName, lockGroups, personRow, type PersonGroup, type PersonRow } from './people';

const active = (s: AppState): Cadre[] => s.cadreList.filter((c) => c.active);
const ref = (c: Cadre): WhoRef => `c:${c.id}`;
const row = (c: Cadre, note = ''): PersonRow => personRow(c, ref(c), note);

const whereBed = (s: AppState, at: SlotAt | undefined, here: string): string =>
  !at ? '' : at.plan.id === here ? bedName(at) : `${planName(s, at.plan)}, ${at.item.no ?? ''}`.trim();

/** Those who live in and have no bed. */
export function noBedCadre(s: AppState): PersonRow[] {
  const { bedOf } = roomIndex(s);
  return active(s)
    .filter((c) => c.livesIn && !bedOf.has(ref(c)))
    .map((c) => row(c));
}

/** Those with no φοριαμός who sleep in `plan`, or live in and have no bed. */
export function noLockCadre(s: AppState, plan: RoomPlan): PersonRow[] {
  const { bedOf, lockersOf } = roomIndex(s);
  return active(s).flatMap((c) => {
    const bed = bedOf.get(ref(c));
    if (lockersOf.has(ref(c)) || (bed ? bed.plan.id !== plan.id : !c.livesIn)) return [];
    return [row(c, bed ? `κρεβάτι ${bed.item.no ?? ''}` : '')];
  });
}

/** Those who sleep outside the unit. */
export function outsideCadre(s: AppState): PersonRow[] {
  const { bedOf } = roomIndex(s);
  return active(s)
    .filter((c) => !c.livesIn && !bedOf.has(ref(c)))
    .map((c) => row(c));
}

// For a bed of a θάλαμος of στελέχη: who lives in with none, then with one, then who lives out.
function cadreBedGroups(s: AppState, here: string): PersonGroup[] {
  const { bedOf } = roomIndex(s);
  const withBed = active(s).flatMap((c) => {
    const at = bedOf.get(ref(c));
    return at ? [row(c, whereBed(s, at, here))] : [];
  });
  return [
    { title: 'Χωρίς κρεβάτι', rows: noBedCadre(s) },
    { title: 'Με κρεβάτι', rows: withBed },
    { title: 'Μένουν έξω', rows: outsideCadre(s) },
  ];
}

/** For a bed: στελέχη only in their own θάλαμοι; in a soldiers' one the soldiers, then the στελέχη. */
export function bedChoices(s: AppState, plan: RoomPlan, kinds: Kinds = BOTH): PersonGroup[] {
  if (plan.kind === 'c') return kinds.c ? cadreBedGroups(s, plan.id) : [];
  const soldiers = kinds.s ? bedGroups(s, plan.id) : [];
  if (!kinds.c) return soldiers;
  const { bedOf } = roomIndex(s);
  const rows = active(s).map((c) => row(c, whereBed(s, bedOf.get(ref(c)), plan.id)));
  return [...soldiers, { title: 'Στελέχη', rows }];
}

/**
 * For a φοριαμός: in a θάλαμος of στελέχη the cadre first and the soldiers at the end.
 * @param on - who is on it already
 */
export function lockChoices(s: AppState, on: readonly WhoRef[], plan: RoomPlan, kinds: Kinds = BOTH): PersonGroup[] {
  const groups = lockGroups(s, on, plan);
  const soldiers = kinds.s ? groups.slice(0, 2) : [];
  if (plan.kind === 's') return [...soldiers, ...(kinds.c ? groups.slice(2) : [])];
  const { lockersOf } = roomIndex(s);
  const codes = (c: Cadre) => (lockersOf.get(ref(c)) ?? []).map((d) => slotCode(d.item, d.i)).join(', ');
  const rows = kinds.c ? active(s).flatMap((c) => (on.includes(ref(c)) ? [] : [row(c, codes(c))])) : [];
  const near = new Set(noLockCadre(s, plan).map((r) => r.who));
  return [
    { title: 'Χωρίς φοριαμό', rows: rows.filter((r) => !r.note).sort((a, b) => +near.has(b.who) - +near.has(a.who)) },
    { title: 'Με φοριαμό', rows: rows.filter((r) => r.note) },
    { title: 'Στρατιώτες', rows: soldiers.flatMap((g) => g.rows) },
  ];
}

/** A φοριαμός of a man in another θάλαμος than `here`: its words and the route to it. */
export interface DoorAway {
  key: string;
  text: string;
  rmId: number | string;
}

/** «Φ7 · Θάλαμος 3, με άλλους 2», one for each door outside `here`. */
export function doorsAway(s: AppState, who: WhoRef, here: string): DoorAway[] {
  return (roomIndex(s).lockersOf.get(who) ?? []).flatMap((at) => {
    if (at.plan.id === here) return [];
    const others = at.live.length - 1;
    const shared = others ? `, ${others === 1 ? 'με άλλον' : 'με άλλους'} ${others}` : '';
    const code = slotCode(at.item, at.i);
    return [
      {
        key: `${at.plan.id}:${at.item.id}:${at.i}`,
        text: `${code} · ${planName(s, at.plan)}${shared}`,
        rmId: planRouteId(at.plan),
      },
    ];
  });
}
