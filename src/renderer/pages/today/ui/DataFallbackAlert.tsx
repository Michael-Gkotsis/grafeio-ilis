// The warning that the data are in the user's profile, not next to the program.
//
// Purpose: `DataFallbackAlert`.
// Does NOT: move the data.
// Owner layer: renderer/pages/today. Why: «Σήμερα» and the own jobs on the total of all offices both say it.
// Covering test: test/screens-main.test.ts.
import { Alert } from '../../../shared/ui';

export const DataFallbackAlert = ({ dir }: { dir: string }) => (
  <Alert tone="warn">
    <span>
      <b>Τα δεδομένα είναι στο προφίλ του χρήστη</b> ({dir}), όχι δίπλα στο GrafeioIlis.exe. Αν μεταφέρεις την εφαρμογή
      σε άλλο PC, πάρε μαζί και αυτόν τον φάκελο, ή κάνε «Αντίγραφο σε USB».
    </span>
  </Alert>
);
