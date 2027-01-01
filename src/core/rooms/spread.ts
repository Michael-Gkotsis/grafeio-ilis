// «Μοίρασε»: a proposal of who takes which free bed and φοριαμός. The command `spreadPlaces` applies it.
//
// Purpose: `spreadBeds` and `spreadLockers`: the list of `Give` and who is left, with the reason.
// Does NOT: change the state, move a person who has a bed or a φοριαμός, or use a broken or kept place.
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the user sees the whole proposal before one undo applies it.
// Covering test: test/room-spread.test.ts.
import type { WhoRef } from '../model/roomPlan';
import { roomLong } from '../model/roomNames';
import type { AppState } from '../model/state';
import { refOf, type Give } from './places';
import { cadrePlans, planName, soldierPlans } from './plans';
import { roomIndex, type RoomIndex, type SlotAt } from './roomIndex';

/** A person who got nothing, with the reason in Greek. */
export interface Left {
  who: WhoRef;
  why: string;
}
/** The places to give and the people left over. */
export interface Spread {
  give: Give[];
  left: Left[];
}

const NO_BED = 'Δεν υπάρχει ελεύθερο κρεβάτι';
const byNo = new Intl.Collator('el', { numeric: true }).compare;

/** The plans in scope: the soldiers' ones by room, then the cadre ones. `ids` missing = all. */
function scope(s: AppState, ids: string[] | undefined) {
  const wanted = (id: string) => !ids || ids.includes(id);
  return [...soldierPlans(s), ...cadrePlans(s)].filter((p) => wanted(p.id));
}

const fine = (at: SlotAt): boolean => !at.item.slots![at.i].st;
const noOf = (at: SlotAt): string => (at.bed ? at.item.no : at.item.slots![at.i].no) ?? '';

/** The fine places of a sort of one plan, in number order; of one bed the lower level first. */
function placesOfPlan(index: RoomIndex, plan: string, bed: boolean): SlotAt[] {
  return index.slots
    .filter((at) => at.plan.id === plan && at.bed === bed && fine(at))
    .sort((a, b) => byNo(noOf(a), noOf(b)) || b.i - a.i);
}

interface Room {
  plan: string;
  room: number;
  free: SlotAt[];
}

/** The θάλαμος with the most free beds (the first by room number on a tie), or undefined when none has one. */
const emptiest = (rooms: Room[]): Room | undefined =>
  rooms.reduce<Room | undefined>((best, r) => (r.free.length > (best?.free.length ?? 0) ? r : best), undefined);

const take = (out: Spread, who: WhoRef, at: SlotAt): void => {
  out.give.push({ ...refOf(at), who });
};

/** The soldiers: first in their own θάλαμος, then those with none (and with `move` those whose θάλαμος is full). */
function soldiers(s: AppState, rooms: Room[], opts: { filtered: boolean; move?: boolean }, out: Spread): void {
  const { bedOf } = roomIndex(s);
  const waiting = s.people
    .filter((p) => p.active && !bedOf.has(`p:${p.id}`))
    .sort((a, b) => (a.room ?? 0) - (b.room ?? 0));
  const rest: { who: WhoRef; full?: string }[] = [];
  for (const p of waiting) {
    const who: WhoRef = `p:${p.id}`;
    if (p.room == null) {
      rest.push({ who });
      continue;
    }
    const own = rooms.find((r) => r.room === p.room);
    const at = own?.free.shift();
    if (at) take(out, who, at);
    else if (own) rest.push({ who, full: `Ο ${roomLong(s.settings, p.room)} δεν έχει ελεύθερο κρεβάτι` });
    // with chosen plans the other θάλαμοι are not asked about
    else if (!opts.filtered) out.left.push({ who, why: `Ο ${roomLong(s.settings, p.room)} δεν έχει κάτοψη` });
  }
  // stable sort: those with no θάλαμος first
  for (const w of rest.sort((a, b) => Number(!!a.full) - Number(!!b.full))) {
    const at = w.full && !opts.move ? undefined : emptiest(rooms)?.free.shift();
    if (at) take(out, w.who, at);
    else out.left.push({ who: w.who, why: w.full && !opts.move ? w.full : NO_BED });
  }
}

