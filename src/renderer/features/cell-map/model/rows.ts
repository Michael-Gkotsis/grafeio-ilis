// The rows of the form on the screen «Χάρτης…»: the draft after a row change and the words the screen says about it.
//
// Purpose: `afterRowOp` / `afterRowUndo` move the cells of the draft with their rows, `lostBy` keeps the cells a delete
//   takes out (so an undo in the same session gives them back), `opsText` and `rowOpToast` are the Greek texts.
// Does NOT: change the form (main does, `main/shared/forms/cellEdit.ts`), talk to main or hold React state (useRows.ts).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#588, src/renderer/screens/cellMap.ts + cellMapRows.ts). The unit's file never changes: the row
//   changes are done on the copy the app writes, so the texts say «το αρχείο που βγάζει η εφαρμογή».
// Covering test: test/cell-map-rows.test.ts.
import { copyAdds, type GrowOp, type HideOp, type MapSlot, type RowOp } from '../../../../core/excel-in/cellMap';
import type { CopyPlan } from '../../../../core/excel-in/cellMapCopy';
import {
  backOp,
  goneSlots,
  liveSkip,
  opsCount,
  putSlots,
  rowsText,
  shiftSlots,
  type AheadSvc,
  type SvcOpt,
} from '../../../../core/excel-in/cellMapEdit';
import type { Draft } from './draft';

/** The cells of the draft a row change took out: map cells and proposals. */
export interface LostCells {
  slots: MapSlot[];
  props: MapSlot[];
  /** The seats «not on this form» before a copy for a service took some of them (they come back with the undo). */
  skip?: string[];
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
  /** «Πόσες φορές» of the copy: 1…`MAX_GROW`. */
  times?: number;
  onTimes?(n: number): void;
  /** «Για την υπηρεσία» of the copy: `SvcOpt.value`, empty = none. */
  svc?: string;
  onSvc?(value: string): void;
  /** The services of the map's phase (empty for the Εξοδούχοι file: no service there). */
  svcs?: SvcOpt[];
  /** «Βάλ' τες στο έντυπο» of the map screen: the service waits in the copy action. */
  onWant?(value: string): void;
  /** The services of the rows (from row `r`, `n` rows) that still have seats on some day from today on; none = no question. */
  ahead?(rows: { r: number; n: number }): AheadSvc[];
  onOp(op: RowOp): void;
  onUndo(): void;
  /** PC.5b: the service of ANOTHER set whose row of the selected cell the open set can hide («Τίποτα σε αυτό το σετ»); null = no button. */
  nothing?(ref: string): string | null;
  /** «Αποθήκευση αντιγράφου ως…»: the form with the row changes in a new file; without it the button is not shown. */
  onCopy?(): void;
}

const NONE: LostCells = { slots: [], props: [] };

/** The cells of the draft that the row change `op` takes out (cells on deleted rows; a copy takes none out). */
export function lostBy(d: Draft, op: RowOp): LostCells {
  return { slots: goneSlots(d.slots, op), props: goneSlots(d.props, op) };
}

/**
 * The draft after the row change `op`: its cells follow their rows, the change joins `ops`.
 * @param plan the seat cells and the proposals of a copy for a service (core/excel-in/cellMapCopy.ts): the seats get their
 *   cells (and leave «not on this form»), the proposals are the yellow cells
 */
export function afterRowOp(d: Draft, op: RowOp, plan?: CopyPlan): Draft {
  const slots = putSlots(shiftSlots(d.slots, op), plan?.slots || []);
  return {
    ...d,
    slots,
    props: putSlots(shiftSlots(d.props, op), plan?.props || []),
    skip: plan?.slots.length ? liveSkip(d.skip, slots) : d.skip,
    ops: [...(d.ops || []), op],
  };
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
    skip: back.skip ? [...new Set([...d.skip, ...back.skip])] : d.skip,
    ops: all.slice(0, -1),
  };
}

const count = (n: number, one: string, more: string) => (n === 1 ? '1 ' + one : n + ' ' + more);

/** The row changes in words: «έφυγαν 2 γραμμές, μπήκαν 4 γραμμές»; empty when the rows are as in the file. */
export function opsText(ops: RowOp[]): string {
  const { del, add } = opsCount(ops);
  const hide = ops.reduce((sum, op) => sum + (op.t === 'hide' ? op.n : 0), 0);
  return [
    del ? 'έφυγαν ' + count(del, 'γραμμή', 'γραμμές') : '',
    add ? 'μπήκαν ' + count(add, 'γραμμή', 'γραμμές') : '',
    hide ? (hide === 1 ? 'κρύβεται 1 γραμμή' : 'κρύβονται ' + hide + ' γραμμές') + ' όταν δεν έχει θέσεις' : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** The message after «Κρύψε τις γραμμές…»: nothing was deleted. */
const hideToast = (op: HideOp): string =>
  (op.n === 1 ? 'Η γραμμή ' + op.r + ' κρύβεται' : 'Οι γραμμές ' + op.r + '–' + (op.r + op.n - 1) + ' κρύβονται') +
  ' τις μέρες που η υπηρεσία δεν έχει θέσεις.';

/** The message after a row change (a copy or a delete). `lost` = map cells that were on the deleted rows. */
export function rowOpToast(op: Exclude<RowOp, GrowOp>, lost: number): string {
  if (op.t === 'hide') return hideToast(op);
  if (op.t === 'copy') {
    const rows = rowsText({ r: op.to + 1, n: copyAdds(op) }, 'η γραμμή ', 'οι γραμμές ');
    const what = op.times && op.times > 1 ? 'Μπήκαν ' + op.times + ' αντίγραφα' : 'Μπήκε αντίγραφο';
    const next = op.svc
      ? ' Δες τις προτάσεις (κίτρινα κελιά) και απάντησε στα πορτοκαλί.'
      : ' Πες τι γράφει η εφαρμογή στα κελιά του.';
    return what + ' κάτω από τη γραμμή ' + op.to + ': ' + rows + '.' + next;
  }
  const rows = op.n === 1 ? 'Έφυγε η γραμμή ' + op.r : 'Έφυγαν οι γραμμές ' + op.r + '–' + (op.r + op.n - 1);
  return rows + (lost ? ' και ' + count(lost, 'κελί', 'κελιά') + ' του χάρτη' : '') + '.';
}

/** The message after an undo of the last row change. */
export const ROWS_UNDONE = 'Οι γραμμές γύρισαν όπως ήταν πριν από την τελευταία αλλαγή.';
