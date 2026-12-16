// The map of the general services Excel: one layout, the seats of each set (PC.5b, Michael 15/12, mockup C11).
//
// Purpose: when the unit has ONE services file for several sets («Σετ υπηρεσιών»), the texts, lists, back page and row
//   changes of the form are the same for every set and only the seat cells differ. `sharedOf` / `shareInto` / `sharePlan`
//   copy the shared part of a saved map into the maps of the other sets of the same file; `sameNameProps` proposes the cell
//   of a seat from the seat with the same service name and number in another set; `setMarks` gives the buttons of the set
//   switch (done, seats with no answer); `hideFor` finds the row action «Τίποτα σε αυτό το σετ».
// Does NOT: read a file, save anything or change the stored shape of a map. Main builds the command, the screen draws.
// Owner layer: core/excel-in (pure).
// Why: a seat cell belongs to ONE set: its key is the seat of a service of that set. Everything else is the layout of the
//   file. @decision PC.5b: a `cd:` seat is a cadre duty of the unit, the same in every set, so it is SHARED; a text cell with
//   `k` speaks about a seat of one set, so it stays with the set (like a seat cell).
// Covering test: test/pc5b-share.test.ts.
import type { Phase } from '../model/duty';
import type { Settings } from '../model/settings';
import { genSets } from '../forms/svcSource';
import { upperKey } from '../lib/text';
import { mapCheck, type SvcOpt } from './cellMapEdit';
import { cellMapFor, cellMapsOf } from './cellMapRead';
import { cdOf } from './cellMapSources';
import { shiftSlots } from './cellMapShift';
import type { CellMap, MapSlot, RowOp } from './cellMapTypes';

const place = (slot: { ref: string; sheet?: string }) => (slot.sheet || '') + '!' + slot.ref;

/** True for a cell that belongs to ONE set: the seat of a service of the set, or a text about such a seat. */
export const ownSlot = (slot: MapSlot): boolean =>
  (slot.t === 'seat' && cdOf(slot.k) == null) || (slot.t === 'text' && !!slot.k);

/** True when `next` starts with the changes `old` has, the same ones in the same order. */
export const opsExtend = (old: RowOp[], next: RowOp[]): boolean =>
  old.length <= next.length && old.every((op, i) => JSON.stringify(op) === JSON.stringify(next[i]));

/** The cells of the map without the cells of one set: texts, lists, back page, counts and cadre duties. */
export const sharedOf = (map: CellMap): MapSlot[] => map.slots.filter((slot) => !ownSlot(slot));

/** Why the map of a set was not changed: another sheet, or row changes that do not continue the saved ones. */
export interface StaleSet {
  id: string;
  name: string;
  why: 'ops' | 'sheet';
}

/** Why the shared part of `src` cannot go into `other`: another sheet, or row changes that do not continue its own; else null. */
const staleWhy = (src: { sheet: string; ops?: RowOp[] }, other: CellMap): StaleSet['why'] | null =>
  other.sheet !== src.sheet ? 'sheet' : opsExtend(other.ops || [], src.ops || []) ? null : 'ops';

/**
 * The sets of the general file whose map a save of the set `key.phase` leaves as it is (the screen says it after the save).
 * @param key the saved map: its file (`hash`), set, sheet and row changes
 */
export function staleSets(st: Settings, key: { hash: string; phase: Phase; sheet: string; ops?: RowOp[] }): StaleSet[] {
  return genSets(st)
    .filter((set) => set.id !== key.phase)
    .flatMap((set) => {
      const other = cellMapFor(st, 'services', key.hash, set.id);
      const why = other ? staleWhy(key, other) : null;
      return why ? [{ id: set.id, name: set.name, why }] : [];
    });
}

/**
 * The map of another set after the shared part of `src` came in.
 * @param other the map of the other set on the same file; null = it has none yet (a new map with the shared part only, not done)
 * @param fresh the id and the screen name of a map that is made new (`other` null)
 * @returns the new map, or `why` when it is left as it is: the row changes of `other` are not the first ones of `src`, or the
 *   sheets differ. A cell of the other set for a seat is never taken by a shared cell: its seat wins.
 */
