// Step 2 of the declaration, first view: six large choices, one per group of statuses.
// Purpose: `StatusTiles` shows «Άδεια», «Ιατρικό», «Έξοδος», «Ποινή», «Κωλυόμενος» and «Κάτι άλλο»; a click opens the list of
//   that group (the same `catF` filter the dialog already had), so the person does not read 25 statuses to find one
//   (UX v2 step 2, plan section 10, mockup 20).
// Does NOT: pick a status (the list does), search (the box above does) or change what a status does.
// Owner layer: renderer/features/declare-status. Why: the full list is for the person who already knows the word.
// Covering test: test/ux-declare-tiles.test.ts, test/screens-dialogs-forms.test.ts.
import type { ReactNode } from 'react';

/** One tile: the group key of `CATS`, the mark, the title and what is inside. */
export interface StatusTile {
  cat: string;
  mark: string;
  title: string;
  help: string;
}

/** The six tiles. `med` also shows ΣΤΕΠ and νοσοκομείο, as the filter always did (`deriveDeclare`). */
export const STATUS_TILES: StatusTile[] = [
  { cat: 'abs', mark: 'ΑΔ', title: 'Άδεια', help: 'Κανονική, τιμητική, αναρρωτική, προαναχώρηση' },
  {
    cat: 'med',
    mark: 'ΙΑΤ',
    title: 'Ιατρικό, ΣΤΕΠ ή νοσοκομείο',
    help: 'ΕΥ, ΕΑ, ΕΟ, ελεύθερος αρβύλων, ΣΤΕΠ, νοσοκομείο',
  },
  { cat: 'out', mark: 'ΕΞ', title: 'Έξοδος', help: 'Εξοδούχος ή εξοδούχος με ΔΝ' },
  { cat: 'pun', mark: 'ΠΟΙ', title: 'Ποινή', help: 'Περιορισμός, κράτηση, φυλάκιση' },
  { cat: 'kol', mark: 'ΚΩΛ', title: 'Κωλυόμενος', help: 'Υπηρεσία εκτός δικών μας (π.χ. ΣΤΕΠ)' },
  { cat: 'other', mark: '…', title: 'Κάτι άλλο', help: 'Απόσπαση, άγνοια, λιποταξία, αδικαιολόγητη απουσία' },
];

/** The tiles; `onPick` gets the group key. */
export function StatusTiles({ onPick }: { onPick: (cat: string) => void }): ReactNode {
  return (
    <div className="stiles">
      {STATUS_TILES.map((t) => (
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
