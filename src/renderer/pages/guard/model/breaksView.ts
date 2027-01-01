// The words and the small rules of «Θέσεις που σπάνε κανόνα»: banner, day strip, closed row, paper note, list dialog.
// Purpose: `breakWord`, `breakTitle`, `breakStrip`, `breakClosed`, `breakPaper`, `breakLines`, `breakRange`,
//   `monthDays` and `breakSeatLabel`: pure functions of counts and `RuleBreak` rows, so a test reads every text with no screen.
// Does NOT: find the breaks (core/duty/ruleBreaks.ts), draw (ui/BreaksDialog.tsx, GuardNote.tsx...) or change a seat.
// Owner layer: renderer/pages/guard. Why: the same count is said in six places; one file keeps the Greek the same.
// Covering test: test/rule-breaks-ui.test.ts.
import { addDays, dm, type ISODate } from '../../../../shared/dates';
import type { Person, Post } from '../../../../shared/domain';
import { shortName } from '../../../../shared/domain';
import { leftTitle } from '../../../../core/duty/leftSeats';
import type { RuleBreak } from '../../../../core/duty/ruleBreaks';

/** How many names the banner lists before «…». */
export const BREAK_NAMED = 3;

/** «σπάει κανόνα» (1) or «σπάνε κανόνα» (more), with the count in front for more than one: «1 σπάει κανόνα», «2 σπάνε κανόνα». */
export const breakWord = (k: number): string => (k === 1 ? '1 σπάει κανόνα' : k + ' σπάνε κανόνα');

/**
 * The title of the banner of a day whose `n` seats all have a person, `k` of them against a rule. `left`: at least one of
 * them left, so the words are «θέλουν άλλο άτομο» (true for the others too).
 */
export const breakTitle = (n: number, k: number, left = false): string =>
  'Όλες οι ' +
  n +
  ' θέσεις έχουν άτομο, αλλά ' +
  (left ? k + (k === 1 ? ' θέλει' : ' θέλουν') + ' άλλο άτομο' : breakWord(k));

/** The words under the date in the day strip. */
export const breakStrip = (k: number): string => '⚠ ' + breakWord(k);

/** The closed row of a block / the weekend strip: «πλήρης · ⚠ 2». */
export const breakClosed = (k: number): string => 'πλήρης · ⚠ ' + k;

/** The note of «Δες το χαρτί» when no seat is empty. */
export const breakPaper = (k: number): string => '⚠ ' + (k === 1 ? '1 θέση σπάει κανόνα' : k + ' θέσεις σπάνε κανόνα');

/** The seat of a break as the screens say it: its label, or its key when the seat is gone. */
export const breakSeatLabel = (posts: readonly Post[], key: string): string =>
  posts.find((x) => x.k === key)?.label || key;

/**
 * The lines of the banner: «<seat>: <short name> · <why>», at most `BREAK_NAMED`, then «…».
 * @param posts the seats of the day
 * @param pm the people by id
 */
export function breakLines(
  rows: readonly RuleBreak[],
  posts: readonly Post[],
  pm: ReadonlyMap<number, Person>,
): string[] {
  const lines = rows.slice(0, BREAK_NAMED).map((r) => {
    const p = pm.get(r.pid);
    return breakSeatLabel(posts, r.key) + ': ' + (p ? shortName(p) : '?') + ' · ' + r.why;
  });
  return rows.length > BREAK_NAMED ? [...lines, '…'] : lines;
}

/**
 * The days the list looks at: from `max(today, shown day)` to the last day that has filled seats; none when no day has
 * a seat from there on. Past days are never in it.
 * @param guardDays the dates that have a row in `state.guards`
 */
export function monthDays(today: ISODate, shown: ISODate, guardDays: readonly ISODate[]): ISODate[] {
  const from = shown > today ? shown : today;
  const to = [...guardDays].sort().pop() ?? '';
  const out: ISODate[] = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The small note on today's seat in the list: it starts not ticked (P-218). */
export const BREAK_TODAY = 'σήμερα: το χαρτί έχει ήδη τυπωθεί';

/** The button that opens the list: it counts from the day the list starts («από 22/01»), not «του μήνα» (P-218 d). */
export const breaksLink = (from: ISODate, n: number): string => 'Δες όλες από ' + dm(from) + ' (' + n + ')';

/**
 * The title of the list dialog: «Θέσεις που σπάνε κανόνα · 5/1 έως 31/1 · 25», or «4 θέσεις θέλουν άλλο άτομο» when a
 * man of the list left (`left`).
 */
export const breakRange = (from: string, to: string, n: number, left = false): string =>
  left ? leftTitle(n) : 'Θέσεις που σπάνε κανόνα · ' + from + ' έως ' + to + ' · ' + n;
