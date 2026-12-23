// The large choices of step 2 of the declaration: one per group of statuses.
//
// Purpose: `STATUS_TILES`, the words of each tile.
// Does NOT: draw them (ui/StatusTiles.tsx) or pick the ones that show (model/openWords.ts).
// Owner layer: renderer/features/declare-status. Why: the pure model reads them too.
// Covering test: test/ux-declare-tiles.test.ts.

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
