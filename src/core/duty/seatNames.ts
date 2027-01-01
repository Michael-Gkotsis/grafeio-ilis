// Names on the seat lines and in the picker: a namesake shows the father's name (PR 2.19, P-122, P-201 a).
// Purpose: `twinShorts` (the short names «ΑΡΒΑΝΙΤΗΣ Α.» that two or more people have) and `seatName` (the name a screen of the
//   seats writes: short, but the full name when another man has the same short name).
// Does NOT: write a name on a paper: the duty list, ΦΡΟΥΡΑ and the other Excel and Word files keep `shortName`.
// Owner layer: core/duty (pure). Why in core: Υπηρεσίες and the widget «Υπηρεσίες σήμερα» of «Σήμερα» write the same names.
// Why the rule: with 30 men on leave the sergeant saw «ΑΡΒΑΝΙΤΗΣ Α.» in two seats and thought a man
//   on leave was on duty: they were ΑΠΟΣΤΟΛΟΣ and ΑΝΔΡΕΑΣ. `fullName` adds «του <πατρώνυμο>» for the same last AND first name.
// Covering test: test/pr219-rules.test.ts, test/today-new-widgets.test.ts.
import { fullName, shortName, type Person } from '../model/person';

/** The short name without the father's name: the key two men can share. */
const shortKey = (p: Pick<Person, 'last' | 'first'>) => p.last + ' ' + (p.first ? p.first.charAt(0) + '.' : '');

/** The short names that more than one of `people` have. */
export function twinShorts(people: readonly Person[]): Set<string> {
  const seen = new Set<string>();
  const twins = new Set<string>();
  for (const p of people) {
    const k = shortKey(p);
    if (seen.has(k)) twins.add(k);
    else seen.add(k);
  }
  return twins;
}

/** The name of `p` on a screen of the seats: `shortName`, or `fullName` when his short name is shared. */
export const seatName = (p: Person, twins: ReadonlySet<string>): string =>
  twins.has(shortKey(p)) ? fullName(p) : shortName(p);
