// The rows of the form on the screen «Χάρτης…»: the draft after a row change and the words the screen says about it.
//
// Purpose: `afterRowOp` / `afterRowUndo` move the cells of the draft with their rows, `lostBy` keeps the cells a delete
//   takes out (so an undo in the same session gives them back), `opsText` and `rowOpToast` are the Greek texts.
// Does NOT: change the form (main does, `main/shared/forms/cellEdit.ts`), talk to main or hold React state (useRows.ts).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#588, src/renderer/screens/cellMap.ts + cellMapRows.ts). The unit's file never changes: the row
//   changes are done on the copy the app writes, so the texts say «το αρχείο που βγάζει η εφαρμογή».
// Covering test: test/cell-map-rows.test.ts.
import type { GrowOp, MapSlot, RowOp } from '../../../../core/excel-in/cellMap';
import { backOp, goneSlots, opsCount, putSlots, rowsText, shiftSlots } from '../../../../core/excel-in/cellMapEdit';
import type { Draft } from './draft';

/** The cells of the draft a row change took out: map cells and proposals. */
export interface LostCells {
  slots: MapSlot[];
  props: MapSlot[];
}

/** What the screen needs for the rows of the form. */
export interface RowsProps {
  /** The row changes of the draft so far. */
  ops: RowOp[];
  /** The rows that wait to enter as a copy; null = none. */
  clip: { r: number; n: number } | null;
  /** Main makes the new picture: the row buttons are closed. */
  busy: boolean;
  onClip(rows: { r: number; n: number } | null): void;
  onOp(op: RowOp): void;
  onUndo(): void;
  /** «Αποθήκευση αντιγράφου ως…»: the form with the row changes in a new file; without it the button is not shown. */
  onCopy?(): void;
}

const NONE: LostCells = { slots: [], props: [] };

/** The cells of the draft that the row change `op` takes out (cells on deleted rows; a copy takes none out). */
export function lostBy(d: Draft, op: RowOp): LostCells {
  return { slots: goneSlots(d.slots, op), props: goneSlots(d.props, op) };
}

/** The draft after the row change `op`: its cells follow their rows, the change joins `ops`. */
export function afterRowOp(d: Draft, op: RowOp): Draft {
  return { ...d, slots: shiftSlots(d.slots, op), props: shiftSlots(d.props, op), ops: [...(d.ops || []), op] };
}

/**
 * The draft after the undo of its last row change.
 * @param back the cells that change took out in this session; a change of an earlier session gives its rows back empty
 */
export function afterRowUndo(d: Draft, back: LostCells = NONE): Draft {
  const all = d.ops || [];
  const op = all[all.length - 1];
  if (!op) return d;
  const undo = backOp(op);
  return {
    ...d,
    slots: putSlots(shiftSlots(d.slots, undo), back.slots),
    props: putSlots(shiftSlots(d.props, undo), back.props),
    ops: all.slice(0, -1),
  };
}

const count = (n: number, one: string, more: string) => (n === 1 ? '1 ' + one : n + ' ' + more);

/** The row changes in words: «έφυγαν 2 γραμμές, μπήκαν 4 γραμμές»; empty when the rows are as in the file. */
export function opsText(ops: RowOp[]): string {
  const { del, add } = opsCount(ops);
  return [
    del ? 'έφυγαν ' + count(del, 'γραμμή', 'γραμμές') : '',
    add ? 'μπήκαν ' + count(add, 'γραμμή', 'γραμμές') : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** The message after a row change (a copy or a delete). `lost` = map cells that were on the deleted rows. */
export function rowOpToast(op: Exclude<RowOp, GrowOp>, lost: number): string {
  if (op.t === 'copy') {
    const rows = rowsText({ r: op.to + 1, n: op.n }, 'η γραμμή ', 'οι γραμμές ');
    return 'Μπήκε αντίγραφο κάτω από τη γραμμή ' + op.to + ': ' + rows + '. Πες τι γράφει η εφαρμογή στα κελιά του.';
  }
  const rows = op.n === 1 ? 'Έφυγε η γραμμή ' + op.r : 'Έφυγαν οι γραμμές ' + op.r + '–' + (op.r + op.n - 1);
  return rows + (lost ? ' και ' + count(lost, 'κελί', 'κελιά') + ' του χάρτη' : '') + '.';
}

/** The message after an undo of the last row change. */
export const ROWS_UNDONE = 'Οι γραμμές γύρισαν όπως ήταν πριν από την τελευταία αλλαγή.';
