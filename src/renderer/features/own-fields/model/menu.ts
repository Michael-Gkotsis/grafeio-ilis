// The rows of the own fields in the `MoreMenu` of Στρατιώτες and Στελέχη, and the windows they open.
//
// Purpose: `ownSection` (pure: «Δικά μου πεδία…», and «Συμπλήρωση σε πίνακα…» when there is something to fill).
// Does NOT: open a window (ui/useOwnMenu.tsx) or know the menu type (it returns plain data).
// Owner layer: renderer/features/own-fields. Why: both screens add the same section; one place keeps their files short.
// Covering test: test/levels-own-fields-ui.test.ts, test/own-fields-many.test.ts.

/** The menu section: `who` 'p' = soldiers, 'c' = cadre; `table` only when this desk has a visible field for them. */
export const ownSection = (who: 'p' | 'c', open: () => void, table?: () => void) => ({
  key: 'own',
  title: 'Η καρτέλα',
  rows: [
    {
      key: 'ownf',
      label: 'Δικά μου πεδία…',
      tip: `Πεδία που προσθέτεις στην καρτέλα του ${who === 'p' ? 'στρατιώτη' : 'στελέχους'}`,
      onClick: open,
    },
    ...(table
      ? [
          {
            key: 'ownt',
            label: 'Συμπλήρωση σε πίνακα…',
            tip:
              who === 'p'
                ? 'Τα δικά σου πεδία όλων των στρατιωτών σε έναν πίνακα'
                : 'Τα δικά σου πεδία όλων των στελεχών σε έναν πίνακα',
            onClick: table,
          },
        ]
      : []),
  ],
});