export function shareInto(
  src: CellMap,
  other: CellMap | null,
  fresh: { id: string; phase: Phase },
): { ok: true; map: CellMap } | { ok: false; why: StaleSet['why'] } {
  const ops = src.ops || [];
  const why = other ? staleWhy(src, other) : null;
  if (why) return { ok: false, why };
  const added = ops.slice(other?.ops?.length || 0);
  const own = added.reduce<MapSlot[]>((slots, op) => shiftSlots(slots, op), (other?.slots || []).filter(ownSlot));
  const taken = new Set(own.map(place));
  const map: CellMap = {
    id: other?.id ?? fresh.id,
    kind: 'services',
    phase: other?.phase ?? fresh.phase,
    name: other?.name ?? src.name,
    sheet: src.sheet,
    hash: src.hash,
    done: other?.done ?? false,
    slots: [...sharedOf(src).filter((slot) => !taken.has(place(slot))), ...own],
    skip: other?.skip ?? [],
    ...(other?.skipSeen ? { skipSeen: other.skipSeen } : {}),
    ...(other?.copies ? { copies: other.copies } : {}),
    ...(ops.length ? { ops } : {}),
    ...(src.keep?.length ? { keep: src.keep } : {}),
    ...(src.grow?.length ? { grow: src.grow } : {}),
    ...(src.dnBoth ? { dnBoth: true as const } : {}),
    ...(src.seen ? { seen: src.seen } : {}),
  };
  return { ok: true, map };
}

/**
 * What a save of `map` (a set of the general file) does to the other sets that come out from the same file.
 * @param newId makes the id of a map that a set did not have
 * @returns `also` = the maps to save in the same command; `stale` = the sets left as they are
 */
export function sharePlan(st: Settings, map: CellMap, newId: () => string): { also: CellMap[]; stale: StaleSet[] } {
  const sets = map.kind === 'services' ? genSets(st).filter((x) => x.id !== map.phase) : [];
  const done = sets.map((set) => ({
    set,
    r: shareInto(map, cellMapFor(st, 'services', map.hash, set.id), { id: newId(), phase: set.id }),
  }));
  return {
    also: done.flatMap((x) => (x.r.ok ? [x.r.map] : [])),
    stale: done.flatMap((x) => (x.r.ok ? [] : [{ id: x.set.id, name: x.set.name, why: x.r.why }])),
  };
}

/** The sentence under a save for the sets that were left as they are; empty when there are none. */
export function staleText(stale: StaleSet[]): string {
  return stale
    .map((x) =>
      x.why === 'sheet'
        ? 'Το ' + x.name + ' έχει χάρτη σε άλλο φύλλο: άνοιξέ το και αποθήκευσέ το ξανά.'
        : 'Το ' + x.name + ' έχει άλλες αλλαγές γραμμών: άνοιξέ το και αποθήκευσέ το ξανά.',
    )
    .join(' ');
}

/** One button of the set switch. `open` = seats of the set with no answer. */
export interface SetMark {
  id: string;
  name: string;
  done: boolean;
  open: number;
}

/** The seats of services with no name cell and no «not on this form». */
export const openSeats = (svcs: SvcOpt[], slots: MapSlot[], skip: string[]): number =>
  mapCheck(svcs, slots, skip).noCell.reduce((sum, svc) => sum + svc.seats.length, 0);

/**
 * The buttons of the set switch for the file with the sha1 `hash`: every set of the general file, with ✓ when its map is
 * saved as done and the seats still without an answer.
 */
export function setMarks(st: Settings, hash: string, svcsOf: (phase: Phase) => SvcOpt[]): SetMark[] {
  return genSets(st).map((set) => {
    const saved = cellMapFor(st, 'services', hash, set.id);
    return { ...set, done: !!saved?.done, open: openSeats(svcsOf(set.id), saved?.slots || [], saved?.skip || []) };
  });
}