/**
 * Beds for the people who have none: soldiers in strength, and the cadre who live in (`livesIn`) on the beds of the
 * cadre plans. `plans` = only these θάλαμοι; `move` = a soldier whose own θάλαμος is full goes to another one.
 */
export function spreadBeds(s: AppState, opts: { plans?: string[]; move?: boolean } = {}): Spread {
  const index = roomIndex(s);
  const plans = scope(s, opts.plans);
  const freeOf = (id: string) => placesOfPlan(index, id, true).filter((at) => !at.live.length);
  const out: Spread = { give: [], left: [] };
  const rooms = plans.flatMap((p) => (p.kind === 's' ? [{ plan: p.id, room: p.room!, free: freeOf(p.id) }] : []));
  if (!opts.plans || rooms.length) soldiers(s, rooms, { filtered: !!opts.plans, move: opts.move }, out);
  const own = plans.filter((p) => p.kind === 'c');
  if (opts.plans && !own.length) return out;
  const free = own.flatMap((p) => freeOf(p.id));
  for (const c of s.cadreList) {
    const who: WhoRef = `c:${c.id}`;
    if (!c.active || !c.livesIn || index.bedOf.has(who)) continue;
    const at = free.shift();
    if (at) take(out, who, at);
    else out.left.push({ who, why: own.length ? NO_BED : 'Δεν υπάρχει θάλαμος στελεχών' });
  }
  return out;
}

/** What {@link spreadLockers} may be told. */
export interface LockerOpts {
  plans?: string[];
  share?: boolean;
  /** Beds of the same proposal: their people count as sleeping there, so they get a φοριαμός in the same step. */
  beds?: Give[];
  /** Only these people. */
  only?: ReadonlySet<WhoRef>;
}

/** The people with a bed in this plan and no φοριαμός anywhere: soldiers in the order of the list, then cadre. */
function wanting(s: AppState, index: RoomIndex, plan: string, opts: LockerOpts): WhoRef[] {
  const refs: WhoRef[] = [...s.people.map((p): WhoRef => `p:${p.id}`), ...s.cadreList.map((c): WhoRef => `c:${c.id}`)];
  const coming = new Map((opts.beds ?? []).map((g) => [g.who, g.plan]));
  const bedPlan = (w: WhoRef) => coming.get(w) ?? index.bedOf.get(w)?.plan.id;
  return refs.filter((w) => bedPlan(w) === plan && !index.lockersOf.has(w) && (!opts.only || opts.only.has(w)));
}

/**
 * One own door for each person with a bed in the plan and no φοριαμός; with `share` the rest go two on a door, then
 * three. Only the doors of the same plan. `plans` = only these θάλαμοι.
 */
export function spreadLockers(s: AppState, opts: LockerOpts = {}): Spread {
  const index = roomIndex(s);
  const out: Spread = { give: [], left: [] };
  for (const plan of scope(s, opts.plans)) {
    const people = wanting(s, index, plan.id, opts);
    if (!people.length) continue;
    const doors = placesOfPlan(index, plan.id, false).map((at) => ({ at, n: at.live.length }));
    for (const who of people) {
      // own door first, then a second person, then a third
      const door = (opts.share ? [0, 1, 2] : [0]).map((n) => doors.find((d) => d.n === n)).find(Boolean);
      if (!door) {
        out.left.push({ who, why: `${planName(s, plan)}: δεν έχει ελεύθερο φοριαμό` });
        continue;
      }
      out.give.push({ ...refOf(door.at), who, ...(door.n && { with: door.n }) });
      door.n++;
    }
  }
  return out;
}
