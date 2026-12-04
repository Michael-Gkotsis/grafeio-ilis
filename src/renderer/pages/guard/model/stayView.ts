// The texts of «Ίδια άτομα» on the «Θέσεις» tab (Michael 3/12, main #526): the period, the free days, the picker hint.
// Purpose: `periodTxt`, `freeTxt`, `stayHint`, `changeTxt` for ui/StayNextBox.tsx and ui/GuardBlocks.tsx.
// Does NOT: count the free days (core/duty/stayFree.ts) or draw anything.
// Owner layer: renderer/pages/guard. Why: pure view logic of the page lives in model/, testable without a render.
// Covering test: test/stay-change.test.ts.
import { addDays, dm, dow, type ISODate } from '../../../../shared/dates';
import type { AppState, BlockDef, Post } from '../../../../shared/domain';
import { stayPos } from '../../../../core/duty/stay';
import { type StayFree, stayFree } from '../../../../core/duty/stayFree';

/** «Τρί 01/12». */
export const dayTxt = (d: ISODate) => dow(d) + ' ' + dm(d);

/**
 * The period that starts on `start`: «Παρ 04/12 10:00 → Τρί 08/12 10:00» with a change hour, else to its last day.
 * Only for a duty with `stay`.
 */
export function periodTxt(b: BlockDef, start: ISODate): string {
  const days = b.stay!.days;
  const at = b.stay!.at;
  return at
    ? dayTxt(start) + ' ' + at + ' → ' + dayTxt(addDays(start, days)) + ' ' + at
    : dayTxt(start) + ' → ' + dayTxt(addDays(start, days - 1));
}

/** The status line of a person: ✓ on all the days, ⚠ only part of them (with when he leaves) or a holiday near his. */
export const freeTxt = (f: StayFree): string =>
  f.n === f.days.length
    ? f.hol
      ? '⚠ ' + f.hol
      : '✓ ελεύθερος και τις ' + f.days.length + ' μέρες'
    : '⚠ μόνο ' + f.n + ' από ' + f.days.length + (f.until ? ' · ως ' + f.until : '');

/** The picker hint on the 1st day of a period: ⚠ for whoever does not stay all the days, '' for the others. */
export function stayHint(s: AppState, x: Post, date: ISODate, pid: number): string {
  const f = stayFree(s, x, date, pid);
  return f.n < f.days.length
    ? '⚠ μόνο ' + f.n + ' από ' + f.days.length + ' μέρες' + (f.until ? ' (ως ' + f.until + ')' : '')
    : '';
}

/** « · αλλαγή αύριο Σάβ 05/12 στις 10:00» in the header of a duty with a change hour; '' without one. */
export function changeTxt(b: BlockDef, date: ISODate): string {
  const ps = b.stay?.at ? stayPos(b.stay, date) : null;
  if (!b.stay?.at || !ps) return '';
  const next = addDays(ps.end, 1);
  return ' · αλλαγή ' + (ps.n === b.stay.days ? 'αύριο ' : '') + dayTxt(next) + ' στις ' + b.stay.at;
}
