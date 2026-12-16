// The banner of «Χάρτης…» after «Νέα υπηρεσία» put rows in the map (PC.4a, mockup C8).
//
// Purpose: `PlacedNote` says in one sentence that the new service has its rows in the unit's form (how many, under which row,
//   like which service) and how many yellow proposals wait; «Δες τες» selects them on the picture, «Δέξου όλες» accepts them.
// Does NOT: make the copy (model/usePlaced.ts) or save: the unit's file never changes and the map is saved by the user.
// Owner layer: renderer/features/cell-map.
// Why: Michael's answer Q17 = «wait»: the rows are in the draft only, and the banner tells it before «Αποθήκευση και χρήση».
// Covering test: test/pc4-place-screen.test.ts.
import { Button, NextStep } from '../../../shared/ui';
import type { PlacedNote as Placed } from '../model/usePlaced';

/** Props of `PlacedNote`. */
export interface PlacedNoteProps {
  note: Placed;
  /** «Δες τες»: selects the cells of the proposals on the picture. */
  onSee(refs: string[]): void;
  /** «Δέξου όλες»: every proposal becomes a cell of the map. */
  onAcceptAll(): void;
}

/** «Η «Σκοπός δεξαμενής» μπήκε στο έντυπο της μονάδας: 3 νέες γραμμές κάτω από τη 7, όπως η «ΣΚΟΠΟΣ ΠΥΛΗΣ». Δες τις 7 κίτρινες προτάσεις.» */
export function PlacedNote({ note, onSee, onAcceptAll }: PlacedNoteProps) {
  const k = note.proposals.length;
  const rows = note.rows === 1 ? '1 νέα γραμμή' : note.rows + ' νέες γραμμές';
  return (
    <NextStep
      tone="info"
      title={`Η «${note.name}» μπήκε στο έντυπο της μονάδας: ${rows} κάτω από τη ${note.under}, όπως η «${note.like}».`}
      actions={
        k ? (
          <>
            <Button onClick={onAcceptAll}>Δέξου όλες</Button>
            <Button variant="outline" onClick={() => onSee(note.proposals)}>
              Δες τες
            </Button>
          </>
        ) : undefined
      }
    >
      {k
        ? 'Δες ' +
          (k === 1 ? 'την 1 κίτρινη πρόταση.' : 'τις ' + k + ' κίτρινες προτάσεις.') +
          ' Το αρχείο της μονάδας δεν αλλάζει· ο χάρτης αποθηκεύεται όταν πατήσεις «Αποθήκευση και χρήση».'
        : 'Δεν υπάρχουν προτάσεις: πες ποια κελιά γράφει η εφαρμογή. Το αρχείο της μονάδας δεν αλλάζει.'}
    </NextStep>
  );
}
