// The table shape of dated entries: from, to, days, kind, remark (leaves, medical, penalties, exits, cadre states).
//
// Purpose: `entryTable` draws `Entry` rows newest first.
// Does NOT: read the state or count days.
// Owner layer: core/card (pure).
// Why: all the dated lists of both cards look the same.
// Covering test: test/person-card-core.test.ts.
import type { ISODate } from '../lib/dates';
import { col } from './sections';
import { day } from './text';
import type { CardBlock } from './types';

/** One entry. `days` '' = not known (an open one); `open` = it has no end. */
export interface Entry {
  from: ISODate;
  to: ISODate;
  open?: boolean;
  days: number | string;
  kind: string;
  note: string;
  /** A sick leave: its remark can name an illness. */
  sick?: boolean;
}

/** The remark of a sick leave is written only when the private «Ιατρικά» are ticked (`med`). */
export const hideSick = (rows: Entry[], med: boolean): Entry[] =>
  med ? rows : rows.map((e) => (e.sick ? { ...e, note: '' } : e));

/** Newest first. `word` = the heading of the kind column. */
export function entryTable(rows: Entry[], word = 'ΕΙΔΟΣ'): CardBlock {
  return {
    t: 'table',
    cols: [col('ΑΠΟ', 8), col('ΕΩΣ', 8), col('ΜΕΡΕΣ', 4), col(word, 12, 'l'), col('ΠΑΡΑΤΗΡΗΣΗ', 16, 'l')],
    rows: [...rows]
      .sort((a, b) => b.from.localeCompare(a.from))
      .map((r) => [day(r.from), r.open ? 'ΧΩΡΙΣ ΛΗΞΗ' : day(r.to), r.days, r.kind, r.note]),
  };
}
