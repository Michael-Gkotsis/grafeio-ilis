// A place of a κάτοψη: how it is named, found and written.
//
// Purpose: `PlaceRef` / `Give`, `slotAt`, `whoName`, `placeText`, `stored` (refs as saved), `rewrite` (write one place,
//   dropping the refs that no longer count) and `removeWho` (a person off every bed or every φοριαμός).
// Does NOT: decide who may go where (core/commands/handlers/roomPlaces.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Why: nothing edits a plan when a man leaves or moves, so old refs go only when their place is written again.
// Covering test: test/room-places.test.ts.
import type { RoomPlan, RoomSlot, WhoRef } from '../model/roomPlan';
import { shortName } from '../model/person';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { isBed, slotCode } from './pieces';
import { planName } from './plans';
import { roomIndex, type SlotAt } from './roomIndex';
import { liveWho } from './valid';

/** One place: the ids of the plan and of the piece, and the index of the level or door. */
// `type`, not `interface`: a stored command (orders, proposals) must be a record of keys
export type PlaceRef = {
  plan: string;
  item: string;
  slot: number;
};

/**
 * A person for a place, as the spreading proposes him (spread.ts). `with` = how many are on the door of a φοριαμός
 * before him (missing = an own door).
 */
export type Give = PlaceRef & {
  who: WhoRef;
  with?: number;
};

/** «ΣΤΡ ΠΑΠΠΑΣ Λ.» for a soldier or a cadre member; the ref itself when he is gone. */
export function whoName(s: Pick<AppState, 'people' | 'cadreList'>, ref: WhoRef): string {
  const id = ref.slice(2);
  if (ref.startsWith('p:')) {
    const p = s.people.find((x) => x.id === +id);
    return p ? [rankTxt(p), shortName(p)].filter(Boolean).join(' ') : ref;
  }
  const c = s.cadreList.find((x) => x.id === id);
  return c ? [rankTxt(c), c.last, c.first && c.first.charAt(0) + '.'].filter(Boolean).join(' ') : ref;
}

/** The place, or a refusal when the plan, the piece or the level is not there. `bed` missing = either sort. */
export function slotAt(s: AppState, ref: PlaceRef, bed?: boolean): SlotAt {
  const at = roomIndex(s).slots.find(
    (x) => x.plan.id === ref.plan && x.item.id === ref.item && x.i === ref.slot && (bed === undefined || x.bed === bed),
  );
  if (!at) throw new Error('Η θέση δεν υπάρχει.');
  return at;
}

/** «κρεβάτι 8Α, Θάλαμος 3» or «φοριαμός Φ7, Θάλαμος 3». */
export const placeText = (s: Pick<AppState, 'settings'>, at: Pick<SlotAt, 'plan' | 'item' | 'i'>): string =>
  `${isBed(at.item.k) ? 'κρεβάτι' : 'φοριαμός'} ${slotCode(at.item, at.i)}, ${planName(s, at.plan)}`;

/** The refs saved on a place, whether they count or not. */
export const stored = (at: Pick<SlotAt, 'item' | 'i'>): WhoRef[] => at.item.slots?.[at.i]?.who ?? [];

/** The refs of a place that would count if it was neither broken nor kept: the ones a rewrite keeps. */
export function staying(s: Pick<AppState, 'people' | 'cadreList'>, at: SlotAt): WhoRef[] {
  const slots = (at.item.slots ?? []).map(({ st: _st, ...rest }): RoomSlot => rest);
  return liveWho(s)(at.plan, { ...at.item, slots }, at.i);
}

/** The slot with these people; no `who` field when there is nobody. */
export function withWho(slot: RoomSlot, who: WhoRef[]): RoomSlot {
  const { who: _old, ...rest } = slot;
  return who.length ? { ...rest, who } : rest;
}

/** The plans with one place changed; every other plan and piece is the same object. */
export function rewrite(plans: RoomPlan[], ref: PlaceRef, change: (slot: RoomSlot) => RoomSlot): RoomPlan[] {
  return plans.map((p) =>
    p.id !== ref.plan
      ? p
      : {
          ...p,
          items: p.items.map((it) =>
            it.id !== ref.item
              ? it
              : { ...it, slots: (it.slots ?? []).map((x, i) => (i === ref.slot ? change(x) : x)) },
          ),
        },
  );
}

/** The places of a sort (bed or φοριαμός) where one of `refs` is saved. */
export const placesWith = (s: AppState, refs: ReadonlySet<WhoRef>, bed: boolean): SlotAt[] =>
  roomIndex(s).slots.filter((at) => at.bed === bed && stored(at).some((w) => refs.has(w)));

/** The place as a {@link PlaceRef}. */
export const refOf = (at: SlotAt): PlaceRef => ({ plan: at.plan.id, item: at.item.id, slot: at.i });

/** The plans of `s` with these people off every bed (or every φοριαμός), also where their ref no longer counts. */
export function removeWho(s: AppState, refs: ReadonlySet<WhoRef>, bed: boolean): RoomPlan[] {
  return placesWith(s, refs, bed).reduce((plans, at) => {
    const left = staying(s, at).filter((w) => !refs.has(w));
    return rewrite(plans, refOf(at), (slot) => withWho(slot, left));
  }, s.roomPlans ?? []);
}
