// Which seats of a service already have a cell on the screen «Χάρτης…», and the order the seat choices come in.
//
// Purpose: `seatHasCell` answers «does this seat have a cell for this part?» (any cell with a name in it counts for a
//   name part: «rank and name» and «name» are the same seat), `seatChoices` gives the seats of a service with the free
//   ones first and the ones with a cell last (marked `done`, the screen shows a ✓).
// Does NOT: change the draft or draw anything.
// Owner layer: core/excel-in (pure).
// Why: a new cell used to open on the first seat of the list, so the same seat twice was easy (P-075). `freeSeats`
//   (cellMapEdit.ts) uses the same check, so the seat proposed for a new cell is the first seat with no cell.
// Covering test: test/pr214-seats.test.ts.
import { isNamePart, type MapSlot, type SeatPart } from './cellMap';

/** One seat of a service as a choice of the screen. `done` = it has a cell already. */
export interface SeatChoice {
  k: string;
  label: string;
  done: boolean;
}

/**
 * True when seat `k` has a cell for `part`: the same part, or any part with a name in it when `part` has one.
 * @param own cells that do not count (the cells the user is answering for now take a seat again)
 */
export function seatHasCell(slots: MapSlot[], k: string, part: SeatPart, own: string[] = []): boolean {
  return slots.some(
    (slot) =>
      slot.t === 'seat' &&
      slot.k === k &&
      !own.includes(slot.ref) &&
      (slot.part === part || (isNamePart(part) && isNamePart(slot.part))),
  );
}

/** The seats of a service, the ones with no cell first (each group in the order of the service). */
export function seatChoices(
  seats: { k: string; label: string }[],
  slots: MapSlot[],
  part: SeatPart,
  own: string[] = [],
): SeatChoice[] {
  const all = seats.map((seat): SeatChoice => ({ ...seat, done: seatHasCell(slots, seat.k, part, own) }));
  return [...all.filter((seat) => !seat.done), ...all.filter((seat) => seat.done)];
}
