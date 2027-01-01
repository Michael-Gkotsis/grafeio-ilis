// The numbers of the beds and φοριαμοί of a θάλαμος.
//
// Purpose: `numbered` (a number for every bed and φοριαμός that has none), `renumber` (all again, «Αρίθμησε από την
//   αρχή») and `noProblem` (why the numbers cannot be saved).
// Does NOT: change places, people or anything but the numbers.
// Owner layer: core/rooms (pure). A bed keeps its number in `item.no`, each door of a φοριαμός in `slot.no`.
// Why: beds and φοριαμοί count apart, and two of a kind in one θάλαμος may never share a number.
// Covering test: test/room-plans.test.ts.
import type { RoomItem, RoomPlan, RoomSlot } from '../model/roomPlan';
import { upperKey } from '../lib/text';
import { isBed, isLock, newSlots } from './pieces';

/** Longest number of a bed or a φοριαμός, in characters. */
export const NO_MAX = 6;
/** Pieces whose left edges are closer than this (cm) stand in the same column. */
const COLUMN_CM = 40;

const text = (no: string | undefined): string => String(no ?? '').trim();
const slotsOf = (it: RoomItem): RoomSlot[] => it.slots ?? newSlots(it.k);

/** A counter of the smallest free whole numbers, as text. */
function counter(used: string[]): () => string {
  const taken = new Set(used.map((x) => upperKey(x)));
  let n = 0;
  return () => {
    do n++;
    while (taken.has(String(n)));
    return String(n);
  };
}

const bedNos = (items: RoomItem[]): string[] => items.flatMap((it) => (isBed(it.k) ? [text(it.no)] : []));
const lockNos = (items: RoomItem[]): string[] =>
  items.flatMap((it) => (isLock(it.k) ? slotsOf(it).map((s) => text(s.no)) : []));

/**
 * The items with a number on every bed and on every door of a φοριαμός that had none: the smallest free whole number,
 * in the order of the list. Numbers that are there stay. The input is not changed.
 */
export function numbered(items: RoomItem[]): RoomItem[] {
  const bed = counter(bedNos(items).filter(Boolean));
  const lock = counter(lockNos(items).filter(Boolean));
  return items.map((it) => {
    if (isBed(it.k)) return text(it.no) ? it : { ...it, no: bed() };
    if (isLock(it.k)) return { ...it, slots: slotsOf(it).map((s) => (text(s.no) ? s : { ...s, no: lock() })) };
    return it;
  });
}

/** The pieces in reading order: the left column from top to bottom, then the next column to the right. */
function inReadingOrder(items: RoomItem[]): RoomItem[] {
  const columns: { x: number; list: RoomItem[] }[] = [];
  for (const it of [...items].sort((a, b) => a.x - b.x)) {
    const last = columns.at(-1);
    if (last && it.x - last.x < COLUMN_CM) last.list.push(it);
    else columns.push({ x: it.x, list: [it] });
  }
  return columns.flatMap((c) => [...c.list].sort((a, b) => a.y - b.y || a.x - b.x));
}

/**
 * All numbers again, 1..n for the beds and 1..n for the φοριαμοί, in reading order. The doors of a piece turned by 180
 * or 270 are counted from its far end, so the numbers still grow to the right and down. The order of the list stays.
 */
export function renumber(items: RoomItem[]): RoomItem[] {
  const done = new Map<string, RoomItem>();
  let bed = 0;
  let lock = 0;
  for (const it of inReadingOrder(items)) {
    if (isBed(it.k)) done.set(it.id, { ...it, no: String(++bed) });
    else if (isLock(it.k)) {
      const slots = slotsOf(it);
      const backwards = it.r === 180 || it.r === 270;
      const nos = slots.map(() => String(++lock));
      if (backwards) nos.reverse();
      done.set(it.id, { ...it, slots: slots.map((s, i) => ({ ...s, no: nos[i] })) });
    }
  }
  return items.map((it) => done.get(it.id) ?? it);
}

/** The reason for one kind, or null. `one` = «Ένα κρεβάτι», `two` = «Δύο κρεβάτια». */
function problemOf(nos: string[], one: string, two: string): string | null {
  const seen = new Set<string>();
  for (const no of nos) {
    if (!no) return `${one} δεν έχει αριθμό.`;
    if (no.length > NO_MAX) return `Ο αριθμός «${no}» είναι μεγάλος (έως ${NO_MAX} χαρακτήρες).`;
    const key = upperKey(no);
    if (seen.has(key)) return `${two} έχουν τον αριθμό «${no}».`;
    seen.add(key);
  }
  return null;
}

/** Why the numbers of the room cannot be saved (empty, too long, or used twice), or null. */
export const noProblem = (plan: Pick<RoomPlan, 'items'>): string | null =>
  problemOf(bedNos(plan.items), 'Ένα κρεβάτι', 'Δύο κρεβάτια') ??
  problemOf(lockNos(plan.items), 'Ένας φοριαμός', 'Δύο φοριαμοί');
