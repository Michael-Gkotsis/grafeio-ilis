// The next-step banner of the «Εξοδούχοι» screen (UX v2 step 3): who can go out, or the changes not saved yet.
// Purpose: `outsNext`, a plain function called as `{outsNext(o)}`: with changes it asks to save or cancel them; with none it
//   says how many can and cannot go out, with «Βγάλε όλους όσοι μπορούν» (the old `allCan`).
// Does NOT: hold state (model/useOuts.ts) or save anything itself (`o.setConfirm` opens the old confirm dialog).
// Owner layer: renderer/pages/outs. Why: it replaces the counters bar; the counters moved to the dock «Το χαρτί».
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { roomLong } from '../../../../shared/domain';
import { Button, NextStep } from '../../../shared/ui';
import { canLeft } from '../model/outsPress';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { joinWords } from '../../../shared/lib/joinWords';
import type { Outs } from '../model/useOuts';

// Who stays in, naming only the open functions.
function whoStays({ guard, pun, med }: ReturnType<typeof dutyShows>) {
  const why = joinWords([guard && 'υπηρεσία', pun && 'ποινή', med && 'ιατρικό'], 'ή');
  return (why ? 'Όσοι έχουν ' + why + ' μένουν. ' : '') + 'Η εφαρμογή γράφει τον λόγο κάτω από το όνομα.';
}

/** The banner. */
export const outsNext = (o: Outs) => {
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
                {o.room == null ? 'Βγάλε όλους όσοι μπορούν' : roomLong(o.settings, o.room) + ': βγάλε όσους μπορούν'}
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
  // P-067 b: after a save the banner counts again: «N ακόμα μπορούν», the ones that already have a choice are not counted
  const allowed = o.people.length - o.cantN;
  const left = canLeft(o.people, o.reasons, o.aways, o.draft, null).length;
  const leftHere = all ? left : canLeft(o.people, o.reasons, o.aways, o.draft, o.room).length;
  return (
    <NextStep
      tone="info"
      title={
        left === allowed
          ? allowed + ' μπορούν να βγουν, ' + o.cantN + ' δεν μπορούν'
          : left
            ? left + ' ακόμα μπορούν να βγουν (' + (allowed - left) + ' έχουν ήδη επιλογή), ' + o.cantN + ' δεν μπορούν'
            : 'Όλοι όσοι μπορούν έχουν ήδη επιλογή (' + allowed + '), ' + o.cantN + ' δεν μπορούν'
      }
      actions={
        o.autoDay === 'on' || !leftHere ? null : (
          <Button onClick={o.allCan} data-tip="Βάζει «Έξοδος» σε όλους όσοι επιτρέπεται και δεν έχουν ήδη επιλογή">
            {all ? 'Βγάλε όλους όσοι μπορούν' : roomLong(o.settings, o.room!) + ': βγάλε όσους μπορούν'}
          </Button>
        )
      }
    >
      {whoStays(dutyShows(o.settings ?? {}))}
    </NextStep>
  );
};
