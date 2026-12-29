// The office of a person, next to the name, in a list that holds several offices.
// Purpose: `OfficeTag` draws `sub` (the office name that core/org/merge.ts puts on every person of a joined state).
// Does NOT: draw in the own office, in a copy of one office, or for a person with no `sub`; nor filter (the office row does).
// Owner layer: renderer/entities/person. Why: one look and one rule for every list of «Όλη η Μονάδα».
// Covering test: test/office-row.test.ts.
import { useScope } from '../../../shared/model';
import { Badge } from '../../../shared/ui';

/** A quiet badge with the office name, only while the screen shows several offices. */
export function OfficeTag({ sub }: { sub?: string }) {
  // why the space is here: with no tag the line around it stays byte for byte as it was
  return useScope().all && sub ? (
    <>
      {' '}
      <Badge>{sub}</Badge>
    </>
  ) : null;
}
