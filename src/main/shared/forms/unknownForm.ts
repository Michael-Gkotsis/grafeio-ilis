// The stop for a file that is not a form of the app.
//
// Purpose: `UnknownFormError`, and the two checks that throw it before the bundled paths write: `knownSeats` (Υπηρεσίες)
//   and `checkHkaiKnown` (ΗΚΑΙ).
// Does NOT: fill anything or read a file; it judges only what the readers of the bundled paths already found.
// Owner layer: main (architecture), `shared/forms`.
// Why: the bundled paths were made for the forms of the app. On a form of another unit they wrote names into wrong
//   cells, put their own tables and heading into it, renamed its rank rows and added rows. A file with no template map
//   (cellFill.ts) and no saved «Αντιστοίχιση…» is now not written at all.
// Covering test: test/cell-map.test.ts.
import type { Post } from '../../../core/model/duty';
import type { AppState } from '../../../core/model/state';
import { reportOf } from '../../../core/model/unit';
import type { HkaiMap } from '../../../shared/sources';
import type { FrouraMap } from '../../tplmap';
import { seatFroura } from './frouraSeats';
import { TemplateError } from './templateError';

/**
 * The file is not a form of the app and has no map or saved mapping: the export stops and writes nothing.
 * @decision Michael 4/12: a file the app does not know is not written, also for Υπηρεσίες.
 */
export class UnknownFormError extends TemplateError {}

/** The second half of the message: nothing was written, and what the user can do. `what`: «λίστα» or «έντυπο». */
const whatNow = (what: string): string =>
  ' Η εφαρμογή δεν έγραψε τίποτα, για να μη χαλάσει το έντυπο. Αν είναι ' +
  what +
  ' άλλης μονάδας, δοκίμασε «Αντιστοίχιση…» στα Αρχεία Excel › Έντυπα. Αλλιώς πάτα «Προεπιλογή» για το έντυπο της εφαρμογής.';

/** The same for a services file: the way is the template map (step 2d), not the old «Αντιστοίχιση…». */
const SVC_NOW =
  ' Η εφαρμογή δεν έγραψε τίποτα, για να μη χαλάσει το έντυπο. Αν είναι έντυπο άλλης μονάδας, πες στην εφαρμογή τι' +
  ' μπαίνει σε κάθε κελί: «Χάρτης…» στα Αρχεία Excel › Έντυπα. Αλλιώς πάτα «Προεπιλογή» για το έντυπο της εφαρμογής.';

/**
 * `seatFroura`, with the stop: the seats of the guard in the cells of the template.
 * @throws UnknownFormError when the tables of the file have a cell for fewer than half of the standard seats (not Λ/Υ,
 *   Δ/Υ or an own service of the user). A unit with only own services has no standard seat and is not judged.
 */
export function knownSeats(map: FrouraMap, posts: Post[], custom: Set<string>): ReturnType<typeof seatFroura> {
  const seated = seatFroura(map, posts, custom);
  const standard = posts.filter((post) => post.k !== 'ly' && post.k !== 'dy' && !custom.has(post.block));
  // seats beyond the boxes of a table (`over`) have a table too: the table grows for them
  const held = new Set([
    ...seated.seats.keys(),
    ...[...seated.over.values()].flatMap((groups) => groups.flatMap((group) => group.map((post) => post.k))),
  ]);
  const fit = standard.filter((post) => held.has(post.k)).length;
  if (standard.length && fit * 2 < standard.length)
    throw new UnknownFormError(
      'Το αρχείο δεν είναι το έντυπο υπηρεσιών της εφαρμογής: βρέθηκαν κελιά για ' +
        fit +
        ' από τις ' +
        standard.length +
        ' θέσεις.' +
        SVC_NOW,
    );
  return seated;
}

/**
 * The ΗΚΑΙ of the app has a title, rank rows, state columns and a total column.
 * @param found what `detectHkai` found on the front sheet
 * @throws UnknownFormError when one of them is missing (fewer than 3 rank rows or 3 columns count as missing)
 */
export function checkHkaiKnown(s: AppState, found: HkaiMap): void {
  const rows = Object.values(found.rows).filter((row) => row > 0).length;
  const cols = Object.keys(found.cols).length;
  const total = ['sum', 'sumK', 'sumA', 'avail'].some((k) => found.cols[k]);
  if (found.title && rows >= 3 && cols >= 3 && total) return;
  throw new UnknownFormError(
    'Το αρχείο δεν είναι η ' +
      reportOf(s.settings) +
      ' της εφαρμογής: δεν βρέθηκαν μαζί ο τίτλος, οι γραμμές των βαθμών, οι στήλες και τα σύνολά της.' +
      whatNow('έντυπο'),
  );
}
