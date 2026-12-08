// «Το αρχείο άλλαξε» on the screens «Χάρτης…»: what the box needs and what it says.
//
// Purpose: `MovedProps` (what the box and the picture get), `movedWhy` (why «Αποθήκευση και χρήση» stays closed until
//   the user saw the cells that are in another place), `carriedNew` (the dialog opens with a map the user has not saved),
//   `wasMarks` (the green cells of the picture «Όπως ήταν»), `newCells` (the cells with text on new or changed rows and
//   columns) and the Greek words of the box (`linesText`, `shownList`).
// Does NOT: find the cells of the map on the new file (main does, src/main/cellMapCarry.ts), hold React state
//   (useMoved.ts) or draw anything (ui/MovedBox.tsx).
// Owner layer: renderer/features/cell-map. Imports core and shared/ipc types only.
// Why: ported from main (#596, src/renderer/screens/cellMapMoved.ts). The unit's file is not the one that had the map:
//   until the user saves the new map, the form goes out as it was before the change (from the copy the app keeps).
// Covering test: test/cell-map-moved-screen.test.ts.
import { rcRef, refRC, sortRefs, type MapMoved } from '../../../../core/excel-in/cellMapEdit';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import type { Mark } from './draft';

/** What the box «Το αρχείο άλλαξε» and the picture next to it get. */
export interface MovedProps {
  moved: MapMoved;
  /** The form as it went out before the change; without it there is no choice «Όπως ήταν». */
  pvWas?: MapScreen['pv'];
  /** The texts of the new sheet (for «Δείξε τα» of the new rows and columns). */
  texts: Record<string, string>;
  /** The sheet the screen shows. */
  sheet: string;
  /** The user pressed «Σωστό» for the cells in another place. */
  ok: boolean;
  /** The picture shows the form as it was. */
  was: boolean;
  /** Cells the picture shows with a frame (they are not a selection). */
  look: string[];
  onOk(): void;
  onLook(refs: string[]): void;
  onWas(on: boolean): void;
  /** «Μετάφερε τον χάρτη σε αυτό το φύλλο». */
  onSheet(): void;
}

/** Why «Αποθήκευση και χρήση» is closed while the user has not seen the cells in another place. */
export const MOVED_WHY = 'Δες τα κελιά που βρέθηκαν σε άλλη θέση και πάτα «Σωστό»';

/** The reason the save is closed because of the move; empty = the move does not close it. */
export const movedWhy = (m?: MovedProps | null): string =>
  m && !m.ok && !m.moved.seen && !m.moved.gone && m.moved.moved.length ? MOVED_WHY : '';

/** What «Αποθήκευση για αργότερα» says when the file changed: the form does not stop, it goes out from the copy. */
export const MOVED_LATER =
  'Ο χάρτης μένει μισός. Ώσπου να τον τελειώσεις, το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή του αρχείου.';
/** The message after «Αποθήκευση για αργότερα» when the file changed. */
export const MOVED_LATER_DONE =
  'Αποθηκεύτηκε για αργότερα. Ώσπου να τελειώσει ο χάρτης, το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή του αρχείου.';

/** The dialog opened with a carried map the user has not saved for this file: closing it asks first. */
export const carriedNew = (moved?: MapMoved): boolean => !!moved && !moved.seen && !moved.gone;

/** The green cells of the picture «Όπως ήταν»: there the app wrote before the change. */
export const wasMarks = (m: MapMoved): Record<string, Mark> =>
  Object.fromEntries(m.was.map((ref): [string, Mark] => [ref, 'ok']));

/** The cells with text on the new or changed rows and columns, in sheet order. */
export function newCells(m: MapMoved, texts: Record<string, string>): string[] {
  const rows = new Set(m.rows);
  const cols = new Set(m.cols);
  const inNew = (ref: string) => {
    const at = refRC(ref);
    return rows.has(at.r) || cols.has(rcRef(1, at.c).replace(/\d+$/, ''));
  };
  return sortRefs(Object.keys(texts).filter(inNew));
}

/** «στη γραμμή 7» / «στις γραμμές 7, 8»: up to 12 of them, then «…». Empty when there is none. */
export function linesText(list: (number | string)[], one: string, many: string): string {
  if (!list.length) return '';
  return (list.length === 1 ? one : many) + list.slice(0, 12).join(', ') + (list.length > 12 ? '…' : '');
}

/** How many items of a list the box names before «… και N ακόμα». */
const SHOWN = 6;

/** The first items of a list as one text, with «… και N ακόμα» when there are more. */
export const shownList = (items: string[]): string =>
  items.slice(0, SHOWN).join(', ') + (items.length > SHOWN ? ' … και ' + (items.length - SHOWN) + ' ακόμα' : '');
