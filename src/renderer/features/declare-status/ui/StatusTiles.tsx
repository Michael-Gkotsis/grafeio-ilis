// Step 2 of the declaration, first view: six large choices, one per group of statuses.
// Purpose: `StatusTiles` shows «Άδεια», «Ιατρικό», «Έξοδος», «Ποινή», «Κωλυόμενος» and «Κάτι άλλο»; a click opens the list of
//   that group (the same `catF` filter the dialog already had), so the person does not read 25 statuses to find one
//   (UX v2 step 2, plan section 10, mockup 20).
// Does NOT: pick a status (the list does), search (the box above does) or change what a status does.
// Owner layer: renderer/features/declare-status. Why: the full list is for the person who already knows the word.
// Covering test: test/ux-declare-tiles.test.ts, test/screens-dialogs-forms.test.ts.
import type { ReactNode } from 'react';
import { STATUS_TILES } from '../model/tiles';

export { STATUS_TILES };

/** Props of `StatusTiles`. */
export interface StatusTilesProps {
  onPick: (cat: string) => void;
  tiles?: typeof STATUS_TILES;
}

/** The tiles; `onPick` gets the group key. @param tiles the ones with a kind of an open function (all by default) */
export function StatusTiles({ onPick, tiles = STATUS_TILES }: StatusTilesProps): ReactNode {
  return (
    <div className="stiles">
      {tiles.map((t) => (
        <button key={t.cat} type="button" className="stiles__tile" onClick={() => onPick(t.cat)}>
          <span className="stiles__mark" aria-hidden="true">
            {t.mark}
          </span>
          <span className="stiles__txt">
            <b>{t.title}</b>
            <small>{t.help}</small>
          </span>
          <span className="stiles__go" aria-hidden="true">
            ›
          </span>
        </button>
      ))}
    </div>
  );
}
