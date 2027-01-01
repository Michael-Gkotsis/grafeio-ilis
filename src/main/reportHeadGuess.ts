// «Έντυπα» on a file of the user: what the app reads in a heading of a column, of the table.
//
// Purpose: `headReader` (heading text → the key of a column, per kind or per table of records).
// Does NOT: read the workbook (reports.ts does) or leave out closed functions (the page does, model/xOffer.ts).
// Owner layer: main. Why: the columns of «Αναλύσεις» are guessed only where no older guess reads the heading, so a
//   file that was read before is read the same way.
// Covering test: test/rec-own-file.test.ts.
import { ownGuess, type OwnColDef } from '../core/reports/ownCols';
import type { RecOf } from '../core/reports/recTypes';
import { xDefs, type XDef } from '../core/reports/xCols';
import { xAdds } from '../core/reports/xCovered';
import { xId } from '../core/reports/xKey';
import type { AppState } from '../core/model/state';
import { upperKey } from '../shared/text';
import { guessField, type RepKind } from '../shared/reports';

/** How the headings of one table are read. */
export interface HeadReader {
  /** The key of the column with this heading; null = the app does not know it. */
  key: (text: string) => string | null;
  /** The heading counts when the row of the headings is searched. */
  known: (text: string) => boolean;
}

const norm = (s: string) => upperKey(s.replace(/\s+/g, ' ').trim());

// equal to the name of a column or to the heading the app itself writes for it
const byName = (defs: readonly XDef[]) => (text: string) => {
  const t = norm(text);
  return t ? (defs.find((d) => norm(d.label) === t || norm(d.head) === t)?.k ?? null) : null;
};

/**
 * `of` = what a table of records holds: only Α/Α and the columns of that thing. Without it the kind reads as always,
 * then the own fields, and a list of soldiers or cadre then takes the columns the old fields do not give.
 */
export function headReader(kind: RepKind, own: OwnColDef[] = [], state?: AppState, of?: RecOf): HeadReader {
  const old = (text: string) => guessField(kind, text);
  if (of && state) {
    const x = byName(xDefs(state, of));
    const key = (text: string) => (old(text) === 'aa' ? 'aa' : x(text));
    return { key, known: (text) => !!key(text) };
  }
  const side = kind === 'people' ? 'soldier' : kind === 'cadre' ? 'cadre' : null;
  const x = side && state ? byName(xDefs(state, side).filter((d) => d.k !== 'x:label' && xAdds(side, xId(d.k)))) : null;
  return {
    key: (text) => old(text) ?? ownGuess(own, text) ?? x?.(text) ?? null,
    known: (text) => !!old(text),
  };
}
