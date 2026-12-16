// The row «Δικά μου πεδία…» of the `MoreMenu` of Στρατιώτες and Στελέχη (L3.8).
//
// Purpose: `ownSection` = the menu section whose only row opens the window `OwnFieldsDialog`.
// Does NOT: open the window (the caller sets the route param `ownf`) or know the menu type (it returns plain data).
// Owner layer: renderer/features/own-fields. Why: both screens add the same section; one place keeps their files short.
// Covering test: test/levels-own-fields-ui.test.ts.

/** The menu section: `who` 'p' = soldiers, 'c' = cadre (the words of the tip differ). */
export const ownSection = (who: 'p' | 'c', open: () => void) => ({
  key: 'own',
  title: 'Η καρτέλα',
  rows: [
    {
      key: 'ownf',
      label: 'Δικά μου πεδία…',
      tip: `Πεδία που προσθέτεις στην καρτέλα του ${who === 'p' ? 'στρατιώτη' : 'στελέχους'}: κείμενο, ημερομηνία, ναι / όχι ή λίστα`,
      onClick: open,
    },
  ],
});
