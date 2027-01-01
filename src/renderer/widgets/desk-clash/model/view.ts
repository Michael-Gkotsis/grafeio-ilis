// The rows of the card «Δύο γραφεία άλλαξαν το ίδιο» on «Σήμερα» (improvement 1): pure.
//
// Purpose: `clashRows` (one row for each unseen clash: words, both values, the two desks, the text of the button).
// Does NOT: draw (ui/ClashCard.tsx), change data (core/commands/handlers/clash.ts) or word a record (core/org/clashWords.ts).
// Owner layer: renderer/widgets/desk-clash.
// Covering test: test/levels-desk-clash-ui.test.ts.
import { desksOf, deskRefusal, hasDesks, type OrgFile } from '../../../../core/org';
import { clashWords, ofDesk, type ClashWords } from '../../../../core/org/clashWords';
import { canTake } from '../../../../core/org/deskClash';
import type { AppState } from '../../../../core/model/state';

export interface ClashRow extends ClashWords {
  id: string;
  /** The desk of the value in force, and of the covered one. */
  winDesk: string;
  loseDesk: string;
  /** «Βάλε του 3ου Γραφείου», or null when this desk cannot put the value back. */
  take: string | null;
}

const OTHER_DESK = 'Άλλο γραφείο';

/** The unseen clashes of an office with desks, else none. */
export function clashRows(state: AppState, org: OrgFile | null): ClashRow[] {
  if (!org || !hasDesks(org)) return [];
  const names = new Map(desksOf(org).map((d) => [d.id, d.name]));
  return (state.deskClash ?? [])
    .filter((c) => !c.seen)
    .map((c) => {
      const may = canTake(c) && (c.area === 'any' || !deskRefusal(org, [c.area]));
      const other = names.get(c.other);
      return {
        ...clashWords(c, state),
        id: c.id,
        winDesk: names.get(c.desk) ?? OTHER_DESK,
        loseDesk: other ?? OTHER_DESK,
        take: may ? (other ? `Βάλε ${ofDesk(other)}` : 'Βάλε την άλλη τιμή') : null,
      };
    });
}
