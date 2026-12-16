// The switch of the sets of services on the screen «Χάρτης…» of the general Excel (PC.5b, mockup C11): pure words and numbers.
//
// Purpose: `liveMarks` puts the draft of the open set into the marks main sent (✓ and the seats with no answer follow the
//   draft as the user works), `markText` is the text of a button, `leaveText` the question when the draft is not saved.
// Does NOT: load a set or save a map (model/useSetSwitch.ts does) or draw anything.
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: the layout is one for every set, so the user moves between the sets on one screen; each button says at once which
//   set is ready and how much is left.
// Covering test: test/pc5b-screen.test.ts.
import type { Phase } from '../../../../core/model/duty';
import type { SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { openSeats, type SetMark } from '../../../../core/excel-in/cellMapShare';
import type { Draft } from './draft';

/**
 * The marks of the switch with the open set counted from its draft.
 * @param active the open set; its seats with no answer come from `d` and `svcs`
 */
export function liveMarks(marks: SetMark[], active: Phase, svcs: SvcOpt[], d: Draft): SetMark[] {
  return marks.map((mark) => (mark.id === active ? { ...mark, open: openSeats(svcs, d.slots, d.skip) } : mark));
}

/** «ΣΒΕΝ ✓», «ΑΣΚΗΣΗ ΔΕΚ · 5»: a finished set has the tick, any other says how many seats wait. */
export function markText(mark: SetMark): string {
  if (mark.done && !mark.open) return mark.name + ' ✓';
  return mark.open ? mark.name + ' · ' + mark.open : mark.name;
}

/** The question before the screen leaves a set whose changes are not saved. */
export const leaveText = (name: string): string => 'Οι αλλαγές του ' + name + ' δεν αποθηκεύτηκαν.';
