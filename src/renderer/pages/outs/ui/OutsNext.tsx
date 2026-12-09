// The next-step banner of the «Εξοδούχοι» screen (UX v2 step 3): who can go out, or the changes not saved yet.
// Purpose: `outsNext`, a plain function called as `{outsNext(o)}`: with changes it asks to save or cancel them; with none it
//   says how many can and cannot go out, with «Βγάλε όλους όσοι μπορούν» (the old `allCan`).
// Does NOT: hold state (model/useOuts.ts) or save anything itself (`o.setConfirm` opens the old confirm dialog).
// Owner layer: renderer/pages/outs. Why: it replaces the counters bar; the counters moved to the dock «Το χαρτί».
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { Button, NextStep } from '../../../shared/ui';
import type { Outs } from '../model/useOuts';

/** The banner. */
export const outsNext = (o: Outs) => {
  const can = o.people.length - o.cantN;
  if (o.nChanges)
    return (
      <NextStep
        tone="warn"
        title={'Έχεις ' + o.nChanges + (o.nChanges === 1 ? ' αλλαγή' : ' αλλαγές') + ' που δεν αποθηκεύτηκαν'}
        actions={
          <>
            {o.autoDay !== 'on' && (
              <Button
                variant="outline"
                onClick={o.allCan}
                data-tip="Βάζει «Έξοδος» σε όσους επιτρέπεται και δεν έχουν ήδη επιλογή"
              >
                {o.room == null ? 'Βγάλε όλους όσοι μπορούν' : 'Θάλαμος ' + o.room + ': βγάλε όσους μπορούν'}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => {
                o.setDraft(o.saved);
                o.setNotes(o.savedNotes);
              }}
            >
              Ακύρωση
            </Button>
            <Button onClick={() => o.setConfirm(true)}>Αποθήκευση ({o.nChanges})</Button>
          </>
        }
      >
        Η αποθήκευση τους βάζει στους εξοδούχους και στο Excel.
      </NextStep>
    );
  const all = o.room == null;
  return (
    <NextStep
      tone="info"
      title={can + ' μπορούν να βγουν, ' + o.cantN + ' δεν μπορούν'}
      actions={
        o.autoDay === 'on' ? null : (
          <Button onClick={o.allCan} data-tip="Βάζει «Έξοδος» σε όλους όσοι επιτρέπεται και δεν έχουν ήδη επιλογή">
            {all ? 'Βγάλε όλους όσοι μπορούν' : 'Θάλαμος ' + o.room + ': βγάλε όσους μπορούν'}
          </Button>
        )
      }
    >
      Όσοι έχουν υπηρεσία, ποινή ή ιατρικό μένουν. Η εφαρμογή γράφει τον λόγο κάτω από το όνομα.
    </NextStep>
  );
};
