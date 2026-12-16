// Template map: the rows of a NEW service on the unit's own services form (PC.4a, «Νέα υπηρεσία» › «Στο χαρτί»).
//
// Purpose: `placeRows` finds the rows a service has on the sheet (from the cells of its seats), `placeOp` makes the `copy` change
//   «copy the rows of service X below the rows of service Y, for the new service» that the map screen then runs like a copy made
//   by hand (P-151, P-152), and `placeCounts` says how many rows and proposals the copy has (for the words of the screen).
// Does NOT: write a file, store a map or run the copy (the screen «Χάρτης…» does, and the unit's file never changes), or guess when
//   the service has no seat cell: then there is nothing to copy and the answer is null.
// Owner layer: core/excel-in (pure).
// Why: Michael 15/12, Q17 = «wait»: saving a new service stores nothing for the unit's Excel; the map opens with the rows already
//   copied and the user presses «Αποθήκευση και χρήση» when the proposals are right.
// Covering test: test/pc4-place.test.ts.
import type { SvcOpt } from './cellMapEdit';
import { refRC } from './cellMapShift';
import { copyAdds, MAX_OP_ROWS, type CopyOp, type MapSlot } from './cellMapTypes';

/** The first row, the number of rows and the last row (all from 1) a service takes on the sheet. */
export interface PlaceRows {
  r: number;
  n: number;
  to: number;
}

/**
 * The rows of the service `value` on the main sheet: from its first seat cell to its last one.
 * @param slots the cells of the map (cells of another sheet are not counted)
 * @param svcs the services of the form (`mapServices`)
 * @returns null when no seat of the service has a cell, or the rows are too many for one change
 */
export function placeRows(slots: MapSlot[], svcs: SvcOpt[], value: string): PlaceRows | null {
  const svc = svcs.find((x) => x.value === value);
  if (!svc) return null;
  const keys = new Set(svc.seats.map((seat) => seat.k));
  const rows = slots.flatMap((slot) =>
    slot.t === 'seat' && !slot.sheet && keys.has(slot.k) ? [refRC(slot.ref).r] : [],
  );
  if (!rows.length) return null;
  const r = Math.min(...rows);
  const to = Math.max(...rows);
  return to - r + 1 > MAX_OP_ROWS ? null : { r, n: to - r + 1, to };
}

/**
 * The change «copy the rows of `like` for the service `value`»: ONE copy, directly below the last row of `under` (the service
 * the new one follows in the app's own order), else below the rows of `like`.
 * @param under `SvcOpt.value` of the service above the new one; missing or without cells = below `like`
 */
export function placeOp(slots: MapSlot[], svcs: SvcOpt[], like: string, value: string, under?: string): CopyOp | null {
  const src = placeRows(slots, svcs, like);
  if (!src || !svcs.some((x) => x.value === value)) return null;
  const after = under && under !== value ? placeRows(slots, svcs, under) : null;
  return { t: 'copy', r: src.r, n: src.n, to: (after || src).to, times: 1, svc: value };
}

/** How many new rows the change makes and under which row they start (the row `to` of the change). */
export const placeCounts = (op: CopyOp): { rows: number; under: number } => ({ rows: copyAdds(op), under: op.to });
