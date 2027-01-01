// Day columns of «Λήξεις»: the rows that end on a day and the rows of the next 7 days, also one column for each kind.
//
// Purpose: `endColumns()`.
// Does NOT: find the ends (core/ends `endsOf` does, as for the page) and counts rows, not people, as the page does.
// Owner layer: core/tableview (pure).
// Why: «Πίνακας με αριθμούς» and «Αναλύσεις» can write how many things end.
// Covering test: test/day-numbers-equality.test.ts.
import { dayOrd } from '../lib/dates';
import { END_KIND_WORD, END_KINDS } from '../ends/endDays';
import { endsOf, endsWithin } from '../ends/ends';
import type { EndRow } from '../ends/types';
import type { EndKind } from '../model/endDays';
import { dayNum, nowNum } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { DayCtx } from './ctx';
import { endSkipped, endWhoSkipped } from './endSkip';

/** The days the page looks ahead. */
const PAGE_DAYS = 30;

/** The rows of the page «Λήξεις» with the closed parts left out, up to `days` after today. */
function rowsUpTo(c: DayCtx, days: number): EndRow[] {
  const { s, when } = c.c;
  const skip = new Set(when.skip || []);
  return c.c.once('ends:' + days, () =>
    endsOf(s, when.today, days).filter(
      (r) =>
        !endSkipped(s, r, skip) && !(r.who.length ? r.who.every((w) => endWhoSkipped(w, skip)) : skip.has('side:p')),
    ),
  );
}

const week = (c: DayCtx, kind?: EndKind): number =>
  endsWithin(rowsUpTo(c, PAGE_DAYS), 7).filter((r) => !kind || r.kind === kind).length;

const FROM_PAGE = 'Οι γραμμές της σελίδας «Λήξεις», όχι τα άτομα';
const head = { section: 'Λήξεις', page: PAGE.ends } as const;

const kindColumn = (kind: EndKind): ColDef =>
  nowNum(
    {
      ...head,
      id: 'ends.k:' + kind,
      name: 'Λήγουν σε 7 μέρες: ' + END_KIND_WORD[kind],
      means: 'Όσα του είδους λήγουν ως σε 7 μέρες, με όσα έχουν περάσει',
      how: FROM_PAGE,
      family: { id: 'ends.k', label: 'Λήγουν σε 7 μέρες, ανά είδος' },
    },
    (c) => week(c, kind),
  );

export const endColumns = (): ColDef[] => [
  dayNum(
    {
      ...head,
      id: 'ends.day',
      name: 'Λήγουν τη μέρα',
      means: 'Όσα έχουν τελευταία μέρα εκείνη τη μέρα',
      how: FROM_PAGE,
      days: 'Περασμένες μέρες δείχνουν «—»',
    },
    (c) => {
      const ahead = dayOrd(c.d) - dayOrd(c.c.when.today);
      if (ahead < 0) return null;
      return rowsUpTo(c, Math.max(PAGE_DAYS, dayOrd(c.c.period.to) - dayOrd(c.c.when.today), ahead)).filter(
        (r) => r.day === c.d && !r.late,
      ).length;
    },
  ),
  nowNum(
    {
      ...head,
      id: 'ends.week',
      name: 'Λήγουν σε 7 μέρες',
      means: 'Όσα λήγουν ως σε 7 μέρες, με όσα έχουν περάσει',
      how: 'Ο αριθμός «Ως 7 μέρες» της σελίδας «Λήξεις»',
    },
    (c) => week(c),
  ),
  ...END_KINDS.map(kindColumn),
];