/**
 * The proposals of the seats of this set that have no cell: the cell of the seat with the SAME service name (accents and
 * case do not count) and the same seat number in the map of another set of the file. The cell goes through the row changes
 * this set has and the other map did not know yet; an other map whose changes are not the first ones of `ops` gives nothing.
 * @param mine the services of this set; `slots` its cells; `ops` its row changes
 * @param others the other sets with their saved map and services
 */
export function sameNameProps(
  mine: SvcOpt[],
  slots: MapSlot[],
  ops: RowOp[],
  others: { map: CellMap; svcs: SvcOpt[] }[],
): MapSlot[] {
  const taken = new Set(slots.map(place));
  const found: MapSlot[] = [];
  for (const svc of mine) {
    for (const [i, seat] of svc.seats.entries()) {
      if (slots.some((slot) => slot.t === 'seat' && slot.k === seat.k)) continue;
      for (const other of others) {
        if (!opsExtend(other.map.ops || [], ops)) continue;
        const twin = other.svcs.find((x) => upperKey(x.label) === upperKey(svc.label));
        const key = twin?.seats[i]?.k;
        const from = key ? other.map.slots.filter((slot) => slot.t === 'seat' && slot.k === key) : [];
        const moved = ops
          .slice(other.map.ops?.length || 0)
          .reduce<MapSlot[]>((cells, op) => shiftSlots(cells, op), from)
          .filter((slot) => !taken.has(place(slot)));
        if (!moved.length) continue;
        for (const slot of moved) {
          taken.add(place(slot));
          found.push({ ...slot, k: seat.k } as MapSlot);
        }
        break;
      }
    }
  }
  return found;
}

/** The other sets of the general file that have a saved map for `hash`, with their services (for `sameNameProps`). */
export function otherSets(
  st: Settings,
  hash: string,
  phase: Phase,
  svcsOf: (phase: Phase) => SvcOpt[],
): { map: CellMap; svcs: SvcOpt[] }[] {
  const maps = cellMapsOf(st);
  return genSets(st)
    .filter((x) => x.id !== phase)
    .flatMap((x) => {
      const map = maps.find((m) => m.kind === 'services' && m.hash === hash && m.phase === x.id);
      return map ? [{ map, svcs: svcsOf(x.id) }] : [];
    });
}

/**
 * The row of a seat cell of ANOTHER set that this set does not use («Τίποτα σε αυτό το σετ»): the service of the other set
 * to give a `hide` change, or null when the row cannot be hidden safely. It can when exactly one other set has seat cells
 * in the row, the cell belongs to a service this set does not have (else the export would not hide the row on this set's
 * days) and this set has no cell in the row.
 * @param row the row of the selected cell, as it is after the changes
 */
export function hideFor(
  row: number,
  mineSvcs: SvcOpt[],
  slots: MapSlot[],
  others: { map: CellMap; svcs: SvcOpt[] }[],
  rowOf: (ref: string) => number,
): string | null {
  if (slots.some((slot) => !slot.sheet && rowOf(slot.ref) === row)) return null;
  const hits = others.flatMap((other) =>
    other.map.slots
      .filter((slot) => slot.t === 'seat' && !slot.sheet && rowOf(slot.ref) === row && cdOf(slot.k) == null)
      .map((slot) => other.svcs.find((svc) => svc.seats.some((seat) => seat.k === (slot as { k: string }).k))?.value)
      .filter((value): value is string => !!value),
  );
  const values = [...new Set(hits)];
  const sets = others.filter((other) =>
    other.map.slots.some((slot) => slot.t === 'seat' && !slot.sheet && rowOf(slot.ref) === row),
  );
  if (values.length !== 1 || sets.length !== 1) return null;
  return mineSvcs.some((svc) => svc.value === values[0]) ? null : values[0];
}
