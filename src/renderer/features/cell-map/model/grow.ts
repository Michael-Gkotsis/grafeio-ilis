// «Πρόσθεσε στο έντυπο» on the ΗΚΑΙ screen «Χάρτης…» (template map, step 4b): what the two boxes say and ask for.
//
// Purpose: `GrowProps` is what the boxes get from the dialog; `growOps` gives the «new row» and the «new column» next
//   to a label, with the cell of the new title; `growText` says what entered so far; `growWhy` says why a button is
//   closed; `freshHeads` are the headings the app reads in the new line; the toasts.
// Does NOT: change the form (main does, main/shared/forms/cellGrow.ts), talk to main or hold React state (useGrow.ts).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (step 4b, src/renderer/screens/cellMapGrow.ts). A rank or a state the unit's form does not
//   have: the user clicks the label of a row or column that looks like it and writes the title of the new one. Only the
//   file the app writes changes; the unit's file never does, and the texts say so.
// Covering test: test/cell-map-grow-screen.test.ts.
import { MAX_GROW, MAX_OPS, type GrowOp, type MapHead, type RowOp } from '../../../../core/excel-in/cellMap';
import { backOp, opsCols, opsCount, rcRef, refAfter, refRC } from '../../../../core/excel-in/cellMapEdit';

/** What the boxes «Πρόσθεσε στο έντυπο» and «Αλλαγές στο έντυπο» need. */
export interface GrowProps {
  /** The changes of the draft so far. */
  ops: RowOp[];
  /** Cells with a formula the user must see (main/shared/forms/cellGrow.ts). */
  notes: string[];
  /** Main makes the new picture: the buttons are closed. */
  busy: boolean;
  /** @param pick the cell of the title of the new row or column: the screen opens it, so the user says what it counts */
  onGrow(op: RowOp, pick: string): void;
  onUndo(): void;
  /** «Αποθήκευση αντιγράφου ως…». */
  onCopy(): void;
  /** Shows cells on the picture. */
  onShow(refs: string[]): void;
}

/** The message while main makes the new picture. */
export const GROW_BUSY = 'Αλλάζει το έντυπο…';
/** The message after an undo of the last change. */
export const GROW_UNDONE = 'Το έντυπο γύρισε όπως ήταν πριν από την τελευταία αλλαγή.';
/** The message after a new row or column. */
export const grownToast = (op: RowOp): string =>
  (op.t === 'col' ? 'Μπήκε νέα στήλη' : 'Μπήκε νέα γραμμή') + '. Πες τι μετρά η ετικέτα της.';

const count = (n: number, one: string, more: string): string => (n === 1 ? '1 ' + one : n + ' ' + more);
/** The letters of column `c` (from 1). */
export const colLetter = (c: number): string => rcRef(1, c).replace(/\d+$/, '');

/** «μπήκαν 2 γραμμές και 1 στήλη» / «έφυγε 1 γραμμή, μπήκαν 2 στήλες»; empty when the form is as in the file. */
export function growText(ops: RowOp[]): string {
  const { del, add } = opsCount(ops);
  const cols = opsCols(ops);
  const added = [add ? count(add, 'γραμμή', 'γραμμές') : '', cols ? count(cols, 'στήλη', 'στήλες') : '']
    .filter(Boolean)
    .join(' και ');
  return [
    del ? (del === 1 ? 'έφυγε 1 γραμμή' : 'έφυγαν ' + del + ' γραμμές') : '',
    added ? (add + cols === 1 ? 'μπήκε ' : 'μπήκαν ') + added : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** The «new row» and the «new column» next to a label, and the cell of the new title of each. */
export interface GrowPair {
  row: GrowOp;
  col: GrowOp;
  rowPick: string;
  colPick: string;
}

/**
 * The two changes next to the label `refCell`.
 * @param span the rows and the columns the label takes when it is a merged cell: so many new lines enter
 * @param title the title of the new line as the user typed it; an empty one gives a change with no text
 */
export function growOps(refCell: string, span: [number, number] | undefined, title: string): GrowPair {
  const at = refRC(refCell);
  const [rows, cols] = span || [1, 1];
  const rowPick = rcRef(at.r + rows, at.c);
  const colPick = rcRef(at.r, at.c + cols);
  const text = title.trim();
  const put = (ref: string): { put?: [string, string][] } => (text ? { put: [[ref, text]] } : {});
  return {
    row: { t: 'row', r: at.r, n: rows, ...put(rowPick) },
    col: { t: 'col', c: at.c, n: cols, ...put(colPick) },
    rowPick,
    colPick,
  };
}

/**
 * Why a button of «Πρόσθεσε στο έντυπο» is closed; empty = open. A label that is too tall or too wide is said first:
 * a title does not open the button.
 * @param lines how many rows («γραμμές») or columns («στήλες») the label takes
 */
export function growWhy(grow: GrowProps, title: string, lines: number, word: 'γραμμές' | 'στήλες'): string {
  if (lines > MAX_GROW) return 'Η ετικέτα πιάνει πάνω από ' + MAX_GROW + ' ' + word;
  if (grow.busy) return GROW_BUSY;
  if (grow.ops.length >= MAX_OPS) return 'Το έντυπο έχει ήδη ' + MAX_OPS + ' αλλαγές';
  return title.trim() ? '' : 'Γράψε πρώτα τον τίτλο';
}

/** «τη γραμμή 9» / «τις γραμμές 9–10». */
export const underRows = (r: number, n: number): string =>
  n === 1 ? 'τη γραμμή ' + r : 'τις γραμμές ' + r + '–' + (r + n - 1);
/** «τη στήλη C» / «τις στήλες C–D». */
export const rightOfCols = (c: number, n: number): string =>
  n === 1 ? 'τη στήλη ' + colLetter(c) : 'τις στήλες ' + colLetter(c) + '–' + colLetter(c + n - 1);

/**
 * The headings main reads in the line the last change of `ops` made (its title): they are new proposals. The other
 * proposals only follow their lines.
 */
export function freshHeads(ops: RowOp[], heads: MapHead[]): MapHead[] {
  const last = ops[ops.length - 1];
  if (!last) return [];
  const undo = backOp(last);
  return heads.filter((head) => refAfter(undo, head.ref) == null);
}

/** The words about the formulas the user must check: one cell or the first 8. */
export function notesText(notes: string[]): string {
  const one = notes.length === 1;
  const cells = one
    ? 'Ο τύπος στο κελί ' + notes[0] + ' διαβάζει'
    : 'Οι τύποι στα κελιά ' + notes.slice(0, 8).join(', ') + (notes.length > 8 ? '…' : '') + ' διαβάζουν';
  return (
    cells +
    ' γραμμή ή στήλη που πήρε νέα δίπλα της, με τρόπο που η εφαρμογή δεν αλλάζει. Δες στο Excel αν ' +
    (one ? 'μετρά' : 'μετρούν') +
    ' σωστά τη νέα.'
  );
}
