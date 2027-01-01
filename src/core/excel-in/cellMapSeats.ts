// Which seats of a service already have a cell on the screen «Χάρτης…», and the order the seat choices come in.
//
// Purpose: `seatHasCell` answers «does this seat have a cell for this part?» (any cell with a name in it counts for a
//   name part: «rank and name» and «name» are the same seat), `seatChoices` gives the seats of a service with the free
//   ones first and the ones with a cell last (marked `done`, the screen shows a ✓), `columnPart` gives the part a seat
//   cell put by hand starts with: the one the other seat cells of its column write.
// Does NOT: change the draft or draw anything.
// Owner layer: core/excel-in (pure).
// Why: a new cell used to open on the first seat of the list, so the same seat twice was easy (P-075). `freeSeats`
//   (cellMapEdit.ts) uses the same check, so the seat proposed for a new cell is the first seat with no cell.
// Covering test: test/pr214-seats.test.ts.
import { columnKey, isNamePart, type ComboPart, type MapSlot, type SeatPart } from './cellMap';
import { refRC } from './cellMapShift';

/** One seat of a service as a choice of the screen. `done` = it has a cell already. */
export interface SeatChoice {
  k: string;
  label: string;
  done: boolean;
}

/**
 * True when seat `k` has a cell for `part`: the same part, or any part with a name in it when `part` has one.
 * @param own cells that do not count (the cells the user is answering for now take a seat again)
 * @param parts the fields of an `own` part: a cell of another own field does not count
 */
export function seatHasCell(
  slots: MapSlot[],
  k: string,
  part: SeatPart,
  own: string[] = [],
  parts?: ComboPart[],
): boolean {
  return slots.some(
    (slot) =>
      slot.t === 'seat' &&
      slot.k === k &&
      !own.includes(slot.ref) &&
      (columnKey(slot) === columnKey({ part, parts }) || (isNamePart(part) && isNamePart(slot.part))),
  );
}

/** The seats of a service, the ones with no cell first (each group in the order of the service). */
export function seatChoices(
  seats: { k: string; label: string }[],
  slots: MapSlot[],
  part: SeatPart,
  own: string[] = [],
  parts?: ComboPart[],
): SeatChoice[] {
  const all = seats.map((seat): SeatChoice => ({ ...seat, done: seatHasCell(slots, seat.k, part, own, parts) }));
  return [...all.filter((seat) => !seat.done), ...all.filter((seat) => seat.done)];
}

/**
 * The seat cell a new seat cell copies from its column: one with the most common part among the seat cells (answered or
 * proposed, on the sheet of the map) in the same column; on a tie the nearest cell above wins (else the nearest below).
 * @param slots the cells of the map; `props` the open proposals
 * @returns null when the column has no seat cell
 */
export function columnCell(slots: MapSlot[], props: MapSlot[], ref: string): Extract<MapSlot, { t: 'seat' }> | null {
  const at = refRC(ref);
  const cells = [...slots, ...props].flatMap((slot) => {
    const there = slot.t === 'seat' && !slot.sheet && slot.ref !== ref ? refRC(slot.ref) : null;
    return slot.t === 'seat' && there && there.c === at.c ? [{ slot, gap: at.r - there.r }] : [];
  });
  const count = (part: SeatPart) => cells.filter((cell) => cell.slot.part === part).length;
  // nearest above = smallest positive gap; cells below come after every cell above
  const rank = (gap: number) => (gap > 0 ? gap : 1e6 - gap);
  const best = [...cells].sort((a, b) => count(b.slot.part) - count(a.slot.part) || rank(a.gap) - rank(b.gap))[0];
  return best ? best.slot : null;
}

/** The part of `columnCell`. */
export const columnPart = (slots: MapSlot[], props: MapSlot[], ref: string): SeatPart | null =>
  columnCell(slots, props, ref)?.part ?? null;
